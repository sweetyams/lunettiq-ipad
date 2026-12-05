/** Pickup helpers (doc 11): the photo of an order's frame, and searching what's ready. Pure, tested. */
import type { Product } from '@/src/api/products.types';
import type { OrderItem } from '@/src/api/ordersMapping';
import { parseFrameTitle } from '@/src/features/products/families';

const norm = (s: string | null | undefined) => (s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const titleOf = (p: Pick<Product, 'title'>) => (typeof p.title === 'string' ? p.title : p.title?.en ?? p.title?.fr ?? '');

/** The catalogue frame an order's SKU names ("HATLEY-TORTOISE" → HATLEY © TORTOISE); the family's first colour when the colour isn't found. */
export function frameForOrder<P extends Pick<Product, 'title'>>(products: P[], sku: string | null, colour?: string | null): P | null {
  const want = ` ${norm(sku)} `;
  if (!want.trim()) return null;
  const wantColour = ` ${norm(colour)} `;
  let best: P | null = null;
  let bestScore = 0;
  for (const p of products) {
    const t = parseFrameTitle(titleOf(p));
    const fam = norm(t.family);
    if (!fam || !want.includes(` ${fam} `)) continue;
    const col = norm(t.colour);
    const score = fam.length + (col && (want.includes(` ${col} `) || wantColour.includes(` ${col} `)) ? 100 : 0);
    if (score > bestScore) { best = p; bestScore = score; }
  }
  return best;
}

/** Ready orders matching every word typed, against the client's name, the frame and the lens. */
export function searchPickups(items: OrderItem[], q: string): OrderItem[] {
  const words = norm(q).split(' ').filter(Boolean);
  if (!words.length) return items;
  return items.filter((o) => {
    const hay = norm(`${o.clientName} ${o.description} ${o.frameSku ?? ''} ${o.frameColour ?? ''}`);
    return words.every((w) => hay.includes(w));
  });
}
