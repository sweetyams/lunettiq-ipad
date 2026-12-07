import { useQuery } from '@tanstack/react-query';
import { api } from './client';
import type {
  ConfiguratorResolveResult,
  ResolvedChannel,
  ConfiguratorSnapshot,
  LensColour,
  CartResult,
  CartLineAttribute,
  AddonLine,
  PricingLine,
  ConfiguratorSelections,
  ColourSelections,
} from './configurator.types';
import { resolveLensColourLabel } from './configurator.types';
import { STORE_FLOW_FOR } from './storeFlows';
export { STORE_FLOW_FOR, storeFlowFor } from './storeFlows';

/** Foundry sends `hexCode`; the swatches read `hexStart`. */
export function normaliseLensColour(c: LensColour): LensColour {
  return { ...c, hexStart: c.hexStart ?? c.hexCode ?? '#cccccc' };
}
import type { SnapshotGroup, SnapshotChoice, SnapshotPriceRule } from './configurator.types';

// --- Query hooks ---

/**
 * Resolve which configurator flows apply to a product.
 * Returns empty channels if this product has no configurator.
 *
 * Note: The Foundry resolve endpoint returns ResolvedChannel[] directly
 * (wrapped in standard { data, error, meta } envelope which api.get unwraps).
 * We normalise into { channels: [] } for consistent consumer access.
 */
/** The resolve request on its own, so other code can ask which flow a product uses (queryClient.fetchQuery). */
export function configuratorResolveQuery(productId: string) {
  return {
    queryKey: ['configurator', 'resolve', productId] as const,
    queryFn: async (): Promise<ConfiguratorResolveResult> => {
      const channels = await api.get<ResolvedChannel[]>(
        '/api/storefront/configurator/resolve',
        { params: { productId } },
      );
      // API returns raw array; wrap into the shape consumers expect
      return { channels: Array.isArray(channels) ? channels : [] };
    },
    staleTime: 5 * 60 * 1000, // 5 min — flows don't change often
  };
}

export function useConfiguratorResolve(productId: string | null) {
  return useQuery({
    ...configuratorResolveQuery(productId ?? ''),
    enabled: !!productId,
  });
}

/**
 * Load the published flow snapshot for a specific flow ID.
 * This contains the full step/group/choice tree.
 */
