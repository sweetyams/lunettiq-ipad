/**
 * D1 checkout mappers (pure, tested): visit cart → Foundry body, checkout status, flow answers.
 * Contract: Foundry `POST /api/clients/{clientId}/checkout` and friends, as built on
 * `claude/ipad-dec4-api-8247f2` (shapes in the shared notes `foundry-ipad-api-dec4.md`).
 */
import type { CheckoutConfigData, ConfiguratorSelections, ColourSelections } from './configurator.types';
import type { VisitCheckout, VisitOrder } from '@/src/features/session/useSessionStore';

export const RX_PRESCRIPTION_ATTR = '_rx_prescription_id';

export interface CheckoutCreateInput {
  clientId: string;
  locationId: string | null;
  tryOnSessionId?: string | null;
  orders: VisitOrder[];
  locale: 'en' | 'fr';
  /** The prescription captured in this visit (D2); goes on each frame line. */
  prescriptionId?: string | null;
  note?: string | null;
}

export interface CheckoutCreated {
  orderId: string;
  orderNumber?: string;
  invoiceUrl: string;
  draftOrderId?: string;
  status?: string;
  paymentStatus?: string;
  subtotalCents: number;
  /** 0 at creation: Shopify adds tax on the invoice. */
  taxCents?: number;
  totalCents: number;
  currency?: string;
  rxOrderIds?: string[];
  lines?: { title: string; quantity: number; unitCents: number; configKey?: string }[];
}

export type PaymentState = 'unpaid' | 'paid' | 'refunded' | 'cancelled';

export interface CheckoutStatus {
  state: PaymentState;
  paidAt: string | null;
  totalCents: number | null;
  taxCents: number | null;
  paymentMethod: 'shopify' | 'square' | null;
  orderNumber: string | null;
  receiptId: string | null;
  /** When the pay link was last emailed or texted to the client, if Foundry says. */
  lastSentAt: string | null;
  lastSentChannel: SendChannel | null;
}

const isUuid = (s?: string | null) => !!s && /^[0-9a-f-]{36}$/i.test(s);

/**
 * Configurator state → Foundry's `configData`. The sheet keys colours as
 * `groupId:choiceId:colour`; Foundry wants `choiceId → lensColourId`. Empty groups dropped.
 */
export function toCheckoutConfigData(flowId: string, selections: ConfiguratorSelections, colourSelections: ColourSelections = {}): CheckoutConfigData {
  const sel: Record<string, string[]> = {};
  for (const [g, ids] of Object.entries(selections)) if (ids?.length) sel[g] = [...ids];
  const colours: Record<string, string> = {};
  for (const [k, v] of Object.entries(colourSelections)) {
    if (!v) continue;
    const parts = k.split(':');
    const choiceId = parts.length >= 2 ? parts[1]! : parts[0]!;
    colours[choiceId] = v;
  }
  return { flowId, selections: sel, ...(Object.keys(colours).length ? { colourSelections: colours } : {}) };
}

/** Lines Foundry can't take: a checkout line needs a Shopify variant. */
export function linesMissingVariant(orders: VisitOrder[]): VisitOrder[] {
  return orders.filter((o) => !o.variantId);
}

const withAttr = (attrs: { key: string; value: string }[] | undefined, key: string, value: string) =>
  [...(attrs ?? []).filter((a) => a.key !== key), { key, value }];

/** Visit cart → POST /api/clients/{clientId}/checkout body. Prices are Foundry's. Pure, tested. */
export function toCheckoutBody(i: CheckoutCreateInput) {
  const rx = isUuid(i.prescriptionId) ? i.prescriptionId! : null;
  const orders = i.orders.filter((o) => !!o.variantId);
  return {
    items: orders.map((o) => {
      if (o.configData) {
        const configData = rx ? { ...o.configData, attributes: withAttr(o.configData.attributes, RX_PRESCRIPTION_ATTR, rx) } : o.configData;
        return { variantId: o.variantId!, quantity: 1, configData, rxOrderId: o.rxOrderId };
      }
      // A frame alone: plain line; its display attributes ride along.
      const attributes = rx ? withAttr(o.attributes, RX_PRESCRIPTION_ATTR, rx) : o.attributes;
      return { variantId: o.variantId!, quantity: 1, ...(attributes.length ? { attributes } : {}), rxOrderId: o.rxOrderId };
    }),
    rxOrderIds: orders.map((o) => o.rxOrderId).filter(isUuid),
    locale: i.locale,
    ...(i.locationId ? { locationId: i.locationId } : {}),
    // The local `ses_` placeholder isn't a Foundry id; only send a real one.
    ...(isUuid(i.tryOnSessionId) ? { tryOnSessionId: i.tryOnSessionId } : {}),
    ...(i.note?.trim() ? { note: i.note.trim() } : {}),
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

const num = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

/** GET /api/clients/{id}/checkout/{orderId} → status. `paid` wins over the status strings. Pure, tested. */
export function readCheckoutStatus(raw: unknown): CheckoutStatus {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const pay = String(o.paymentStatus ?? '').toLowerCase();
  const status = String(o.status ?? '').toLowerCase();
  const state: PaymentState =
    o.paid === true || pay === 'paid' || pay === 'partially_refunded' ? 'paid'
      : pay === 'refunded' ? 'refunded'
        : status === 'cancelled' || pay === 'voided' ? 'cancelled'
          : 'unpaid';
  const method = String(o.paymentMethod ?? '').toLowerCase();
  const receipt = o.receipt && typeof o.receipt === 'object' ? (o.receipt as { id?: unknown }) : null;
  return {
    state,
    paidAt: typeof o.paidAt === 'string' ? o.paidAt : null,
    totalCents: num(o.totalCents),
    taxCents: num(o.taxCents),
    paymentMethod: method === 'shopify' || method === 'square' ? method : null,
    orderNumber: typeof o.orderNumber === 'string' ? o.orderNumber : null,
    receiptId: receipt && typeof receipt.id === 'string' ? receipt.id : null,
    lastSentAt: typeof o.lastSentAt === 'string' ? o.lastSentAt : null,
    lastSentChannel: o.lastSentChannel === 'email' || o.lastSentChannel === 'sms' ? o.lastSentChannel : null,
  };
}

export type SendChannel = 'email' | 'sms';

/** A typed address is good enough to send to: an email, or a phone with 10 to 15 digits. Pure, tested. */
export function validSendTarget(channel: SendChannel, to: string): boolean {
  const v = to.trim();
  if (channel === 'email') return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
  const digits = v.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15 && /^[+\d(][\d\s().-]*$/.test(v);
}

/** Body for `POST …/checkout/{orderId}/send`. `to` is left out when it is the address on file. */
export function toSendLinkBody(channel: SendChannel, to: string, onFile: string | null | undefined, locale: 'en' | 'fr') {
  const v = to.trim();
  return { channel, locale, ...(v && v !== (onFile ?? '').trim() ? { to: v } : {}) };
}

/** Square amount entered as "123.45" / "123,45" → cents; tax optional. Pure, tested. */
export function toSquarePaymentBody(amountCents: number, reference: string, taxCents?: number | null) {
  const ref = reference.trim();
  return {
    method: 'square' as const,
    amountCents,
    ...(taxCents != null && taxCents >= 0 && taxCents <= amountCents ? { taxCents } : {}),
    ...(ref ? { reference: ref } : {}),
  };
}

/** A fresh Idempotency-Key: a repeat with the same key gets the first answer, never a second sale. */
export function newIdempotencyKey(prefix = 'ipad'): string {
  const r = () => Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${r()}${r()}`;
}
