import { describe, expect, it } from 'vitest';
import type { FilterGroup } from '@/src/api/filters.types';
import { rowsByColour, rowsByGroup, rowsByMeta } from './frameRows';
import type { FrameFamily } from './families';

const fam = (name: string, colours: string[], ids: string[]) =>
  ({ key: name, name, colours, members: ids.map((id) => ({ shopifyId: id, id })), lead: { shopifyId: ids[0], id: ids[0] } }) as unknown as FrameFamily;

describe('frame rows', () => {
  const a = fam('AURA', ['GREEN', 'Black'], ['1', '2']);
  const b = fam('LANG', ['BLACK'], ['3']);

  it('groups by colour, most common first, each family once per colour', () => {
    const rows = rowsByColour([a, b]);
    expect(rows.map((r) => r.label)).toEqual(['Black', 'Green']);
    expect(rows[0]!.families).toEqual([a, b]);
  });

  it('groups by a filter group in its own order and drops empty values', () => {
    const group: FilterGroup = { id: 'g', code: 'shape', label: { en: 'Shape' }, displayType: 'text', values: [
      { id: 'v1', value: 'round', label: { en: 'Round', fr: 'Ronde' }, swatchHex: null },
      { id: 'v2', value: 'square', label: { en: 'Square' }, swatchHex: null },
      { id: 'v3', value: 'cat', label: { en: 'Cat-eye' }, swatchHex: null },
    ] };
    const rows = rowsByGroup([a, b], group, { '2': { shape: ['round'] }, '3': { shape: ['square', 'round'] } }, 'fr');
    expect(rows.map((r) => r.label)).toEqual(['Ronde', 'Square']);
    expect(rows[0]!.families).toEqual([a, b]);
  });

  it('shows each family in the colour of its row, not its lead colour', () => {
    const marais = { key: 'MARAIS', name: 'MARAIS', colours: ['BLUE', 'BLACK'], members: [
      { shopifyId: 'm-blue', title: 'MARAIS © BLUE' }, { shopifyId: 'm-black', title: 'MARAIS © BLACK' },
    ] } as unknown as FrameFamily;
    (marais as { lead: unknown }).lead = marais.members[0];
    const group: FilterGroup = { id: 'g', code: 'colour', label: { en: 'Colour' }, displayType: 'swatch', values: [
      { id: 'c1', value: 'black', label: { en: 'Black' }, swatchHex: '#000' },
      { id: 'c2', value: 'blue', label: { en: 'Blue' }, swatchHex: '#00f' },
    ] };
    // The blue frame also carries "black" (its temples): the one named Black still wins the Black row.
    const rows = rowsByGroup([marais], group, { 'm-blue': { colour: ['blue', 'black'] }, 'm-black': { colour: ['black'] } }, 'en');
    expect(rows[0]!.show?.MARAIS).toBe(marais.members[1]);
    expect(rows[1]!.show?.MARAIS).toBeUndefined();
  });

  it('groups by a product metafield, most common first, leaving out frames without it', () => {
    const shaped = (name: string, shape?: string) =>
      ({ key: name, name, colours: [], members: [{ id: name, metafields: shape ? { 'custom.frame_shape': { value: shape } } : {} }], lead: { id: name } }) as unknown as FrameFamily;
    const rows = rowsByMeta([shaped('A', 'cat_eye'), shaped('B', 'square'), shaped('C', 'Square'), shaped('D')], 'frame_shape');
    expect(rows.map((r) => [r.label, r.families.length])).toEqual([['Square', 2], ['Cat eye', 1]]);
  });
});

import { isUnhelpfulGroup } from './frameRows';
describe('isUnhelpfulGroup', () => {
  it('leaves out material (EN or FR), keeps shape and colour', () => {
    expect(isUnhelpfulGroup({ code: 'frame_material' })).toBe(true);
    expect(isUnhelpfulGroup({ code: 'g7', label: { fr: 'Matière' } })).toBe(true);
    expect(isUnhelpfulGroup({ code: 'shape' })).toBe(false);
    expect(isUnhelpfulGroup({ code: 'colour', label: { en: 'Colour' } })).toBe(false);
  });
});
