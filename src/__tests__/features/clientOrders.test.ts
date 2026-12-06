import { describe, it, expect } from 'vitest';
import { purchaseSummary, sourceLabel, statusBadge, rxOrdersFor } from '@/src/features/client-profile/clientOrders';
import type { ClientOrder } from '@/src/api/clients.types';
import type { OrderItem } from '@/src/api/ordersMapping';

const order = (id: string, status: string, total: number | null, createdAt: string, source = 'shopify'): ClientOrder => ({ id, orderNumber: id, status, source, total, createdAt });

describe('purchaseSummary', () => {
  it('counts sales and leaves out refunds and cancellations', () => {
    const s = purchaseSummary([
      order('1', 'paid', 42500, '2025-03-01T10:00:00Z'),
      order('2', 'refunded', 30000, '2026-01-01T10:00:00Z'),
      order('3', 'partially_refunded', 10000, '2025-09-01T10:00:00Z'),
      order('4', 'completed', null, '2024-01-01T10:00:00Z', 'square'),
    ]);
    expect(s).toEqual({ count: 3, spentCents: 52500, lastAt: '2025-09-01T10:00:00Z' });
  });
  it('is empty with no orders', () => expect(purchaseSummary([])).toEqual({ count: 0, spentCents: 0, lastAt: null }));
});

describe('labels', () => {
  it('names the source', () => {
    expect(sourceLabel('shopify')).toBe('Online');
    expect(sourceLabel('menu_order')).toBe('Menu order');
  });
  it('badges only statuses worth one', () => {
    expect(statusBadge('paid')).toBeNull();
    expect(statusBadge('refunded')?.label).toBe('Refunded');
    expect(statusBadge('voided')?.tone).toBe('danger');
    expect(statusBadge('pending')?.tone).toBe('warning');
  });
});

describe('rxOrdersFor', () => {
  const rx = (id: string, clientId: string | null, stage: OrderItem['stage'], state: string, daysInStage: number, purchasedAt = '2026-11-01T00:00:00Z', rawCustomerId: string | null = null) =>
    ({ id, clientId, rawCustomerId, stage, state, daysInStage, purchasedAt } as OrderItem);
  it('keeps the client’s orders, open first by age, then the last done (not cancelled)', () => {
    const r = rxOrdersFor([
      rx('a', 'c1', 'at_lab', 'at_lab', 2),
      rx('b', 'c1', 'awaiting_rx', 'awaiting_rx', 9),
      rx('c', 'c2', 'at_lab', 'at_lab', 20),
      rx('d', 'canon', 'ready_for_pickup', 'ready_for_pickup', 1, undefined, 'c1'),
      rx('e', 'c1', 'done', 'picked_up', 0, '2026-10-01T00:00:00Z'),
      rx('f', 'c1', 'done', 'cancelled', 0, '2026-11-20T00:00:00Z'),
    ], 'c1');
    expect(r.open.map((o) => o.id)).toEqual(['b', 'a', 'd']);
    expect(r.done.map((o) => o.id)).toEqual(['e']);
  });
});
