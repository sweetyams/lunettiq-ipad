import { describe, expect, it } from 'vitest';
import { frameForOrder, searchPickups } from './pickup';
import type { OrderItem } from '@/src/api/ordersMapping';

const products = [{ title: 'HATLEY © TORTOISE' }, { title: 'HATLEY © BLACK' }, { title: 'JUNE © BLUE' }, { title: { en: 'MARAIS © BLUE' } }];
const order = (clientName: string, frameSku: string, description: string) => ({ clientName, frameSku, frameColour: null, description }) as OrderItem;

describe('pickup', () => {
  it('finds the colourway an order names', () => {
    expect(frameForOrder(products, 'HATLEY-BLACK')).toBe(products[1]);
    expect(frameForOrder(products, 'marais', 'Blue')).toBe(products[3]);
  });
  it('falls back to the family, and to nothing for an unknown frame', () => {
    expect(frameForOrder(products, 'HATLEY-GREEN')).toBe(products[0]);
    expect(frameForOrder(products, 'OXFORD-GREY')).toBeNull();
    expect(frameForOrder(products, null)).toBeNull();
  });
  it('searches ready orders by name, frame or lens, every word', () => {
    const items = [order('Emma Côté', 'JUNE-BLUE', 'June Blue · Progressive'), order('Liam Bergeron', 'MARAIS-BLUE', 'Marais Blue · Single vision')];
    expect(searchPickups(items, 'cote')).toEqual([items[0]]);
    expect(searchPickups(items, 'blue')).toEqual(items);
    expect(searchPickups(items, 'marais single')).toEqual([items[1]]);
    expect(searchPickups(items, '')).toEqual(items);
  });
});