export function useConfiguratorSnapshot(flowId: string | null) {
  return useQuery({
    queryKey: ['configurator', 'snapshot', flowId],
    queryFn: () =>
      api.get<ConfiguratorSnapshot>('/api/storefront/configurator/snapshot', {
        params: { flowId: flowId! },
      }),
    enabled: !!flowId,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * The snapshot staff configure in: the store's copy of the website flow when there is one,
 * else (no copy, or it is missing or unpublished) the website flow itself. `flowId` is the
 * flow the snapshot came from, which is what the order's configData must name.
 */
export function useStoreFlowSnapshot(websiteFlowId: string | null) {
  const storeId = websiteFlowId ? STORE_FLOW_FOR[websiteFlowId] ?? null : null;
  const store = useQuery({
    queryKey: ['configurator', 'snapshot', storeId],
    queryFn: () =>
      api.get<ConfiguratorSnapshot>('/api/storefront/configurator/snapshot', {
        params: { flowId: storeId! },
      }),
    enabled: !!storeId,
    staleTime: 5 * 60 * 1000,
    retry: 1, // a missing copy falls back to the website flow without a long wait
  });
  const storeUsable = (store.data?.steps?.length ?? 0) > 0;
  const fallBack = !storeId || store.isError || (store.isSuccess && !storeUsable);
  const web = useConfiguratorSnapshot(fallBack ? websiteFlowId : null);
  return fallBack
    ? { snapshot: web.data, flowId: websiteFlowId, isLoading: web.isLoading, error: web.error, refetch: web.refetch }
    : { snapshot: store.data, flowId: storeId, isLoading: store.isLoading, error: store.error, refetch: store.refetch };
}

/**
 * Lens colours reference data — all available colours.
 */
export function useLensColours() {
  return useQuery({
    queryKey: ['configurator', 'lens-colours'],
    queryFn: async () => (await api.get<LensColour[]>('/api/storefront/configurator/lens-colours') ?? []).map(normaliseLensColour),
    staleTime: 30 * 60 * 1000, // 30 min — reference data
  });
}

// --- Serializer (client-side, mirrors Foundry's serialize-flow.ts) ---

/**
 * Converts configurator selections to cart attributes + addon lines.
 * Mirrors the logic in Foundry's serialize-flow.ts so we don't round-trip
 * to the server just to compute the cart result.
 */
export function serializeSelections(
  selections: ConfiguratorSelections,
  groups: SnapshotGroup[],
  choices: SnapshotChoice[],
  priceRules: SnapshotPriceRule[],
  lensColours: LensColour[],
  colourSelections: ColourSelections,
): CartResult {
  const attributes: CartLineAttribute[] = [];
  const addonLines: AddonLine[] = [];
  const pricingLines: PricingLine[] = [];

  const choiceMap = new Map(choices.map((c) => [c.id, c]));
  const priceMap = new Map(priceRules.map((r) => [r.ownerId, r]));
  const colourMap = new Map(lensColours.map((c) => [c.id, c]));

  for (const group of groups) {
    const selectedIds = selections[group.id];
    if (!selectedIds?.length) continue;

    const standardCodes: string[] = [];

    for (const choiceId of selectedIds) {
      const choice = choiceMap.get(choiceId);
      if (!choice) continue;

      // Words and links (with no price): no cart output
      if (choice.choiceType === 'content') continue;
      if ((choice.choiceType === 'link' || choice.choiceType === 'input') && !(choice.priceDelta > 0)) continue;

      // Product choices: addon line
      if (choice.choiceType === 'product') {
        if (!choice.shopifyProductId) continue;
        const gid = choice.shopifyProductId.startsWith('gid://')
          ? choice.shopifyProductId
          : `gid://shopify/ProductVariant/${choice.shopifyProductId}`;
        addonLines.push({
          variantId: gid,
          quantity: 1,
          attributes: [
            { key: '_addon', value: 'true' },
            { key: '_addonLabel', value: choice.label?.en ?? choice.code },
          ],
        });
        const rule = priceMap.get(choiceId);
        const amount = rule?.amount ?? choice.priceDelta ?? 0;
        if (amount > 0) {
          pricingLines.push({
            code: choice.code,
            label: rule?.label || choice.label?.en || choice.code,
            amount,
          });
        }
        continue;
      }

      // Colour choices
      if (choice.choiceType === 'colour') {
        const colourSelKey = `${group.id}:${choiceId}:colour`;
        const colourId = colourSelections[colourSelKey];
        const colour = colourId ? colourMap.get(colourId) : null;
        attributes.push({ key: `_${group.code}`, value: choice.code });
        if (colour) {
          const colourLabel = resolveLensColourLabel(colour.label);
          attributes.push({ key: `_${group.code}_colour`, value: colour.code });
          attributes.push({ key: `_${group.code}_colour_label`, value: colourLabel });
          if (colour.price > 0) {
            pricingLines.push({
              code: colour.code,
              label: `${choice.label?.en ?? choice.code}: ${colourLabel}`,
              amount: colour.price,
            });
          }
        }
        continue;
      }

      // Standard choices
      standardCodes.push(choice.code);
      const rule = priceMap.get(choiceId);
      const amount = rule?.amount ?? choice.priceDelta ?? 0;
      if (amount > 0) {
        pricingLines.push({
          code: choice.code,
          label: rule?.label || choice.label?.en || choice.code,
          amount,
        });
      }
    }

    if (standardCodes.length) {
      attributes.push({ key: `_${group.code}`, value: standardCodes.join(',') });
    }
  }

  return { attributes, addonLines, pricingLines };
}

/**
 * Check if all required groups in the current step have a selection.
 */
export function isStepComplete(
  groups: SnapshotGroup[],
  selections: ConfiguratorSelections,
): boolean {
  return groups
    .filter((g) => g.isRequired)
    .every((g) => (selections[g.id]?.length ?? 0) > 0);
}

/**
 * Compute total price delta from selections.
 */
export function computePriceDelta(
  selections: ConfiguratorSelections,
  choices: SnapshotChoice[],
  priceRules: SnapshotPriceRule[],
  lensColours: LensColour[],
  colourSelections: ColourSelections,
): number {
  const choiceMap = new Map(choices.map((c) => [c.id, c]));
  const priceMap = new Map(priceRules.map((r) => [r.ownerId, r]));
  const colourMap = new Map(lensColours.map((c) => [c.id, c]));

  let delta = 0;

  for (const selectedIds of Object.values(selections)) {
    for (const choiceId of selectedIds) {
      const choice = choiceMap.get(choiceId);
      if (!choice) continue;

      if (choice.choiceType === 'colour') {
        const colourSelKey = Object.entries(colourSelections).find(
          ([k]) => k.includes(choiceId),
        );
        if (colourSelKey) {
          const colour = colourMap.get(colourSelKey[1]);
          if (colour) delta += colour.price;
        }
      }
      if (choice.choiceType !== 'content') {
        // A price rule wins; otherwise the choice's own price (live flows set priceDelta, no rules).
        const rule = priceMap.get(choiceId);
        delta += Math.max(0, rule?.amount ?? choice.priceDelta ?? 0);
      }
    }
  }

  return delta;
}
