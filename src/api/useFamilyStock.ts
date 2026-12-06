import { useQuery } from '@tanstack/react-query';
import { api } from './client';
import { useProductFamily } from './useProductFamily';
import { useEffectiveLocationId } from '@/src/features/tenant/useDeviceLocationStore';
import { frameStock, memberFor, sharedSkuPrefix, type FamilyMember, type FrameStock, type LevelName } from './familyStock';

/** Every colour of a family, each with its stock item. Needs `product_families:read` (viewer). */
export function useFamilyMembers(familyId: string | null | undefined) {
  return useQuery({
    queryKey: ['product-families', 'members', familyId],
    queryFn: () => api.get<FamilyMember[]>(`/api/product-families/${familyId}/members`),
    enabled: !!familyId,
    staleTime: 10 * 60 * 1000,
  });
}

/** Each store's count for the family's stock items: one search by their shared SKU start, else one request per item. */
async function levelsFor(members: FamilyMember[]): Promise<LevelName[]> {
  const items = members.filter((m) => m.itemId);
  const ids = new Set(items.map((m) => m.itemId!));
  if (!ids.size) return [];
  const prefix = sharedSkuPrefix(items.map((m) => m.inventorySku));
  if (prefix) {
    const rows = await api.get<LevelName[]>('/api/inventory', { params: { q: prefix, fields: 'names' } });
    return (rows ?? []).filter((r) => ids.has(r.itemId));
  }
  const lists = await Promise.all([...ids].map((itemId) => api.get<LevelName[]>('/api/inventory', { params: { itemId, fields: 'names' } })));
  return lists.flat();
}

/**
 * Stock in every store for a frame and its other colours, keyed by product handle.
 * `productId` is the storefront id the family is looked up by (shopifyId).
 */
export function useFamilyStock(productId: string | null | undefined) {
  const here = useEffectiveLocationId();
  const { data: family } = useProductFamily(productId ?? null);
  const { data: members } = useFamilyMembers(family?.familyId);
  const levels = useQuery({
    queryKey: ['inventory', 'family-levels', family?.familyId, members?.length ?? 0],
    queryFn: () => levelsFor(members ?? []),
    enabled: !!members?.length,
    staleTime: 60 * 1000,
  });
  /** The stock of the frame with this handle (or canonical id); undefined while loading or when it has no stock item. */
  const of = (product: { handle?: string | null; id?: string | null }): FrameStock | undefined => {
    if (!members || !levels.data) return undefined;
    const m = memberFor(members, product);
    return m?.itemId ? frameStock(m.itemId, levels.data, here) : undefined;
  };
  return { of, isLoading: levels.isLoading, error: levels.error, here };
}
