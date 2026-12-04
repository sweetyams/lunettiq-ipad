import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import type { CreateReceiptPayload, Receipt, ScheduleReason, SendReceiptPayload } from './receipts.types';

export function useReceipts(customerId: string) {
  return useQuery({
    queryKey: ['receipts', { customerId }],
    queryFn: () => api.get<Receipt[]>('/api/admin/receipts', { params: { customerId } }),
    staleTime: 5 * 60 * 1000, // 5 minutes
    enabled: !!customerId,
  });
}

/** Receipts of one sales order (Foundry allows one per order). */
export function useOrderReceipts(orderId: string | null | undefined) {
  return useQuery({
    queryKey: ['receipts', { orderId }],
    queryFn: async () => {
      const r = await api.get<Receipt[] | { receipts: Receipt[] }>('/api/admin/receipts', { params: { orderId: orderId! } });
      return Array.isArray(r) ? r : r?.receipts ?? [];
    },
    enabled: !!orderId,
  });
}

export function useReceipt(id: string) {
  return useQuery({
    queryKey: ['receipts', id],
    queryFn: () => api.get<Receipt>(`/api/admin/receipts/${id}`),
    enabled: !!id,
  });
}

/** The receipt with a fresh signed PDF link (they last an hour), for printing. */
export async function fetchSignedReceiptPdf(id: string): Promise<string | null> {
  const r = await api.get<Receipt>(`/api/admin/receipts/${id}`);
  return r?.signedPdfUrl ?? null;
}

export function useCreateOrderReceipt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ orderId, payload }: { orderId: string; payload: CreateReceiptPayload }) =>
      api.post<Receipt>(`/api/admin/orders/${orderId}/receipt`, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['receipts'] });
    },
  });
}

export function useSendReceipt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload?: SendReceiptPayload }) =>
      api.post<void>(`/api/admin/receipts/${id}/send`, payload ?? {}),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['receipts'] });
    },
  });
}

export function useScheduleReceipt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, date, reason, note }: { id: string; date: string; reason: ScheduleReason; note?: string }) =>
      api.post<{ success: boolean; scheduledDate: string }>(`/api/admin/receipts/${id}/schedule`, { date, reason, ...(note ? { note } : {}) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['receipts'] });
    },
  });
}

export function useCancelReceiptSchedule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      api.post<void>(`/api/admin/receipts/${id}/cancel-schedule`, { reason }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['receipts'] });
    },
  });
}

export function useRegenerateReceipt() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api.post<Receipt>(`/api/admin/receipts/${id}/regenerate`, { reason: 'Regenerated from the iPad' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['receipts'] });
    },
  });
}
