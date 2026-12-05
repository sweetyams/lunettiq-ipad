import { describe, it, expect } from 'vitest';
import { readRxScan, scanWarnings, RxScanUnread } from './rxScan';

describe('reading a prescription photo', () => {
  it('takes Foundry’s answer as it is sent', () => {
    const r = readRxScan({
      success: true,
      od: { sphere: -2, cylinder: -0.5, axis: 90, add: null, prismH: null },
      os: { sphere: -2.25, cylinder: null, axis: null, add: null },
      pd: 62, pdRight: null, pdLeft: null,
      prescriptionDate: '2026-10-02', prescriberName: 'Dr Roy', prescriberClinic: ' ',
      confidence: 'medium',
      warnings: [{ field: 'prescriptionDate', message: 'Older than a year' }],
    });
    expect(r.od).toEqual({ sphere: -2, cylinder: -0.5, axis: 90, add: null });
    expect(r.pd).toBe(62);
    expect(r.prescriberClinic).toBeNull();
    expect(r.confidence).toBe('medium');
    expect(r.warnings).toEqual(['Older than a year']);
  });

  it('refuses a photo that is not a prescription, with the reason', () => {
    expect(() => readRxScan({ success: false, error: 'This is a receipt' })).toThrow('This is a receipt');
    expect(() => readRxScan({ success: false })).toThrow(RxScanUnread);
  });

  it('counts a read with no values as not read', () => {
    expect(() => readRxScan({ success: true, od: { sphere: null }, os: {}, pd: null })).toThrow(RxScanUnread);
  });

  it('reads warnings as plain lines, old or new shape', () => {
    expect(scanWarnings(['A', { field: 'x', message: 'B' }, { field: 'y' }, null])).toEqual(['A', 'B']);
    expect(scanWarnings(undefined)).toEqual([]);
  });
});
