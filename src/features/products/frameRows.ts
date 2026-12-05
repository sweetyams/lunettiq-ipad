/** Catalogue rows: families grouped under a shape, colour or material (doc 11). Pure, tested. */
import { productKey } from '@/src/api/products.types';
import type { FiltersResponse, FilterGroup } from '@/src/api/filters.types';
import { parseFrameTitle, type FrameFamily } from './families';
import type { Product } from '@/src/api/products.types';
import { metaValue } from './specs';

/** "cat_eye" → "Cat eye". */
const sentence = (v: string) => { const w = v.replace(/[_-]+/g, ' ').trim(); return w.charAt(0).toUpperCase() + w.slice(1); };

export interface FrameRow {
  key: string; label: string; swatch: string | null; families: FrameFamily[];
  /** The member to show for a family in this row (the colourway the row is about), by family key. */
  show?: Record<string, Product>;
}

const titleOf = (p: Pick<Product, 'title'>) => (typeof p.title === 'string' ? p.title : p.title?.en ?? p.title?.fr ?? '');

/** Families under each value of one filter group, in the group's own order; empty values dropped. Pure, tested. */
export function rowsByGroup(families: FrameFamily[], group: FilterGroup, products: FiltersResponse['products'], lang: string): FrameRow[] {
  return group.values
    .map((v) => ({
      key: v.id,
      label: v.label?.[lang] ?? v.label?.en ?? v.value,
      swatch: v.swatchHex,
      families: families.filter((f) => f.members.some((m) => (products[productKey(m)]?.[group.code] ?? []).includes(v.value))),
    }))
    .filter((r) => r.families.length > 0);
}

/** Families under each colour named in their titles, most common first. Needs no filter taxonomy. Pure, tested. */
export function rowsByColour(families: FrameFamily[]): FrameRow[] {
  const map = new Map<string, FrameFamily[]>();
  for (const f of families) for (const c of f.colours) {
    const k = c.trim().toLowerCase();
    if (!k) continue;
    const list = map.get(k) ?? [];
    if (!list.includes(f)) list.push(f);
    map.set(k, list);
  }
  return [...map.entries()]
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
    .map(([k, list]) => {
      const show: Record<string, Product> = {};
      for (const f of list) {
        const m = f.members.find((p) => parseFrameTitle(titleOf(p)).colour?.trim().toLowerCase() === k);
        if (m) show[f.key] = m;
      }
      return { key: k, label: k.charAt(0).toUpperCase() + k.slice(1), swatch: null, families: list, show };
    });
}


/**
 * Families under each value of one product metafield (e.g. `frame_shape`), most common first.
 * For stores whose filters carry no such group. Frames without the value are left out. Pure, tested.
 */
export function rowsByMeta(families: FrameFamily[], key: string): FrameRow[] {
  const map = new Map<string, FrameFamily[]>();
  for (const f of families) for (const m of f.members) {
    const k = metaValue(m.metafields as Record<string, unknown> | undefined, key).trim().toLowerCase();
    if (!k) continue;
    const list = map.get(k) ?? [];
    if (!list.includes(f)) list.push(f);
    map.set(k, list);
  }
  return [...map.entries()]
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
    .map(([k, list]) => ({ key: k, label: sentence(k), swatch: null, families: list }));
}
