/**
 * D4b · Client insurance over Foundry's insurance profiles, mapped to the iPad model
 * (renewal month, cycle, coverage). See src/features/client-profile/insurance.ts.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import { fromFoundryInsurance, toFoundryInsurance, type ClientInsurance } from '@/src/features/client-profile/insurance';

export function useClientInsurance(customerId: string | null | undefined) {
  return useQuery({
    queryKey: ['multi-pair', 'insurance', customerId, 'mapped'],
    queryFn: async () => fromFoundryInsurance(await api.get<unknown>('/api/admin/multi-pair/insurance', { params: { customerId: customerId! } })),
    enabled: !!customerId,
    staleTime: 10 * 60 * 1000,
  });
}

export function useSaveClientInsurance() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ customerId, insurance }: { customerId: string; insurance: ClientInsurance }) => {
      const body = toFoundryInsurance(insurance, customerId);
      if (insurance.id) {
        const { customerId: _c, ...patch } = body;
        return api.patch<unknown>(`/api/admin/multi-pair/insurance/${insurance.id}`, patch);
      }
      return api.post<unknown>('/api/admin/multi-pair/insurance', body);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['multi-pair'] });
      qc.invalidateQueries({ queryKey: ['insurance'] });
    },
  });
}
