import { describe, expect, it } from 'vitest';
import { flowOf, frameOnly, lensesOn, quoteLines, type LensDraft } from './quote';

const progressive: LensDraft = {
  cart: { attributes: [{ key: '_lensType', value: 'progressive' }], addonLines: [], pricingLines: [], configData: { flowId: 'flow-1', selections: { g1: ['c1'] } } },
  price: { basePrice: 25000, addons: 30000, total: 55000, pricingLines: [{ code: 'prog', label: 'Progressive', amount: 25000 }, { code: 'blue', label: 'Blue light', amount: 5000 }] },
};

describe('quote', () => {
  it('puts the same lenses on another frame at that frame’s price', () => {
    const other = lensesOn(31000, progressive);
    expect(other.price).toMatchObject({ basePrice: 31000, addons: 30000, total: 61000 });
    expect(other.cart).toBe(progressive.cart);
  });

  it('knows a frame alone has no flow', () => {
    expect(flowOf(frameOnly(25000))).toBeNull();
    expect(flowOf(progressive)).toBe('flow-1');
    expect(flowOf(undefined)).toBeNull();
  });

  it('adds the order up frame by frame', () => {
    const { lines, subtotalCents } = quoteLines(
      [{ id: 'a', name: 'Hatley', baseCents: 25000 }, { id: 'b', name: 'Noa', baseCents: 31000 }],
      { a: progressive },
    );
    expect(lines[0]).toMatchObject({ totalCents: 55000, hasLenses: true });
    expect(lines[0]!.lenses).toHaveLength(2);
    expect(lines[1]).toMatchObject({ totalCents: 31000, hasLenses: false, lenses: [] });
    expect(subtotalCents).toBe(86000);
  });
});
