/**
 * D1 checkout from the iPad: the visit cart (Rx orders made in this visit) becomes one
 * Foundry in-store order with a Shopify invoice link. The client opens the link (QR) on
 * their phone and pays with Apple Pay or a card. Square stays the fallback: it pays the
 * same order and voids the link, so it can't be paid twice.
 *
 * Foundry routes (branch `claude/ipad-dec4-api-8247f2`):
 *   POST   /api/clients/{clientId}/checkout                    create (Idempotency-Key)
 *   GET    /api/clients/{clientId}/checkout/{orderId}          poll
 *   POST   /api/clients/{clientId}/checkout/{orderId}/payment  Square (Idempotency-Key)
 *   DELETE /api/clients/{clientId}/checkout/{orderId}          cancel the link
 *   POST   /api/clients/{clientId}/checkout/{orderId}/send     email or text the link (Idempotency-Key)
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, APIError, queryClient } from './client';
import type { ConfiguratorSnapshot } from './configurator.types';
import { websiteFlowFor } from './storeFlows';
import { toWebsiteConfigData } from './storeFlowCheckout';
import { resolveEffectiveLocationId } from '@/src/features/tenant/useDeviceLocationStore';
import {
  newIdempotencyKey, readCheckoutStatus, toCheckoutBody, toSendLinkBody, toSquarePaymentBody,
  type CheckoutCreateInput, type CheckoutCreated, type SendChannel,
} from './checkoutMapping';

export * from './checkoutMapping';

const base = (clientId: string) => `/api/clients/${encodeURIComponent(clientId)}/checkout`;

const snapshot = (flowId: string) =>
  queryClient.fetchQuery({
    queryKey: ['configurator', 'snapshot', flowId],
    queryFn: () => api.get<ConfiguratorSnapshot>('/api/storefront/configurator/snapshot', { params: { flowId } }),
    staleTime: 5 * 60 * 1000,
  });

/**
 * Lines configured in a store copy go to Foundry as the website flow they came from, which is the flow Foundry
 * allows for the product (storeFlowCheckout.ts). Throws STORE_OPTION_NOT_SOLD naming a priced option only the copy has.
 */
export async function withWebsiteFlows(orders: CheckoutCreateInput['orders']): Promise<CheckoutCreateInput['orders']> {
  return Promise.all(orders.map(async (o) => {
    const web = o.configData ? websiteFlowFor(o.configData.flowId) : null;
    if (!o.configData || !web) return o;
    const [store, website] = await Promise.all([snapshot(o.configData.flowId), snapshot(web)]);
    const r = toWebsiteConfigData(o.configData, web, store, website);
    if (!r.ok) throw new APIError('STORE_OPTION_NOT_SOLD', r.missing.join(', '), { missing: r.missing });
    return { ...o, configData: r.configData };
  }));
}

export function useCreateCheckout() {
  return useMutation({
    mutationFn: async ({ idempotencyKey, ...input }: Omit<CheckoutCreateInput, 'locationId'> & { idempotencyKey?: string }) => {
      const orders = await withWebsiteFlows(input.orders);
      return api.post<CheckoutCreated>(base(input.clientId), toCheckoutBody({ ...input, orders, locationId: resolveEffectiveLocationId() }), {
        headers: { 'Idempotency-Key': idempotencyKey ?? newIdempotencyKey('checkout') },
      });
    },
  });
}

/** Polls the order every 3 s while the QR is on screen, until it's paid. */
export function useCheckoutStatus(clientId: string, orderId: string | null | undefined, watching: boolean) {
  return useQuery({
    queryKey: ['checkout', clientId, orderId, 'status'],
    queryFn: async () => readCheckoutStatus(await api.get<unknown>(`${base(clientId)}/${orderId}`)),
    enabled: !!orderId,
    refetchInterval: (q) => (watching && q.state.data?.state !== 'paid' ? 3000 : false),
    staleTime: 0,
    retry: 1,
  });
}

export interface SquarePaymentResult {
  orderId: string;
  paid: boolean;
  paymentMethod: 'square';
  totalCents: number;
  taxCents?: number;
  draftVoided?: boolean;
  rxOrdersPaid?: string[];
}

/** Paid on the Square terminal: marks the order paid at Square's amount and voids the link. */
export function useRecordSquarePayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (i: { clientId: string; orderId: string; amountCents: number; taxCents?: number | null; reference: string; idempotencyKey?: string }) =>
      api.post<SquarePaymentResult>(`${base(i.clientId)}/${i.orderId}/payment`, toSquarePaymentBody(i.amountCents, i.reference, i.taxCents), {
        headers: { 'Idempotency-Key': i.idempotencyKey ?? newIdempotencyKey('square') },
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['checkout'] });
      qc.invalidateQueries({ queryKey: ['rx-pipeline'] });
    },
  });
}

/** Voids the invoice and frees the Rx orders for a new checkout. 409 once paid. */
export function useCancelCheckout() {
  return useMutation({
    mutationFn: (i: { clientId: string; orderId: string }) => api.delete(`${base(i.clientId)}/${i.orderId}`),
  });
}

export interface SendLinkResult { orderId: string; channel: SendChannel; to?: string; sentAt?: string }

/**
 * Foundry sends the client the same pay link the QR shows: email is Shopify's own invoice
 * email, text goes through Foundry's SMS (409 NOT_CONFIGURED where the store has none).
 */
export function useSendCheckoutLink() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (i: { clientId: string; orderId: string; channel: SendChannel; to: string; onFile?: string | null; locale: 'en' | 'fr' }) =>
      api.post<SendLinkResult>(`${base(i.clientId)}/${i.orderId}/send`, toSendLinkBody(i.channel, i.to, i.onFile, i.locale), {
        headers: { 'Idempotency-Key': newIdempotencyKey('send') },
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['checkout'] }),
  });
}
