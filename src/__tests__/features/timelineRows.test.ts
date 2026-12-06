import { describe, it, expect } from 'vitest';
import { timelineRows } from '@/src/features/client-profile/timelineRows';

describe('timelineRows', () => {
  it('keeps what History lacks and drops interactions and plain views', () => {
    const rows = timelineRows([
      { type: 'interaction', at: '2026-12-01T10:00:00Z', title: 'note', meta: {} },
      { type: 'appointment', at: '2026-12-02T10:00:00Z', title: 'Eye exam', meta: { appointmentId: 'a1', status: 'completed' } },
      { type: 'rx', at: '2026-12-03T10:00:00Z', title: 'Rx order — awaiting_rx', meta: { rxOrderId: 'r1', status: 'awaiting_rx' } },
      { type: 'product_interaction', at: '2026-12-04T10:00:00Z', title: 'viewed product', meta: { kind: 'viewed' } },
      { type: 'product_interaction', at: '2026-12-04T11:00:00Z', title: 'tried on product', meta: { kind: 'tried_on', productId: 'p' } },
      { type: 'merge', at: '2026-12-05T10:00:00Z', title: 'Merged', meta: {} },
    ]);
    expect(rows.map((r) => [r.type, r.subject])).toEqual([
      ['appointment', 'Eye exam'],
      ['rx_order', 'Rx order · Paid, waiting for Rx'],
      ['tried_on', 'Tried on a frame'],
      ['merge', 'A duplicate record was merged in'],
    ]);
  });
});
