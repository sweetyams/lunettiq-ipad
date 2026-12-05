/**
 * Deleting a client (a privacy request, or a profile made by mistake).
 *
 * The iPad does not delete anything itself. It files Foundry's deletion request
 * (`POST /api/admin/consent/deletion`, managers only), and Foundry's job then removes the
 * person's name, contact details, try-ons and photos everywhere, cancels their bookings, and
 * keeps orders and prescriptions it must keep by law without their identity. It cannot be undone.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, APIError } from './client';

/** The word staff type to confirm. Same in both languages: it is what the button says. */
export const DELETE_WORD = 'DELETE';

export const canDeleteClients = (role: string | null | undefined): boolean =>
  role === 'owner' || role === 'admin' || role === 'manager';

export const confirmsDelete = (typed: string): boolean => typed.trim().toUpperCase() === DELETE_WORD;

/** What to tell staff when the request is refused: [title, detail]. */
export function deleteClientProblem(error: unknown): [string, string] {
  const status = error instanceof APIError ? error.status : undefined;
  const code = error instanceof APIError ? error.code : undefined;
  if (status === 409 || code === 'CONFLICT') return ['Already being deleted', 'A deletion is under way for this client. It can take a few minutes.'];
  if (status === 403 || code === 'FORBIDDEN') return ['A manager has to do this', 'Your sign-in can’t delete clients. Ask a manager to unlock the iPad and do it.'];
  if (status === 404 && code !== 'NOT_FOUND') return ['Can’t delete from this iPad yet', 'This store’s Foundry doesn’t take deletion requests. Delete the client in Foundry instead.'];
  if (status === 404) return ['Client not found', 'They may already have been deleted.'];
  return ['Couldn’t delete the client', 'Nothing was removed. Check the connection and try again.'];
}

export function useDeleteClient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (customerId: string) => api.post<{ id: string; status: string }>('/api/admin/consent/deletion', { customerId }),
    onSuccess: (_request, customerId) => {
      qc.removeQueries({ queryKey: ['clients', customerId] });
      qc.invalidateQueries({ queryKey: ['clients'] });
    },
  });
}
