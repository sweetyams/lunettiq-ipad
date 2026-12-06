import { create } from 'zustand';
import type { VisitStep } from '@/src/features/visit/steps';

/** Opens the one app-wide New client sheet (rendered in the app layout) from any screen. */
interface QuickClientState {
  open: boolean;
  startVisit: boolean;
  anonymous: boolean;
  /** The step the visit opens on, when one starts. */
  step?: VisitStep;
  show: (opts?: { startVisit?: boolean; anonymous?: boolean; step?: VisitStep }) => void;
  hide: () => void;
}

export const useQuickClient = create<QuickClientState>((set) => ({
  open: false,
  startVisit: false,
  anonymous: false,
  show: (opts) => set({ open: true, startVisit: !!opts?.startVisit, anonymous: !!opts?.anonymous, step: opts?.step }),
  hide: () => set({ open: false }),
}));
