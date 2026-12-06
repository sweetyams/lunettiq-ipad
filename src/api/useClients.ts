/**
 * Client API hooks — TanStack Query hooks for all Foundry /api/clients/* endpoints.
 *
 * Covers: search, profile, update, enrichment, preferences, interactions,
 * orders, prescriptions, wishlist, segments, product-interactions,
 * tryon-sessions, suggestions, and links.
 */
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, APIError } from './client';
import { lookupClientNames } from './clientNames';
import { toClientLink, type FoundryClientLinkRow } from './clientLinksMapping';
import type { TimelineEvent } from '@/src/features/client-profile/timelineRows';
import type {
  Client,
  ClientProfile,
  ClientEnrichment,
  ClientListResponse,
  ClientSearchParams,
  ClientUpdateParams,
  EnrichmentUpdateParams,
  ClientPreferences,
  StatedPreferences,
  Interaction,
  CreateInteractionParams,
  UpdateInteractionParams,
  ClientOrder,
  Prescription,
  WishlistItem,
  WishlistGroup,
  ClientSegment,
  ProductInteraction,
  TryonSession,
  ClientSuggestion,
  ClientLink,
  RelationshipType,
  FieldConfig,
} from './clients.types';

// ─── Client List & Search ────────────────────────────────────

export function useClients(params?: ClientSearchParams) {
  const searchParams: Record<string, string> = {};
  if (params?.q) searchParams.q = params.q;
  if (params?.tag) searchParams.tag = params.tag;
  if (params?.sort) searchParams.sort = params.sort;
  if (params?.limit) searchParams.limit = String(params.limit);
  if (params?.offset) searchParams.offset = String(params.offset);

  return useQuery({
    queryKey: ['clients', params],
    queryFn: () => api.get<ClientListResponse>('/api/clients', { params: searchParams }),
    staleTime: 5 * 60 * 1000,
  });
}

export function useRecentClients() {
  return useQuery({
    queryKey: ['clients', 'recent'],
    queryFn: () =>
      api.get<ClientListResponse>('/api/clients', {
        params: { sort: '-updatedAt', limit: '5' }, // '-' = newest first (Foundry sorts ascending otherwise)
      }),
    staleTime: 5 * 60 * 1000,
  });
}

// ─── Client Profile ──────────────────────────────────────────

export function useClient(id: string) {
  return useQuery({
    queryKey: ['clients', id],
    queryFn: () => api.get<ClientProfile>(`/api/clients/${id}`),
    enabled: !!id,
    staleTime: 60 * 1000,
  });
}

export function useUpdateClient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: ClientUpdateParams }) =>
      // Foundry exposes PUT (partial: only the fields sent change); PATCH was a 405.
      api.put<ClientProfile>(`/api/clients/${id}`, data),
    onSuccess: (_, { id }) => {
      qc.invalidateQueries({ queryKey: ['clients', id] });
      qc.invalidateQueries({ queryKey: ['clients'] });
    },
  });
}

// ─── Enrichment ──────────────────────────────────────────────

/**
 * Derives enrichment from the main client profile query.
 * The server does not expose a GET /api/clients/{id}/enrichment endpoint
 * (only PUT for updates). Enrichment data is embedded in the client profile.
 */
export function useClientEnrichment(clientId: string) {
  const clientQuery = useClient(clientId);
  return {
    ...clientQuery,
    data: clientQuery.data?.enrichment ?? null,
  };
}

export function useUpdateEnrichment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ clientId, data }: { clientId: string; data: EnrichmentUpdateParams }) =>
      api.put<ClientEnrichment>(`/api/clients/${clientId}/enrichment`, data),
    onSuccess: (_, { clientId }) => {
      qc.invalidateQueries({ queryKey: ['clients', clientId] });
    },
  });
}

// ─── Preferences ─────────────────────────────────────────────

export function useClientPreferences(clientId: string) {
  return useQuery({
    queryKey: ['clients', clientId, 'preferences'],
    queryFn: () => api.get<ClientPreferences>(`/api/clients/${clientId}/preferences`),
    enabled: !!clientId,
    staleTime: 2 * 60 * 1000,
  });
}

