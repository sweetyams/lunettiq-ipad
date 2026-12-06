import type { Prescription } from '@/src/api/prescriptions.types';

export const RX_TYPE_LABEL: Record<NonNullable<Prescription['type']>, string> = {
  single_vision: 'Single vision',
  progressive: 'Progressive',
  bifocal: 'Bifocal',
  reading: 'Reading',
  other: 'Other',
};

/** Signed diopters ("+1.25", "−0.50", "Plano"); axis/PD as plain numbers. */
export function formatDiopter(v: number | null | undefined): string {
  if (v == null) return '—';
  if (v === 0) return 'Plano';
  return `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(2)}`;
}

export function formatPlain(v: number | null | undefined): string {
  return v == null ? '—' : String(v);
}

/** Foundry's nightly job expires a prescription this long after the exam (ask F9: return expiresAt, make it a setting). */
export const RX_VALID_YEARS = 5;
/** "Expires soon" this many days ahead: time to book an eye exam before ordering. */
export const RX_SOON_DAYS = 60;

/** When the Rx expires and whether that is soon or past (power-up P7). Null without an exam date. Pure. */
export function rxExpiry(rx: Pick<Prescription, 'expiresAt' | 'prescribedAt' | 'status'>, now = Date.now()): { expiresAt: string; state: 'valid' | 'soon' | 'expired' } | null {
  let expiresAt = rx.expiresAt ?? null;
  if (!expiresAt && rx.prescribedAt) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(rx.prescribedAt);
    if (m) expiresAt = `${Number(m[1]) + RX_VALID_YEARS}-${m[2]}-${m[3]}`;
  }
  if (!expiresAt) return rx.status === 'expired' ? { expiresAt: '', state: 'expired' } : null;
  // A date with no time is the end of that day here.
  const at = /^\d{4}-\d{2}-\d{2}$/.test(expiresAt) ? new Date(`${expiresAt}T23:59:59`).getTime() : Date.parse(expiresAt);
  const state = rx.status === 'expired' || at < now ? 'expired' : at - now <= RX_SOON_DAYS * 86_400_000 ? 'soon' : 'valid';
  return { expiresAt, state };
}

/** "Expires Apr 2028" / "Expired Apr 2026"; null without a date. Pure. */
export function expiryLine(rx: Pick<Prescription, 'expiresAt' | 'prescribedAt' | 'status'>, fr = false, now = Date.now()): string | null {
  const e = rxExpiry(rx, now);
  if (!e?.expiresAt) return null;
  const [y, mo] = e.expiresAt.split('-').map(Number);
  const month = new Date(y!, (mo ?? 1) - 1, 15).toLocaleDateString(fr ? 'fr-CA' : 'en-CA', { month: 'short', year: 'numeric' });
  return e.state === 'expired' ? (fr ? `Expirée ${month}` : `Expired ${month}`) : (fr ? `Expire ${month}` : `Expires ${month}`);
}

/** Review status as a badge: tone + label. An expired or soon-expiring Rx says so first. */
export function rxStatus(rx: Prescription, now = Date.now()): { tone: 'success' | 'warning' | 'danger' | 'neutral'; label: string } {
  const e = rxExpiry(rx, now);
  if (e?.state === 'expired') return { tone: 'warning', label: 'Expired' };
  if (rx.status === 'discrepancy') return { tone: 'danger', label: 'Discrepancy' };
  if (e?.state === 'soon') return { tone: 'warning', label: 'Expires soon' };
  if (rx.verified) return { tone: 'success', label: 'Verified' };
  return { tone: 'neutral', label: 'Not verified' };
}

/** "Progressive" when the type is known, else "Prescription". */
export function rxTypeLabel(rx: Prescription): string {
  return rx.type ? RX_TYPE_LABEL[rx.type] : 'Prescription';
}
