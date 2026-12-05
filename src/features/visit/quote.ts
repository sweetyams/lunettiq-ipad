/**
 * The visit's quote (Quote step): lenses chosen once can go on every frame, and the whole
 * order adds up in one place. Pure, tested.
 */
import type { CartResult, ConfiguratorPriceSummary } from '@/src/api/configurator.types';

/** Lens choices for one frame, as the configurator hands them over. */
export interface LensDraft { cart: CartResult; price: ConfiguratorPriceSummary }

/** A frame with nothing added. */
export function frameOnly(baseCents: number): LensDraft {
  return { cart: { attributes: [], addonLines: [], pricingLines: [] }, price: { basePrice: baseCents, addons: 0, total: baseCents, pricingLines: [] } };
}

/** The flow the lens choices were made in; null for a frame alone. */
export function flowOf(d: LensDraft | undefined): string | null {
  return d?.cart.configData?.flowId ?? null;
}

/** The same lens choices on another frame: its own frame price, the same lens lines. */
export function lensesOn(baseCents: number, from: LensDraft): LensDraft {
  const addons = from.price.total - from.price.basePrice;
  return { cart: from.cart, price: { basePrice: baseCents, addons, total: baseCents + addons, pricingLines: from.price.pricingLines } };
}

export interface QuoteFrame { id: string; name: string; baseCents: number }
export interface QuoteLine { id: string; name: string; frameCents: number; lenses: { label: string; cents: number }[]; totalCents: number; hasLenses: boolean }

/** One line per frame in the order, and what they add up to before tax. */
export function quoteLines(frames: QuoteFrame[], drafts: Record<string, LensDraft | undefined>): { lines: QuoteLine[]; subtotalCents: number } {
  const lines = frames.map((f) => {
    const d = drafts[f.id];
    const lenses = (d?.price.pricingLines ?? []).map((l) => ({ label: l.label, cents: l.amount }));
    const addons = d ? d.price.total - d.price.basePrice : 0;
    return { id: f.id, name: f.name, frameCents: f.baseCents, lenses, totalCents: f.baseCents + addons, hasLenses: !!flowOf(d) };
  });
  return { lines, subtotalCents: lines.reduce((sum, l) => sum + l.totalCents, 0) };
}
