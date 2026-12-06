import { describe, it, expect } from 'vitest';
import { frameStock, stockLine, sharedSkuPrefix, memberFor, type LevelName } from '@/src/api/familyStock';

const ND = 'nd', SV = 'sv', BASE = 'base';
const lv = (itemId: string, locationId: string, locationName: string, available: number | null, onHand = available ?? 0): LevelName => ({ itemId, locationId, locationName, available, onHand });

describe('frameStock', () => {
  const levels = [
    lv('a', ND, 'Notre Dame', 2), lv('a', SV, 'St Viateur', 1), lv('a', BASE, 'St Viateur basement', 0),
    lv('b', SV, 'St Viateur', 3),
    lv('c', ND, 'Notre Dame', 0),
  ];
  it('splits here from the other stores and drops empty ones', () => {
    const s = frameStock('a', levels, ND);
    expect(s).toMatchObject({ here: 2, total: 3, state: 'here' });
    expect(s.elsewhere).toEqual([{ locationId: SV, name: 'St Viateur', available: 1 }]);
    expect(stockLine(s)).toBe('2 here · 1 at St Viateur');
  });
  it('says elsewhere when only another store has it', () => {
    const s = frameStock('b', levels, ND);
    expect(s.state).toBe('elsewhere');
    expect(stockLine(s)).toBe('0 here · 3 at St Viateur');
    expect(stockLine(s, true)).toBe('0 ici · 3 à St Viateur');
  });
  it('says none when no store has it', () => {
    const s = frameStock('c', levels, ND);
    expect(s.state).toBe('none');
    expect(stockLine(s)).toBe('None in any store');
  });
  it('falls back to on hand when Foundry gives no available', () => {
    expect(frameStock('x', [lv('x', ND, 'Notre Dame', null, 4)], ND).here).toBe(4);
  });
  it('counts every store as elsewhere when the iPad has no store', () => {
    expect(frameStock('a', levels, null)).toMatchObject({ here: 0, total: 3, state: 'elsewhere' });
  });
});

describe('sharedSkuPrefix', () => {
  it('finds the family start', () => expect(sharedSkuPrefix(['PUFF-BLACK', 'PUFF-WHITE / SILVER', null])).toBe('PUFF-'));
  it('ignores case', () => expect(sharedSkuPrefix(['Jane-pink', 'JANE-BLACK'])).toBe('Jane-'));
  it('gives up under three letters', () => expect(sharedSkuPrefix(['AB-1', 'AC-2'])).toBeNull());
  it('is null with no SKUs', () => expect(sharedSkuPrefix([null, ''])).toBeNull());
});

describe('memberFor', () => {
  const m = (id: string, productHandle: string | null, productId: string | null, itemId: string | null = id) =>
    ({ id, itemId, productHandle, productId, colour: null, inventorySku: null, inventoryOnHand: null });
  it('matches by handle, then by canonical id, and skips members without a stock item', () => {
    const list = [m('1', 'puff-black', null, null), m('2', 'puff-black', 'p2'), m('3', null, 'p3')];
    expect(memberFor(list, { handle: 'puff-black' })?.id).toBe('2');
    expect(memberFor(list, { handle: 'other', id: 'p3' })?.id).toBe('3');
    expect(memberFor(list, { handle: 'none' })).toBeUndefined();
  });
});
