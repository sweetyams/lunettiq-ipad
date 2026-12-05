/**
 * What must be finished on this iPad before it can change store. An open visit and visits
 * still being saved belong to the store they were made in: carried across, they would point at
 * clients the other store does not have ("Not found"), or be saved to the wrong store.
 */
export class StoreSwitchBlocked extends Error {
  constructor(public title: string, message: string) {
    super(message);
    this.name = 'StoreSwitchBlocked';
  }
}

export function switchBlocker(state: { visitOpen: boolean; clientName?: string | null; pendingCloses: number }): StoreSwitchBlocked | null {
  if (state.visitOpen) {
    return new StoreSwitchBlocked('End the open visit first', `${state.clientName ?? 'A client'}’s visit is open on this iPad. End it, then change store.`);
  }
  if (state.pendingCloses > 0) {
    const n = state.pendingCloses;
    return new StoreSwitchBlocked('Still saving', `${n} finished ${n === 1 ? 'visit is' : 'visits are'} still being saved to this store. Wait for the Wi-Fi, then change store.`);
  }
  return null;
}
