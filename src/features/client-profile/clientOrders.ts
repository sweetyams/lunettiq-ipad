/**
 * A client's purchases and Rx orders on their profile (power-up P3/P4, Dec 6). Pure, tested.
 */
import type { ClientOrder } from '@/src/api/clients.types';
import type { OrderItem } from '@/src/api/ordersMapping';

/** Orders that never turned into a sale: they don't count towards what the client spent. */
const NOT_A_SALE = /^(cancel+ed|voided|void|refunded|failed|abandoned|draft|expired)$/i;

export interface PurchaseSummary {
  count: number;
  spentCents: number;
  lastAt: string | null;
}

/** How many purchases, what they came to, and the last one's date. */
export function purchaseSummary(orders: ClientOrder[]): PurchaseSummary {
  const sales = orders.filter((o) => !NOT_A_SALE.test(o.status ?? ''));
  const lastAt = sales.map((o) => o.createdAt).filter(Boolean).sort().at(-1) ?? null;
  return { count: sales.length, spentCents: sales.reduce((n, o) => n + Math.max(0, o.total ?? 0), 0), lastAt };
}

const SOURCE_LABEL: Record<string, string> = { shopify: 'Online', square: 'In store (Square)', ipad: 'iPad', tablet: 'iPad', import: 'Imported' };

/** Where the order came from, in the store's words. */
export function sourceLabel(source: string): string {
  return SOURCE_LABEL[source?.toLowerCase()] ?? (source ? source.charAt(0).toUpperCase() + source.slice(1).replace(/_/g, ' ') : 'Order');
}

/** Statuses worth a badge (a paid order says nothing new). */
export function statusBadge(status: string): { label: string; tone: 'warning' | 'danger' | 'neutral' } | null {
  const s = (status ?? '').toLowerCase();
  if (s === 'refunded') return { label: 'Refunded', tone: 'neutral' };
  if (s === 'partially_refunded') return { label: 'Part refunded', tone: 'neutral' };
  if (/^(cancel+ed|voided|void)$/.test(s)) return { label: 'Cancelled', tone: 'danger' };
  if (s === 'pending' || s === 'authorized' || s === 'partially_paid') return { label: 'Not paid in full', tone: 'warning' };
  return null;
}

/** The client's Rx orders: open ones first (oldest stage first), then the last few done. */
export function rxOrdersFor(items: OrderItem[], clientId: string, doneToShow = 3): { open: OrderItem[]; done: OrderItem[] } {
  const mine = items.filter((o) => o.clientId === clientId || o.rawCustomerId === clientId);
  const open = mine.filter((o) => o.stage !== 'done').sort((a, b) => b.daysInStage - a.daysInStage);
  const done = mine
    .filter((o) => o.stage === 'done' && !/^cancel/.test(o.state))
    .sort((a, b) => Date.parse(b.purchasedAt) - Date.parse(a.purchasedAt))
    .slice(0, doneToShow);
  return { open, done };
}
