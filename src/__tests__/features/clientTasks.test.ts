import { describe, it, expect } from 'vitest';
import { tasksFor, dueAtFor, snoozeUntil, type StaffTask } from '@/src/features/client-profile/clientTasks';

const now = new Date('2026-12-06T15:00:00').getTime();
const task = (id: string, dueAt: string, extra: Partial<StaffTask> = {}): StaffTask => ({
  id, assignedTo: 'u', title: id, body: null, entityType: 'client', entityId: 'c1', dueAt,
  completedAt: null, snoozedUntil: null, priority: 0, source: 'manual', ...extra,
});

describe('tasksFor', () => {
  it('keeps the client’s open tasks, soonest first, snoozed last', () => {
    const r = tasksFor([
      task('later', '2026-12-20T10:00:00'),
      task('today', '2026-12-06T18:00:00'),
      task('overdue', '2026-12-01T10:00:00'),
      task('snoozed', '2026-11-01T10:00:00', { snoozedUntil: '2026-12-10T10:00:00' }),
      task('done', '2026-12-02T10:00:00', { completedAt: '2026-12-03T10:00:00' }),
      task('other', '2026-12-02T10:00:00', { entityId: 'c2' }),
    ], 'c1', now);
    expect(r.map((t) => [t.id, t.state])).toEqual([['overdue', 'overdue'], ['today', 'today'], ['later', 'later'], ['snoozed', 'snoozed']]);
  });
  it('a snooze that has run out counts by its due date again', () => {
    expect(tasksFor([task('x', '2026-12-01T10:00:00', { snoozedUntil: '2026-12-05T10:00:00' })], 'c1', now)[0]!.state).toBe('overdue');
  });
});

describe('dueAtFor', () => {
  it('lands at 10am on the chosen day', () => {
    const d = new Date(dueAtFor('week', now));
    expect([d.getDate(), d.getHours()]).toEqual([13, 10]);
    expect(new Date(dueAtFor('month', now)).getMonth()).toBe(0);
  });
});

describe('snoozeUntil', () => {
  it('counts a week from the due date when that is later than today', () => {
    expect(new Date(snoozeUntil({ dueAt: '2026-12-13T10:00:00' }, now)).getDate()).toBe(20);
    expect(new Date(snoozeUntil({ dueAt: '2026-12-01T10:00:00' }, now)).getDate()).toBe(13);
  });
});
