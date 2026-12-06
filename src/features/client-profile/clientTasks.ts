/**
 * Follow-ups for a client (power-up P8): Foundry staff tasks whose entity is this client.
 * Foundry can't filter its list by client yet (ask F4), so the list is filtered here. Pure, tested.
 */
export interface StaffTask {
  id: string;
  assignedTo: string;
  title: string;
  body: string | null;
  entityType: string | null;
  entityId: string | null;
  dueAt: string;
  completedAt: string | null;
  snoozedUntil: string | null;
  priority: number;
  source: string;
}

export type TaskState = 'overdue' | 'today' | 'later' | 'snoozed';

export interface ClientTask extends StaffTask { state: TaskState }

const dayStart = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };

/** The client's open follow-ups, soonest first; snoozed ones last. */
export function tasksFor(rows: StaffTask[], clientId: string, now = Date.now()): ClientTask[] {
  const today = dayStart(now);
  const tomorrow = today + 86_400_000;
  return rows
    .filter((t) => t.entityType === 'client' && t.entityId === clientId && !t.completedAt)
    .map((t): ClientTask => {
      const due = Date.parse(t.dueAt);
      const snoozed = t.snoozedUntil && Date.parse(t.snoozedUntil) > now;
      const state: TaskState = snoozed ? 'snoozed' : due < today ? 'overdue' : due < tomorrow ? 'today' : 'later';
      return { ...t, state };
    })
    .sort((a, b) => (a.state === 'snoozed' ? 1 : 0) - (b.state === 'snoozed' ? 1 : 0) || Date.parse(a.dueAt) - Date.parse(b.dueAt));
}

export type DueChoice = 'tomorrow' | 'week' | 'month' | 'quarter';

/** When a follow-up picked as "in a week" is due: 10am that day, store time. */
export function dueAtFor(choice: DueChoice, now = Date.now()): string {
  const d = new Date(now);
  if (choice === 'tomorrow') d.setDate(d.getDate() + 1);
  else if (choice === 'week') d.setDate(d.getDate() + 7);
  else if (choice === 'month') d.setMonth(d.getMonth() + 1);
  else d.setMonth(d.getMonth() + 3);
  d.setHours(10, 0, 0, 0);
  return d.toISOString();
}

/** Snoozing puts it off a week from whichever is later: today or the day it's due. */
export function snoozeUntil(task: Pick<StaffTask, 'dueAt'>, now = Date.now()): string {
  return dueAtFor('week', Math.max(now, Date.parse(task.dueAt) || now));
}
