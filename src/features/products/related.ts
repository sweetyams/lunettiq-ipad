/**
 * "More like this" on a frame page, as several short rows rather than one mixed list: the same
 * shape, the same colour, the same material, a similar size. Built from the catalogue already on
 * the device (shape and material metafields, the colour in the title) and from Foundry's related
 * products with their reasons. The frame's own family is never listed: its colours are the dots
 * above. Pure, tested.
 */
import { productKey, type Product } from '@/src/api/products.types';
import type { RelatedProduct } from '@/src/api/useRelatedProducts';
import { eyewearType, parseFrameTitle, type EyewearType, type FrameFamily } from './families';
import { humanise, metaValue } from './specs';

export interface RelatedItem {
  key: string;
  /** What `/products/…` opens it. */
  to: string;
  name: string;
  image: string | null;
  /** The line under the name: its colour, or why it is here. */
  note: string | null;
  /** Dollars. */
  price: number | null;
}
export interface RelatedGroup { key: 'shape' | 'colour' | 'material' | 'size' | 'more'; label: string; items: RelatedItem[] }

const titleOf = (t: Product['title'] | RelatedProduct['title']) => (typeof t === 'string' ? t : t?.en ?? t?.fr ?? '');
const titleCase = (v: string) => v.charAt(0).toUpperCase() + v.slice(1).toLowerCase();
const meta = (p: Product, key: string) => metaValue(p.metafields as Record<string, unknown> | undefined, key).toLowerCase();
const colourOf = (p: Product) => parseFrameTitle(titleOf(p.title)).colour?.trim().toLowerCase() ?? '';

export interface RelatedInput {
  related: RelatedProduct[];
  families: FrameFamily[];
  /** The frame on screen. */
  current: { family: string; colour: string | null; shape: string; material: string; type?: EyewearType | null };
}

export function relatedGroups({ related, families, current }: RelatedInput, max = 10): RelatedGroup[] {
  const own = current.family.trim().toUpperCase();
  const others = families.filter((f) => f.name.trim().toUpperCase() !== own);
  const colour = (current.colour ?? '').trim().toLowerCase();
  const shape = current.shape.trim().toLowerCase();
  const material = current.material.trim().toLowerCase();

  /** Optical beside an optical frame, sun beside a sun one, when the family has it. */
  const like = (list: Product[]) => list.find((p) => current.type && eyewearType(p) === current.type) ?? list[0];
  /** A family as the member that matches, in the current colour when it comes in it. */
  const fromFamily = (f: FrameFamily, matching: Product[]): RelatedItem => {
    const m = like(matching.filter((p) => colour && colourOf(p) === colour)) ?? (matching.includes(f.lead) && (!current.type || eyewearType(f.lead) === current.type) ? f.lead : like(matching)!);
    const c = parseFrameTitle(titleOf(m.title)).colour;
    const price = Number(m.priceMin ?? f.priceMin);
    return { key: f.key, to: productKey(m), name: f.name, image: m.images?.[0]?.url ?? null, note: c ? titleCase(c) : null, price: Number.isFinite(price) && price > 0 ? price : null };
  };
  const fromRelated = (r: RelatedProduct): RelatedItem => {
    const { family, colour: c } = parseFrameTitle(titleOf(r.title));
    return { key: family.toUpperCase(), to: r.handle, name: family, image: r.image, note: c ? titleCase(c) : r.matchReasons?.[0] ?? null, price: r.price != null ? r.price / 100 : null };
  };
  // A value nearly every frame shares (acetate, on an acetate collection) says nothing: no row for it.
  const byMeta = (key: string, value: string) => {
    if (!value) return [];
    const hits = others.flatMap((f) => { const m = f.members.filter((p) => meta(p, key) === value); return m.length ? [fromFamily(f, m)] : []; });
    return others.length >= 6 && hits.length > others.length * 0.6 ? [] : hits;
  };
  const reason = (re: RegExp) => related.filter((r) => r.matchReasons?.some((x) => re.test(x)) && parseFrameTitle(titleOf(r.title)).family.trim().toUpperCase() !== own).map(fromRelated);
  const unique = (items: RelatedItem[]) => items.filter((it, i) => items.findIndex((o) => o.key === it.key) === i).slice(0, max);

  const groups: RelatedGroup[] = [
    { key: 'shape', label: shape ? `Similar shapes · ${humanise(shape)}` : 'Similar shapes', items: unique([...byMeta('frame_shape', shape), ...reason(/shape|forme/i)]) },
    { key: 'colour', label: colour ? `Also in ${colour}` : 'Same colour', items: unique(colour ? others.flatMap((f) => { const m = f.members.filter((p) => colourOf(p) === colour); return m.length ? [fromFamily(f, m)] : []; }) : []) },
    { key: 'material', label: material ? `Same material · ${humanise(material)}` : 'Same material', items: unique([...byMeta('frame_material', material), ...reason(/material|mati[eè]re/i)]) },
    { key: 'size', label: 'Similar size', items: unique(reason(/size|width|fit|taille/i)) },
  ];
  const listed = new Set(groups.flatMap((g) => g.items.map((i) => i.key)));
  const rest = unique(related.map(fromRelated).filter((i) => i.key !== own && !listed.has(i.key)));
  const out = groups.filter((g) => g.items.length > 0);
  if (rest.length) out.push({ key: 'more', label: out.length ? 'You may also like' : 'More like this', items: rest });
  return out;
}
