/**
 * Follow-up tasks (power-up P8): `/api/admin/tasks` (viewers read, editors write). A task is completed
 * or snoozed (`POST /api/admin/tasks/{id}`, `?action=snooze`), never edited or deleted.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import type { StaffTask } from '@/src/features/client-profile/clientTasks';

const KEY = ['staff-tasks'] as const;

/** Open tasks for the whole team (at most 200, soonest due first). */
export function useOpenTasks() {
  return useQuery({
    queryKey: [...KEY, 'open'],
    queryFn: () => api.get<StaffTask[]>('/api/admin/tasks', { params: { limit: '200' } }),
    staleTime: 60 * 1000,
  });
}

export interface NewTask {
  assignedTo: string;
  title: string;
  body?: string;
  entityType: 'client';
  entityId: string;
  dueAt: string;
}

export function useCreateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (t: NewTask) => api.post<StaffTask>('/api/admin/tasks', { ...t, source: 'manual' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useCompleteTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.post<StaffTask>(`/api/admin/tasks/${id}`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}

export function useSnoozeTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, until }: { id: string; until: string }) => api.post<StaffTask>(`/api/admin/tasks/${id}?action=snooze`, { until }),
    onSuccess: () => qc.invalidateQueries({ queryKey: KEY }),
  });
}
