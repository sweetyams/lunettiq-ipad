/**
 * Checkout for a line configured in a store copy of a website flow (storeFlows.ts).
 *
 * Foundry prices a configured line only against a flow that applies to the product (checkout-pricing.server.ts,
 * `FLOW_NOT_ALLOWED` otherwise), and the store copies have no product rules, so the website never shows them. So
 * the checkout names the website flow and its own choices instead. The copy was duplicated from it, so each group and
 * choice has a twin with the same code and label (live codes are null, so the label counts; two choices with one
 * label, like the two "Blue Light", pair up in order). Foundry prices the website's choices (it ignores "coming soon").
 *
 * A choice only the copy has (the copy's own steps) has nothing to map to: with no price it is left out; with a
 * price it can't be sold this way, and the caller refuses the checkout naming it, rather than charge less than the
 * quote. Pure, tested.
 */
import type { CheckoutConfigData, ConfiguratorSnapshot, SnapshotChoice } from './configurator.types';

type Named = { code?: string | null; label?: { en?: string } | null };
const twinKey = (x: Named) => `${x.code ?? ''}|${(x.label?.en ?? '').trim().toLowerCase()}`;
/** `x`'s twin in `to`: the same key, the same place among those with that key. */
function twin<T extends Named>(x: T, from: readonly T[], to: readonly T[]): T | undefined {
  const k = twinKey(x);
  return to.filter((y) => twinKey(y) === k)[from.filter((y) => twinKey(y) === k).indexOf(x)];
}
const sellable = (c: SnapshotChoice) => c.choiceType !== 'content' && c.choiceType !== 'link';

export type WebsiteConfig =
  | { ok: true; configData: CheckoutConfigData }
  | { ok: false; missing: string[] };

const choicePrice = (snap: ConfiguratorSnapshot, c: SnapshotChoice) => {
  const rule = (snap.priceRules ?? []).find((r) => r.ownerId === c.id);
  return rule?.amount ?? c.priceDelta ?? 0;
};

export function toWebsiteConfigData(
  cfg: CheckoutConfigData,
  websiteFlowId: string,
  store: ConfiguratorSnapshot,
  website: ConfiguratorSnapshot,
): WebsiteConfig {
  const storeGroups = store.steps.flatMap((s) => s.groups);
  const webGroups = website.steps.flatMap((s) => s.groups);
  const choiceIdMap = new Map<string, string>();
  const selections: Record<string, string[]> = {};
  const missing: string[] = [];

  for (const [groupId, ids] of Object.entries(cfg.selections)) {
    const group = storeGroups.find((g) => g.id === groupId);
    if (!group) continue; // not in the copy any more: Foundry would skip it too
    const webGroup = twin(group, storeGroups, webGroups);
    const from = group.choices.filter(sellable);
    const to = webGroup?.choices.filter(sellable) ?? [];
    for (const id of ids) {
      const choice = from.find((c) => c.id === id);
      if (!choice) continue; // words or a link: nothing to sell
      const target = webGroup ? twin(choice, from, to) : undefined;
      if (!webGroup || !target) {
        if (choicePrice(store, choice) > 0) missing.push(choice.label?.en ?? choice.code);
        continue;
      }
      choiceIdMap.set(choice.id, target.id);
      (selections[webGroup.id] ??= []).push(target.id);
    }
  }
  if (missing.length) return { ok: false, missing };

  const colours: Record<string, string> = {};
  for (const [choiceId, colourId] of Object.entries(cfg.colourSelections ?? {})) {
    const to = choiceIdMap.get(choiceId);
    if (to) colours[to] = colourId;
  }
  const { colourSelections: _drop, ...rest } = cfg;
  return {
    ok: true,
    configData: { ...rest, flowId: websiteFlowId, selections, ...(Object.keys(colours).length ? { colourSelections: colours } : {}) },
  };
}
