import { describe, it, expect } from 'vitest';
import { measurementWarnings } from '@/src/features/client-profile/measurements';

const w = (v: Record<string, string>, strict = false) => measurementWarnings(v, false, strict).map((x) => x.text);

describe('measurement warnings', () => {
  it('flags a PD of 30 and 21', () => {
    expect(w({ 'pd.od': '30', 'pd.os': '21' })).toEqual(['PD uneven: 30 / 21 mm. Measure again.']);
  });
  it('is quiet for a normal reading', () => {
    expect(w({ 'pd.od': '31', 'pd.os': '31.5', pdBinocular: '62.5', 'ocHeight.od': '22', 'ocHeight.os': '22.5' })).toEqual([]);
  });
  it('flags one eye missing', () => {
    expect(w({ 'pd.od': '31' })).toEqual(['PD for the left eye is missing.']);
    expect(w({ 'ocHeight.os': '20' })).toEqual(['Height for the right eye is missing.']);
  });
  it('flags uneven heights', () => {
    expect(w({ pdBinocular: '62', 'ocHeight.od': '24', 'ocHeight.os': '18' })[0]).toMatch(/Heights uneven: 24 \/ 18/);
  });
  it('flags mono PD that does not add up to the total', () => {
    expect(w({ 'pd.od': '31', 'pd.os': '31', pdBinocular: '66' })[0]).toMatch(/but total is 66/);
  });
  it('flags a missing PD only when ordering', () => {
    expect(w({})).toEqual([]);
    expect(w({}, true)).toEqual(['No PD yet: take it before ordering.']);
  });
  it('accepts decimal commas and speaks French', () => {
    expect(measurementWarnings({ 'pd.od': '31,5', 'pd.os': '28' }, true)[0]!.text).toMatch(/EP inégale/);
  });
});

import { edgeThickness, LENS_INDICES } from '@/src/features/visit/lensMath';

describe('lens thickness', () => {
  it('gets thinner as the index goes up', () => {
    const edges = LENS_INDICES.map((l) => edgeThickness(-4, l.index, 1));
    expect(edges[0]).toBeCloseTo(4, 1);
    expect([...edges].sort((a, b) => b - a)).toEqual(edges);
  });
  it('is thick in the middle for plus lenses', () => {
    expect(edgeThickness(3, 1.5, 0)).toBeGreaterThan(edgeThickness(3, 1.5, 1));
  });
});
