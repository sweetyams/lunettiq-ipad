import { describe, expect, it } from 'vitest';
import type { Product } from '@/src/api/products.types';
import { groupByFamily } from './families';
import { relatedGroups } from './related';

const p = (id: string, title: string, shape: string, material = 'acetate') =>
  ({ shopifyId: id, handle: id, title, images: [{ url: `${id}.jpg` }], priceMin: '290', tags: [], metafields: { 'custom.frame_shape': { value: shape }, 'custom.frame_material': { value: material } } }) as unknown as Product;

const catalogue = groupByFamily([
  p('marais-blue', 'MARAIS © BLUE', 'round'), p('marais-black', 'MARAIS © BLACK', 'round'),
  p('aura-green', 'AURA © GREEN', 'round'), p('aura-black', 'AURA © BLACK', 'round'),
  p('lang-black', 'LANG © BLACK', 'square', 'metal'),
  p('nova-red', 'NOVA © RED', 'cat_eye', 'metal'),
]);
const current = { family: 'MARAIS', colour: 'BLACK', shape: 'round', material: 'acetate' };

describe('more like this, in groups', () => {
  it('lists the same shape and the same colour apart, never the frame’s own family', () => {
    const groups = relatedGroups({ related: [], families: catalogue, current });
    expect(groups.map((g) => g.key)).toEqual(['shape', 'colour']);
    expect(groups[0]!.label).toBe('Similar shapes · Round');
    expect(groups[0]!.items.map((i) => i.name)).toEqual(['AURA']);
    expect(groups[1]!.items.map((i) => i.name)).toEqual(['AURA', 'LANG']);
  });

  it('shows a similar frame in the colour on screen when it comes in it', () => {
    const [shape] = relatedGroups({ related: [], families: catalogue, current });
    expect(shape!.items[0]).toMatchObject({ to: 'aura-black', note: 'Black', image: 'aura-black.jpg', price: 290 });
  });

  it('adds Foundry’s related frames by their reason, and the rest last', () => {
    const related = [
      { id: '1', handle: 'nova-red', title: 'NOVA © RED', image: 'n.jpg', price: 29000, matchReasons: ['Similar size'] },
      { id: '2', handle: 'zed', title: { en: 'ZED © GOLD' }, image: null, price: null, matchReasons: [] },
      { id: '3', handle: 'marais-blue', title: 'MARAIS © BLUE', image: null, price: null, matchReasons: ['Same shape'] },
    ];
    const groups = relatedGroups({ related, families: catalogue, current });
    expect(groups.find((g) => g.key === 'size')!.items.map((i) => i.to)).toEqual(['nova-red']);
    expect(groups.at(-1)).toMatchObject({ key: 'more', label: 'You may also like' });
    expect(groups.at(-1)!.items.map((i) => i.name)).toEqual(['ZED']);
  });

  it('drops a row for a value nearly every frame has, and prefers the frame’s own type', () => {
    const many = groupByFamily([
      p('marais-black', 'MARAIS © BLACK', 'round'),
      ...['A', 'B', 'C', 'D', 'E', 'F'].flatMap((n) => [
        { ...p(`${n}-sun`, `${n} © BLACK`, 'square'), productType: 'Sunglasses' } as Product,
        { ...p(`${n}-opt`, `${n} © BLACK`, 'square'), productType: 'Optics' } as Product,
      ]),
    ]);
    const groups = relatedGroups({ related: [], families: many, current: { ...current, type: 'optical' } });
    expect(groups.map((g) => g.key)).toEqual(['colour']);
    expect(groups[0]!.items[0]!.to).toBe('A-opt');
  });

  it('never groups by material, even when Foundry says so (almost every frame is acetate)', () => {
    const related = [{ id: '4', handle: 'lang-black', title: 'LANG © BLACK', image: null, price: null, matchReasons: ['Same material'] }];
    const groups = relatedGroups({ related, families: catalogue, current });
    expect(groups.map((g) => g.key)).not.toContain('material');
    expect(groups.find((g) => g.key === 'more')).toBeUndefined();
  });

  it('is one plain row when nothing is known about the frame', () => {
    const groups = relatedGroups({ related: [{ id: '2', handle: 'zed', title: 'ZED', image: null, price: 1000 }], families: [], current: { family: 'X', colour: null, shape: '', material: '' } });
    expect(groups).toEqual([{ key: 'more', label: 'More like this', items: [{ key: 'ZED', to: 'zed', name: 'ZED', image: null, note: null, price: 10 }] }]);
  });
});
