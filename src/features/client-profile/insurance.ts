/**
 * D4b · Vision insurance on the client file (plan C4): insurer, renewal month, cycle
 * (1 or 2 years) and coverage amount. Staff ask at checkout; a yearly Foundry flow uses them.
 *
 * Stored on Foundry's `insurance_profiles` (`/api/admin/multi-pair/insurance`). Foundry has
 * `annualAllowance` (cents), `usedThisYear` (cents) and `renewalDate` today; `renewalMonth`,
 * `cycleYears`, `coverageCents` and `lastClaimedAt` are requested (doc 08 D4b.1). Until they
 * land, the month is read back from `renewalDate` and the cycle defaults to 1 year.
 * Pure mappers, tested.
 */

export interface ClientInsurance {
  id?: string;
  provider: string;
  /** Plan or policy name/number (Foundry `planType`). */
  plan?: string | null;
  /** 1–12. */
  renewalMonth: number | null;
  cycleYears: 1 | 2;
  /** Coverage per cycle, in cents. */
  coverageCents: number | null;
  /** Spent in the current cycle, cents (Foundry `usedThisYear`). */
  usedCents: number;
  /** Last time they claimed glasses (YYYY-MM-DD). */
  lastClaimedAt?: string | null;
  notes?: string | null;
  /** Foundry's own answer (GET only, derived), preferred over the iPad's sum when present. */
  nextEligibleAt?: string | null;
}

const num = (v: unknown): number | null => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() && Number.isFinite(Number(v))) return Number(v);
  return null;
};

/** Foundry row → iPad model. Accepts today's fields and the requested ones. */
export function fromFoundryInsurance(raw: unknown): ClientInsurance | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const provider = typeof r.provider === 'string' ? r.provider : '';
  if (!provider) return null;
  const cycle = (num(r.renewalCycleYears) ?? num(r.cycleYears)) === 2 ? 2 : 1;
  let month = num(r.renewalMonth);
  if (month == null && typeof r.renewalDate === 'string' && /^\d{4}-\d{2}/.test(r.renewalDate)) month = Number(r.renewalDate.slice(5, 7));
  const annual = num(r.annualAllowance);
  // Older iPad saves used dollars in `coverageAmount`.
  const legacyDollars = num(r.coverageAmount);
  // Foundry: `annualAllowance` is the coverage amount in cents (for the whole cycle).
  const coverage = num(r.coverageCents) ?? annual ?? (legacyDollars != null ? Math.round(legacyDollars * 100) : null);
  const { notes, lastClaim } = splitClaimNote(typeof r.notes === 'string' ? r.notes : null);
  const last = typeof r.lastClaimedAt === 'string' ? r.lastClaimedAt.slice(0, 10) : lastClaim;
  return {
    id: typeof r.id === 'string' ? r.id : undefined,
    provider,
    plan: typeof r.planType === 'string' ? r.planType : typeof r.policyNumber === 'string' ? r.policyNumber : null,
    renewalMonth: month != null && month >= 1 && month <= 12 ? month : null,
    cycleYears: cycle,
    coverageCents: coverage,
    usedCents: num(r.usedThisYear) ?? 0,
    lastClaimedAt: last,
    notes,
    nextEligibleAt: typeof r.nextEligibleAt === 'string' ? r.nextEligibleAt.slice(0, 10) : null,
  };
}

const CLAIM_LINE = /^Last claim: (\d{4}-\d{2}-\d{2})$/m;

/**
 * Foundry has no last-claim field yet (asked, not agreed), so the date rides in the notes
 * as a "Last claim: YYYY-MM-DD" line and is read back from there. Pure, tested.
 */
export function splitClaimNote(raw: string | null): { notes: string | null; lastClaim: string | null } {
  if (!raw) return { notes: null, lastClaim: null };
  const m = raw.match(CLAIM_LINE);
  const rest = raw.replace(CLAIM_LINE, '').replace(/\n{2,}/g, '\n').trim();
  return { notes: rest || null, lastClaim: m ? m[1]! : null };
}

export function joinClaimNote(notes: string | null | undefined, lastClaim: string | null | undefined): string | undefined {
  const parts = [notes?.trim(), lastClaim ? `Last claim: ${lastClaim}` : null].filter(Boolean);
  return parts.length ? parts.join('\n') : undefined;
}

