import { describe, it, expect } from 'vitest';
import { rxExpiry, expiryLine, rxStatus } from '@/src/features/client-profile/tabs/rxFormat';
import type { Prescription } from '@/src/api/prescriptions.types';

const NOW = new Date('2026-12-06T12:00:00').getTime();
const rx = (p: Partial<Prescription>): Prescription => ({ id: 'r', clientId: 'c', status: 'submitted', verified: false, createdAt: '2024-01-01', updatedAt: '2024-01-01', ...p } as Prescription);

describe('rxExpiry', () => {
  it('runs five years from the exam', () => {
    expect(rxExpiry(rx({ prescribedAt: '2023-04-12' }), NOW)).toEqual({ expiresAt: '2028-04-12', state: 'valid' });
    expect(expiryLine(rx({ prescribedAt: '2023-04-12' }), false, NOW)).toMatch(/^Expires Apr\.? 2028$/);
  });
  it('is soon within 60 days and expired after', () => {
    expect(rxExpiry(rx({ prescribedAt: '2022-01-20' }), NOW)?.state).toBe('soon');
    expect(rxExpiry(rx({ prescribedAt: '2021-12-05' }), NOW)?.state).toBe('expired');
    expect(rxExpiry(rx({ prescribedAt: '2021-12-06' }), NOW)?.state).toBe('soon');
  });
  it('prefers Foundry’s expiresAt, and trusts an expired status', () => {
    expect(rxExpiry(rx({ prescribedAt: '2025-01-01', expiresAt: '2026-06-01' }), NOW)?.state).toBe('expired');
    expect(rxExpiry(rx({ status: 'expired' }), NOW)?.state).toBe('expired');
    expect(rxExpiry(rx({}), NOW)).toBeNull();
  });
});

describe('rxStatus', () => {
  it('puts expiry before verification', () => {
    expect(rxStatus(rx({ prescribedAt: '2022-01-20', verified: true, status: 'verified' }), NOW).label).toBe('Expires soon');
    expect(rxStatus(rx({ prescribedAt: '2020-01-01', verified: true, status: 'verified' }), NOW).label).toBe('Expired');
    expect(rxStatus(rx({ prescribedAt: '2025-01-01', verified: true, status: 'verified' }), NOW).label).toBe('Verified');
    expect(rxStatus(rx({ prescribedAt: '2022-01-20', status: 'discrepancy' }), NOW).label).toBe('Discrepancy');
  });
});
