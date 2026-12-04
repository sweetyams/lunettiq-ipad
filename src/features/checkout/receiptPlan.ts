/**
 * D3 receipts at checkout: send now, date it later (insurance year), or print.
 * Pure helpers; the sheet and the tests use the same functions.
 */
import type { CreateReceiptPayload, ScheduleReason } from '@/src/api/receipts.types';

export type ReceiptChoice =
  | { kind: 'now' }
  | { kind: 'later'; date: string; reason: ScheduleReason; note?: string }
  | { kind: 'print' };

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

/** Jan 1 of next year: most benefit plans reset then. */
export function nextBenefitYear(today: Date): string {
  return iso(today.getFullYear() + 1, 1, 1);
}

/** The 1st of the client's renewal month, next time it comes round (never today or earlier). */
export function nextRenewal(month: number, today: Date): string | null {
  if (!Number.isInteger(month) || month < 1 || month > 12) return null;
  const y = today.getFullYear();
  const thisYear = new Date(y, month - 1, 1);
  const startOfToday = new Date(y, today.getMonth(), today.getDate());
  return thisYear > startOfToday ? iso(y, month, 1) : iso(y + 1, month, 1);
}

/** A YYYY-MM-DD string that is a real date strictly after today. */
export function isFutureDate(s: string, today: Date): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number) as [number, number, number];
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return false;
  return dt > new Date(today.getFullYear(), today.getMonth(), today.getDate());
}

/**
 * Choice → POST /api/admin/orders/{orderId}/receipt body. "Later" dates the receipt on
 * that day and schedules the email for it, so the insurer sees the new benefit year.
 */
export function toReceiptPayload(choice: ReceiptChoice): CreateReceiptPayload {
  switch (choice.kind) {
    case 'now':
      return { deliveryMode: 'immediate', sendImmediately: true };
    case 'print':
      return { deliveryMode: 'print', sendImmediately: false };
    case 'later':
      return {
        deliveryMode: 'scheduled',
        sendImmediately: false,
        receiptDate: choice.date,
        scheduledDate: choice.date,
        scheduleReason: choice.reason,
        ...(choice.note?.trim() ? { scheduleNote: choice.note.trim() } : {}),
      };
  }
}
