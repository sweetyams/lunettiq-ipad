import { describe, it, expect } from 'vitest';
import { coverageLeft, fromFoundryInsurance, splitClaimNote, insuranceLine, nextEligible, renewalDateFor, toFoundryInsurance, type ClientInsurance } from '@/src/features/client-profile/insurance';

const dec4 = new Date(2026, 11, 4);
const base: ClientInsurance = { provider: 'Sun Life', plan: null, renewalMonth: 1, cycleYears: 2, coverageCents: 30000, usedCents: 5000, lastClaimedAt: null, notes: null };

describe('D4b insurance mapping', () => {
  it('reads today’s Foundry row (annualAllowance, renewalDate) without the new fields', () => {
    const i = fromFoundryInsurance({ id: 'x', provider: 'Desjardins', annualAllowance: 20000, usedThisYear: 0, renewalDate: '2027-03-01T00:00:00Z', planType: 'Gold' });
    expect(i).toMatchObject({ id: 'x', provider: 'Desjardins', plan: 'Gold', renewalMonth: 3, cycleYears: 1, coverageCents: 20000 });
  });

  it('prefers the requested fields when Foundry returns them', () => {
    const i = fromFoundryInsurance({ provider: 'Sun Life', annualAllowance: 15000, renewalMonth: 1, cycleYears: 2, coverageCents: 30000, lastClaimedAt: '2025-02-10' });
    expect(i).toMatchObject({ renewalMonth: 1, cycleYears: 2, coverageCents: 30000, lastClaimedAt: '2025-02-10' });
  });

  it('reads the old iPad save (coverageAmount in dollars) and rejects empty rows', () => {
    expect(fromFoundryInsurance({ provider: 'Manulife', coverageAmount: 250 })?.coverageCents).toBe(25000);
    expect(fromFoundryInsurance(null)).toBeNull();
    expect(fromFoundryInsurance({ provider: '' })).toBeNull();
  });

  it('writes Foundry\'s agreed fields: coverage cents, renewalDate, renewalCycleYears', () => {
    const body = toFoundryInsurance({ ...base, lastClaimedAt: '2025-02-10', notes: 'Card on file' }, 'c1', dec4);
    expect(body).toMatchObject({
      customerId: 'c1', provider: 'Sun Life', annualAllowance: 30000, usedThisYear: 5000, renewalDate: '2027-01-01', renewalCycleYears: 2,
      notes: 'Card on file\nLast claim: 2025-02-10',
    });
    for (const k of ['coverageAmount', 'pairsAllowed', 'cycleYears', 'renewalMonth', 'coverageCents', 'lastClaimedAt']) expect(k in body).toBe(false);
  });

  it('reads the cycle and the last claim back from Foundry\'s row', () => {
    const i = fromFoundryInsurance({ provider: 'Sun Life', annualAllowance: 30000, renewalDate: '2027-01-01', renewalCycleYears: 2, notes: 'Card on file\nLast claim: 2025-02-10' });
    expect(i).toMatchObject({ coverageCents: 30000, cycleYears: 2, renewalMonth: 1, lastClaimedAt: '2025-02-10', notes: 'Card on file' });
    expect(splitClaimNote('Last claim: 2025-02-10')).toEqual({ notes: null, lastClaim: '2025-02-10' });
    expect(splitClaimNote(null)).toEqual({ notes: null, lastClaim: null });
    const f = fromFoundryInsurance({ provider: 'X', annualAllowance: 1, lastClaimedAt: '2026-01-05', nextEligibleAt: '2028-01-01T00:00:00Z', notes: 'Last claim: 2024-01-01' });
    expect(f?.lastClaimedAt).toBe('2026-01-05');
    expect(nextEligible(f!, dec4)).toBe('2028-01-01');
  });

  it('works out the next renewal and eligibility', () => {
    expect(renewalDateFor(12, new Date(2026, 10, 1))).toBe('2026-12-01');
    expect(renewalDateFor(null, dec4)).toBeUndefined();
    expect(nextEligible({ ...base, lastClaimedAt: '2025-02-10' }, dec4)).toBe('2027-01-01');
    expect(nextEligible({ ...base, lastClaimedAt: '2026-02-10' }, dec4)).toBe('2028-01-01');
    expect(nextEligible({ ...base, cycleYears: 1, lastClaimedAt: '2025-02-10' }, dec4)).toBe('now');
    expect(nextEligible({ ...base, renewalMonth: null, cycleYears: 1, lastClaimedAt: '2026-06-15' }, dec4)).toBe('2027-06-15');
    expect(nextEligible(base, dec4)).toBe('2027-01-01');
  });

  it('summarises for checkout in both languages', () => {
    expect(insuranceLine(base, 'en')).toBe('Sun Life · $300 every 2 years · renews January');
    expect(insuranceLine(base, 'fr')).toBe('Sun Life · $300 aux 2 ans · renouvelle en janvier');
    expect(insuranceLine(null, 'en')).toBeNull();
    expect(coverageLeft(base)).toBe(25000);
  });
});
