/**
 * D1 checkout mappers (pure, tested): visit cart → Foundry body, payment status, Square split.
 * Contract: docs/v2/08-foundry-requests-dec4.md (D1.1–D1.4).
 */
import type { VisitCheckout, VisitOrder } from '@/src/features/session/useSessionStore';

export interface CheckoutCreateInput {
  customerId: string;
  locationId: string | null;
  tryonSessionId?: string | null;
  orders: VisitOrder[];
  locale: 'en' | 'fr';
  send?: { channel: 'sms' | 'email' } | null;
}

export interface CheckoutCreated {
  orderId: string;
  orderNumber?: string;
  invoiceUrl: string;
  draftOrderId?: string;
  subtotalCents?: number;
  taxCents?: number;
  totalCents: number;
  currency?: string;
}

export type PaymentState = 'unpaid' | 'paid' | 'refunded' | 'cancelled';

export interface OrderPayment {
  state: PaymentState;
  paidAt: string | null;
  totalCents: number | null;
}

const isUuid = (s?: string | null) => !!s && /^[0-9a-f-]{36}$/i.test(s);

/** Visit cart → POST /api/admin/checkout/in-store body. Pure, tested. */
export function toCheckoutBody(i: CheckoutCreateInput) {
  return {
    customerId: i.customerId,
    ...(i.locationId ? { locationId: i.locationId } : {}),
    // The local `ses_` placeholder isn't a Foundry id; only send a real one.
    ...(isUuid(i.tryonSessionId) ? { tryonSessionId: i.tryonSessionId } : {}),
    rxOrderIds: i.orders.map((o) => o.rxOrderId),
    items: i.orders.map((o) => ({
      ...(o.variantId ? { variantId: o.variantId } : { productId: o.productId }),
      quantity: 1,
      rxOrderId: o.rxOrderId,
      attributes: o.attributes,
      addonLines: o.addonLines,
    })),
    locale: i.locale,
    send: i.send ?? null,
  };
}

/** The link no longer matches the cart (an order was added or removed after it was made). */
export function checkoutIsStale(checkout: VisitCheckout | null, orders: VisitOrder[]): boolean {
  if (!checkout) return false;
  const a = [...checkout.rxOrderIds].sort().join(',');
  const b = orders.map((o) => o.rxOrderId).sort().join(',');
  return a !== b;
}

/** Sum of the iPad's own quotes, shown before Foundry prices the link. */
export function cartQuoteCents(orders: VisitOrder[]): number {
  return orders.reduce((n, o) => n + (Number.isFinite(o.quoteCents) ? o.quoteCents : 0), 0);
}

/** GET /api/orders/{id} → payment state. Accepts Foundry's `paymentStatus` spellings. Pure, tested. */
export function readOrderPayment(raw: unknown): OrderPayment {
  const o = (raw && typeof raw === 'object' ? ((raw as { order?: unknown }).order ?? raw) : {}) as Record<string, unknown>;
  const status = String(o.paymentStatus ?? o.financialStatus ?? o.payment_status ?? '').toLowerCase();
  const state: PaymentState =
    status === 'paid' || status === 'partially_refunded' ? 'paid'
      : status === 'refunded' ? 'refunded'
        : String(o.status ?? '').toLowerCase() === 'cancelled' || status === 'voided' ? 'cancelled'
          : 'unpaid';
  const paidAt = typeof o.paidAt === 'string' ? o.paidAt : typeof o.paid_at === 'string' ? o.paid_at : null;
  const totalRaw = o.totalCents ?? o.total_cents;
  const totalCents = typeof totalRaw === 'number' ? totalRaw : typeof totalRaw === 'string' && totalRaw.trim() ? Number(totalRaw) : null;
  return { state, paidAt, totalCents: totalCents != null && Number.isFinite(totalCents) ? totalCents : null };
}

/** Timeline note for a Square payment. Pure, tested. */
export function squareNote(cents: number, reference: string): string {
  const ref = reference.trim();
  return `Paid on Square: $${(cents / 100).toFixed(2)}${ref ? ` (receipt ${ref})` : ''}`;
}

/** Split an amount over n parts; the remainder goes on the first. Pure, tested. */
export function splitCents(total: number, n: number): number[] {
  if (n <= 0) return [];
  const base = Math.floor(total / n);
  return Array.from({ length: n }, (_, k) => base + (k === 0 ? total - base * n : 0));
}