export function useUpdatePreferences() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ clientId, data }: { clientId: string; data: StatedPreferences }) =>
      api.put<ClientPreferences>(`/api/clients/${clientId}/preferences`, data),
    onSuccess: (_, { clientId }) => {
      qc.invalidateQueries({ queryKey: ['clients', clientId, 'preferences'] });
    },
  });
}

// ─── Interactions / Timeline ─────────────────────────────────

export function useClientInteractions(clientId: string, limit = 50) {
  return useQuery({
    queryKey: ['clients', clientId, 'interactions', { limit }],
    queryFn: () =>
      api.get<Interaction[]>(`/api/clients/${clientId}/interactions`, {
        params: { limit: String(limit) },
      }),
    enabled: !!clientId,
    staleTime: 60 * 1000,
  });
}

export function useCreateInteraction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ clientId, data }: { clientId: string; data: CreateInteractionParams }) =>
      api.post<Interaction>(`/api/clients/${clientId}/interactions`, {
        ...data,
        surface: 'tablet',
      }),
    onSuccess: (_, { clientId }) => {
      qc.invalidateQueries({ queryKey: ['clients', clientId, 'interactions'] });
    },
  });
}

export function useUpdateInteraction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      clientId,
      interactionId,
      data,
    }: {
      clientId: string;
      interactionId: string;
      data: UpdateInteractionParams;
    }) => api.patch<Interaction>(`/api/clients/${clientId}/interactions/${interactionId}`, data),
    onSuccess: (_, { clientId }) => {
      qc.invalidateQueries({ queryKey: ['clients', clientId, 'interactions'] });
    },
  });
}

// ─── Orders ──────────────────────────────────────────────────

export function useClientOrders(clientId: string) {
  return useQuery({
    queryKey: ['clients', clientId, 'orders'],
    queryFn: () => api.get<ClientOrder[]>(`/api/clients/${clientId}/orders`),
    enabled: !!clientId,
    staleTime: 5 * 60 * 1000,
  });
}

/** Foundry's merged story of the client: appointments, Rx orders, orders, frames, merges (power-up P9). */
export function useClientTimeline(clientId: string) {
  return useQuery({
    queryKey: ['clients', clientId, 'timeline'],
    queryFn: () => api.get<TimelineEvent[]>(`/api/clients/${clientId}/timeline`),
    enabled: !!clientId,
    staleTime: 2 * 60 * 1000,
  });
}

// ─── Prescriptions ───────────────────────────────────────────

export function useClientPrescriptions(clientId: string) {
  return useQuery({
    queryKey: ['clients', clientId, 'prescriptions'],
    queryFn: () => api.get<Prescription[]>(`/api/clients/${clientId}/prescriptions`),
    enabled: !!clientId,
    staleTime: 5 * 60 * 1000,
  });
}

// ─── Wishlist ────────────────────────────────────────────────

export function useClientWishlist(clientId: string) {
  return useQuery({
    queryKey: ['clients', clientId, 'wishlist'],
    queryFn: () => api.get<WishlistItem[]>(`/api/clients/${clientId}/wishlist`),
    enabled: !!clientId,
    staleTime: 60 * 1000,
  });
}

/** Save a frame (variant) to the client's default wishlist. */
export function useAddToWishlist() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ clientId, variantId, notes }: { clientId: string; variantId: string; notes?: string }) =>
      api.post(`/api/clients/${clientId}/wishlist`, { variantId, notes }),
    onSuccess: (_, { clientId }) => qc.invalidateQueries({ queryKey: ['clients', clientId, 'wishlist'] }),
  });
}

export function useClientWishlistGroups(clientId: string) {
  return useQuery({
    queryKey: ['clients', clientId, 'wishlist', 'groups'],
    queryFn: () => api.get<WishlistGroup[]>(`/api/clients/${clientId}/wishlist/groups`),
    enabled: !!clientId,
    staleTime: 60 * 1000,
  });
}

