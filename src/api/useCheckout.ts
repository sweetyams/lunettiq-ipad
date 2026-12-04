/**
 * D1 checkout from the iPad: the visit cart (Rx orders made in this visit) becomes one
 * Foundry sales order with a Shopify invoice link. The client opens the link (QR) on
 * their phone and pays with Apple Pay or a card. Square stays the fallback.
 *
 * Foundry contract: docs/v2/08-foundry-requests-dec4.md (D1.1–D1.4). The routes are
 * requested, not merged yet; the pure mappers here are what the tests pin down.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, APIError } from './client';
import { resolveEffectiveLocationId } from '@/src/features/tenant/useDeviceLocationStore';
import { splitCents, squareNote, toCheckoutBody, readOrderPayment, type CheckoutCreateInput, type CheckoutCreated } from './checkoutMapping';

export * from './checkoutMapping';

export function useCreateCheckout() {
  return useMutation({
    mutationFn: (input: Omit<CheckoutCreateInput, 'locationId'>) =>
      api.post<CheckoutCreated>('/api/admin/checkout/in-store', toCheckoutBody({ ...input, locationId: resolveEffectiveLocationId() })),
  });
}

/** Polls the sale every 3 s while the QR is on screen, until it's paid. */
export function useOrderPayment(orderId: string | null | undefined, watching: boolean) {
  return useQuery({
    queryKey: ['orders', orderId, 'payment'],
    queryFn: async () => readOrderPayment(await api.get<unknown>(`/api/orders/${orderId}`)),
    enabled: !!orderId,
    refetchInterval: (q) => (watching && q.state.data?.state !== 'paid' ? 3000 : false),
    staleTime: 0,
    retry: 1,
  });
}

export interface RecordSquareInput {
  orderId: string | null;
  rxOrderIds: string[];
  amountCents: number;
  reference: string;
}

/**
 * Paid on the Square terminal instead. Prefers Foundry's D1.3 route on the sale; if there's
 * no sale yet or the route isn't there (404/405), writes the deposit on each Rx order
 * (PUT, split evenly, remainder on the first) and a note with the Square receipt number.
 * Foundry's collect-payment only accepts orders at pickup, so it can't be used here.
 */
export function useRecordSquarePayment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (i: RecordSquareInput) => {
      if (i.orderId) {
        try {
          await api.post(`/api/orders/${i.orderId}/record-payment`, { method: 'square', amountCents: i.amountCents, reference: i.reference });
          return { via: 'order' as const };
        } catch (e) {
          if (!(e instanceof APIError) || (e.status !== 404 && e.status !== 405)) throw e;
        }
      }
      const parts = splitCents(i.amountCents, i.rxOrderIds.length);
      for (let k = 0; k < i.rxOrderIds.length; k++) {
        const id = i.rxOrderIds[k]!;
        await api.put(`/api/admin/rx-pipeline/orders/${id}`, { depositCents: parts[k] });
        await api.post(`/api/admin/rx-pipeline/orders/${id}/notes`, { note: squareNote(parts[k]!, i.reference) });
      }
      return { via: 'rx-orders' as const };
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['rx-pipeline'] });
    },
  });
}

export function useCancelCheckout() {
  return useMutation({
    mutationFn: (orderId: string) => api.post(`/api/orders/${orderId}/cancel-checkout`, {}),
  });
}
