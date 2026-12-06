/**
 * Power-up P12–P14 actions.
 * - P12: merge two client records (managers; `org:dedup:merge`). Can't be undone.
 * - P13: an optician verifies an Rx or flags a discrepancy (`org:rx:verify`). Foundry may email the client.
 * - P14: remove a relationship link (`org:client_links:write`).
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { DuplicateCheckParams, DuplicateClient } from './duplicateCheck';
import { api } from './client';

export interface MergeResult { winnerId: string; loserId: string }

export function useMergeClients() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ clientId, otherId, winnerId }: { clientId: string; otherId: string; winnerId: string }) => {
      await api.post(`/api/clients/${clientId}/merge`, { otherId, winnerId });
      return { winnerId, loserId: winnerId === clientId ? otherId : clientId } as MergeResult;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['clients'] }),
  });
}

export function useVerifyPrescription() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, verified, discrepancyNotes }: { id: string; verified: boolean; discrepancyNotes?: string }) =>
      api.post(`/api/admin/prescriptions/${id}/verify`, { verified, ...(discrepancyNotes ? { discrepancyNotes } : {}) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['prescriptions'] }),
  });
}

export function useRemoveClientLink() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ linkId }: { linkId: string; clientId: string; otherId: string }) => api.delete(`/api/client-links/${linkId}`),
    onSuccess: (_, p) => {
      qc.invalidateQueries({ queryKey: ['clients', p.clientId, 'links'] });
      qc.invalidateQueries({ queryKey: ['clients', p.otherId, 'links'] });
    },
  });
}

/**
 * Other records that look like this client (P12): Foundry's contact check with the client's own name, email and phone,
 * minus the client itself. The full queue (`GET /api/clients/duplicates`) is capped at 100 pairs with no client filter.
 */
export function useClientDuplicates(client: { id: string; firstName?: string | null; lastName?: string | null; email?: string | null; phone?: string | null } | undefined, enabled = true) {
  const params: DuplicateCheckParams = {
    firstName: client?.firstName ?? undefined, lastName: client?.lastName ?? undefined,
    email: client?.email ?? undefined, phone: client?.phone ?? undefined,
  };
  return useQuery({
    queryKey: ['clients', client?.id, 'duplicates', params],
    enabled: enabled && !!client?.id && !!(params.email || params.phone || params.lastName),
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<DuplicateClient[]> => {
      const query: Record<string, string> = {};
      for (const [k, v] of Object.entries(params)) if (v) query[k] = v;
      const server = await api.get<{ duplicates?: DuplicateClient[] }>('/api/clients/duplicates', { params: query });
      return (server?.duplicates ?? []).filter((d) => d.id !== client!.id);
    },
  });
}