export function useCreateWishlistGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ clientId, name, itemIds }: { clientId: string; name: string; itemIds: string[] }) =>
      api.post<WishlistGroup>(`/api/clients/${clientId}/wishlist/groups`, { name, itemIds }),
    onSuccess: (_, { clientId }) => {
      qc.invalidateQueries({ queryKey: ['clients', clientId, 'wishlist'] });
    },
  });
}

export function useDeleteWishlistGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ clientId, groupId }: { clientId: string; groupId: string }) =>
      api.delete<void>(`/api/clients/${clientId}/wishlist/groups/${groupId}`),
    onSuccess: (_, { clientId }) => {
      qc.invalidateQueries({ queryKey: ['clients', clientId, 'wishlist'] });
    },
  });
}

// ─── Segments ────────────────────────────────────────────────

export function useClientSegments(clientId: string) {
  return useQuery({
    queryKey: ['clients', clientId, 'segments'],
    queryFn: () => api.get<ClientSegment[]>(`/api/clients/${clientId}/segments`),
    enabled: !!clientId,
    staleTime: 5 * 60 * 1000,
  });
}

// ─── Product Interactions ────────────────────────────────────

export function useClientProductInteractions(clientId: string) {
  return useQuery({
    queryKey: ['clients', clientId, 'product-interactions'],
    queryFn: () => api.get<ProductInteraction[]>(`/api/clients/${clientId}/product-interactions`),
    enabled: !!clientId,
    staleTime: 2 * 60 * 1000,
  });
}

// ─── Try-on Sessions ─────────────────────────────────────────

export function useClientTryonSessions(clientId: string) {
  return useQuery({
    queryKey: ['clients', clientId, 'tryon-sessions'],
    queryFn: () => api.get<TryonSession[]>(`/api/clients/${clientId}/tryon-sessions`),
    enabled: !!clientId,
    staleTime: 2 * 60 * 1000,
  });
}

// ─── Suggestions ─────────────────────────────────────────────

export function useClientSuggestions(clientId: string, limit = 12) {
  return useQuery({
    queryKey: ['clients', clientId, 'suggestions', { limit }],
    // Foundry answers 404 for a client with no Shopify record (made in Foundry or on the iPad):
    // that is "no suggestions", not an error to retry.
    queryFn: () =>
      api.get<ClientSuggestion[]>(`/api/clients/${clientId}/suggestions`, {
        params: { limit: String(limit) },
      }).catch((e: unknown) => {
        if (e instanceof APIError && e.status === 404) return [] as ClientSuggestion[];
        throw e;
      }),
    enabled: !!clientId,
    staleTime: 2 * 60 * 1000,
  });
}

// ─── Client Links (Relationships) ───────────────────────────

export function useClientLinks(clientId: string) {
  return useQuery({
    queryKey: ['clients', clientId, 'links', 'mapped'],
    queryFn: async (): Promise<ClientLink[]> => {
      // Foundry returns raw link rows (no joined client); resolve the other side's name.
      const rows = await api.get<FoundryClientLinkRow[]>(`/api/clients/${clientId}/links`);
      const list = Array.isArray(rows) ? rows : [];
      const names = await lookupClientNames(list.map((r) => (r.clientAId === clientId ? r.clientBId : r.clientAId)));
      return list.map((r) => toClientLink(r, clientId, names));
    },
    enabled: !!clientId,
    staleTime: 5 * 60 * 1000,
  });
}

export function useCreateClientLink() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: { clientId: string; linkedClientId: string; relationshipType: RelationshipType }) =>
      api.post(`/api/clients/${p.clientId}/links`, {
        clientAId: p.clientId,
        clientBId: p.linkedClientId,
        relationshipType: p.relationshipType,
      }),
    onSuccess: (_, p) => {
      qc.invalidateQueries({ queryKey: ['clients', p.clientId, 'links'] });
      qc.invalidateQueries({ queryKey: ['clients', p.linkedClientId, 'links'] });
    },
  });
}

// ─── Field Config ────────────────────────────────────────────

export function useClientFieldConfig() {
  return useQuery({
    queryKey: ['clients', 'field-config'],
    queryFn: () => api.get<FieldConfig[]>('/api/clients/field-config'),
    staleTime: 30 * 60 * 1000, // 30 min — rarely changes
  });
}
