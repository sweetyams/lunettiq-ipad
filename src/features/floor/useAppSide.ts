/**
 * The app has two sides (docs/v2/11-experience-model.md):
 *  - floor: with a client. A few moments, one at a time, on a field of light.
 *  - manage: the day's desk work (schedule, orders, follow-ups, approvals, settings).
 * The tab bar shows one side's tabs and a control to flip to the other.
 */
import { create } from 'zustand';

export type AppSide = 'floor' | 'manage';

/** Tabs of each side, in order. Clients is on both: Find on the floor, the list in Manage. */
export const SIDE_TABS: Record<AppSide, string[]> = {
  floor: ['home', 'clients', 'products'],
  manage: ['manage', 'appointments', 'clients', 'orders', 'follow-ups', 'review', 'profile'],
};

/** The side a route belongs to, or null when it is on both. Pure, tested. */
export function sideOfRoute(name: string): AppSide | null {
  const onFloor = SIDE_TABS.floor.includes(name);
  const onManage = SIDE_TABS.manage.includes(name);
  if (onFloor === onManage) return null;
  return onFloor ? 'floor' : 'manage';
}

interface AppSideState {
  side: AppSide;
  setSide: (side: AppSide) => void;
}

export const useAppSide = create<AppSideState>((set) => ({
  side: 'floor',
  setSide: (side) => set((s) => (s.side === side ? s : { side })),
}));
