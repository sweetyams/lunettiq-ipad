/**
 * Stock in every store for a frame and its other colours (power-up P1/P2, Dec 6).
 *
 * The storefront family gives the family id. Its members (`GET /api/product-families/{id}/members`)
 * carry each colour's stock item (`itemId`, `inventorySku`) and its product handle. Each store's count
 * comes from `GET /api/inventory?fields=names`, where `available` is on hand less committed less holds.
 * Pure helpers here; the hook is in useFamilyStock.ts.
 */

/** One row of `GET /api/product-families/{id}/members` (only what the iPad reads). */
export interface FamilyMember {
  id: string;
  itemId: string | null;
  productId: string | null;
  productHandle: string | null;
  colour: string | null;
  inventorySku: string | null;
  inventoryOnHand: number | null;
}

/** One row of `GET /api/inventory?fields=names`. */
export interface LevelName {
  itemId: string;
  locationId: string;
  locationName: string;
  onHand: number;
  available: number | null;
}

export interface StoreCount { locationId: string; name: string; available: number }

/** A frame's stock: here, in each other store with any, and in all. */
export interface FrameStock {
  itemId: string;
  here: number;
  elsewhere: StoreCount[];
  total: number;
  /** Where the client can have it: in this store, only in another, or nowhere. */
  state: 'here' | 'elsewhere' | 'none';
}

const units = (l: LevelName) => Math.max(0, l.available ?? l.onHand ?? 0);

/** Stock for one item from its levels, `hereId` being this iPad's store. Pure. */
export function frameStock(itemId: string, levels: LevelName[], hereId: string | null): FrameStock {
  const mine = levels.filter((l) => l.itemId === itemId);
  let here = 0;
  const byStore = new Map<string, StoreCount>();
  for (const l of mine) {
    const n = units(l);
    if (hereId && String(l.locationId) === String(hereId)) { here += n; continue; }
    const s = byStore.get(String(l.locationId)) ?? { locationId: String(l.locationId), name: l.locationName, available: 0 };
    s.available += n;
    byStore.set(s.locationId, s);
  }
  const elsewhere = [...byStore.values()].filter((s) => s.available > 0).sort((a, b) => b.available - a.available);
  const total = here + elsewhere.reduce((n, s) => n + s.available, 0);
  return { itemId, here, elsewhere, total, state: here > 0 ? 'here' : total > 0 ? 'elsewhere' : 'none' };
}

/** "2 here · 1 at St Viateur", or "None in any store". Pure. */
export function stockLine(s: FrameStock, fr = false): string {
  const parts = [fr ? `${s.here} ici` : `${s.here} here`];
  for (const o of s.elsewhere) parts.push(fr ? `${o.available} à ${o.name}` : `${o.available} at ${o.name}`);
  if (s.total === 0) return fr ? 'Aucune en magasin' : 'None in any store';
  return parts.join(' · ');
}

/**
 * The search term that finds every colour's levels in one request: the SKUs' shared start
 * ("PUFF-BLACK", "PUFF-WHITE" → "PUFF-"). Null when they share fewer than 3 characters. Pure.
 */
export function sharedSkuPrefix(skus: (string | null | undefined)[]): string | null {
  const list = skus.filter((s): s is string => !!s && s.trim().length > 0).map((s) => s.trim());
  if (!list.length) return null;
  let prefix = list[0]!;
  for (const s of list.slice(1)) {
    let i = 0;
    while (i < prefix.length && i < s.length && prefix[i]!.toLowerCase() === s[i]!.toLowerCase()) i++;
    prefix = prefix.slice(0, i);
  }
  // A search for "PUFF-" also finds "PUFF-SUN-…"; anything shorter than three letters finds half the catalogue.
  return prefix.length >= 3 ? prefix : null;
}

/** The member for a product on screen: by handle, else by canonical id. Pure. */
export function memberFor(members: FamilyMember[], product: { handle?: string | null; id?: string | null }): FamilyMember | undefined {
  return members.find((m) => !!m.itemId && !!product.handle && m.productHandle === product.handle)
    ?? members.find((m) => !!m.itemId && !!product.id && m.productId === product.id);
}