/** 1st of the next renewal month as ISO (for Foundry's `renewalDate`), or undefined. */
export function renewalDateFor(month: number | null, today: Date): string | undefined {
  if (!month) return undefined;
  const y = today.getFullYear();
  const startOfToday = new Date(y, today.getMonth(), today.getDate());
  const year = new Date(y, month - 1, 1) > startOfToday ? y : y + 1;
  return `${year}-${String(month).padStart(2, '0')}-01`;
}

/** iPad model → POST/PATCH body. Sends today's fields and the requested ones (Zod strips unknown keys). */
export function toFoundryInsurance(i: ClientInsurance, customerId: string, today = new Date()) {
  const coverage = i.coverageCents != null ? Math.max(0, Math.round(i.coverageCents)) : null;
  return {
    customerId,
    provider: i.provider.trim(),
    ...(i.plan?.trim() ? { planType: i.plan.trim() } : {}),
    // Foundry's agreed fields: coverage in cents, renewal month from renewalDate, cycle 1|2.
    annualAllowance: coverage ?? 0,
    usedThisYear: Math.max(0, Math.round(i.usedCents)),
    ...(renewalDateFor(i.renewalMonth, today) ? { renewalDate: renewalDateFor(i.renewalMonth, today) } : {}),
    renewalCycleYears: i.cycleYears,
    ...(joinClaimNote(i.notes, i.lastClaimedAt) ? { notes: joinClaimNote(i.notes, i.lastClaimedAt) } : {}),
  };
}

/**
 * When they can next claim glasses. With a renewal month: the first renewal after the last
 * claim, plus one more year on a 2-year cycle. Without one: last claim + cycle. With no
 * claim on file: the next renewal. Returns 'now' when that date has passed.
 */
export function nextEligible(i: ClientInsurance, today: Date): string | null {
  if (i.nextEligibleAt && /^\d{4}-\d{2}-\d{2}$/.test(i.nextEligibleAt)) {
    const [y, m, d] = i.nextEligibleAt.split('-').map(Number) as [number, number, number];
    return new Date(y, m - 1, d) <= today ? 'now' : i.nextEligibleAt;
  }
  const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  if (i.lastClaimedAt && /^\d{4}-\d{2}-\d{2}$/.test(i.lastClaimedAt)) {
    const [y, m, d] = i.lastClaimedAt.split('-').map(Number) as [number, number, number];
    const claim = new Date(y, m - 1, d);
    let at: Date;
    if (i.renewalMonth) {
      const r = new Date(y, i.renewalMonth - 1, 1);
      const firstRenewal = r > claim ? r : new Date(y + 1, i.renewalMonth - 1, 1);
      at = new Date(firstRenewal.getFullYear() + (i.cycleYears - 1), firstRenewal.getMonth(), 1);
    } else {
      at = new Date(y + i.cycleYears, m - 1, d);
    }
    return at <= today ? 'now' : fmt(at);
  }
  return renewalDateFor(i.renewalMonth, today) ?? null;
}

const MONTHS = {
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  fr: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
};

export function monthName(m: number, lang: string): string {
  return (lang === 'fr' ? MONTHS.fr : MONTHS.en)[m - 1] ?? '';
}

/** One line for checkout and the visit: "Sun Life · $300 every 2 years · renews January". */
export function insuranceLine(i: ClientInsurance | null, lang: string): string | null {
  if (!i?.provider) return null;
  const fr = lang === 'fr';
  const parts = [i.provider];
  if (i.coverageCents != null) {
    const amt = `$${(i.coverageCents / 100).toFixed(0)}`;
    parts.push(i.cycleYears === 2 ? (fr ? `${amt} aux 2 ans` : `${amt} every 2 years`) : (fr ? `${amt} par année` : `${amt} a year`));
  }
  if (i.renewalMonth) parts.push(fr ? `renouvelle en ${monthName(i.renewalMonth, 'fr')}` : `renews ${monthName(i.renewalMonth, 'en')}`);
  return parts.join(' · ');
}

/** Coverage left in the current cycle, cents. */
export function coverageLeft(i: ClientInsurance | null): number | null {
  if (!i || i.coverageCents == null) return null;
  return Math.max(0, i.coverageCents - i.usedCents);
}
