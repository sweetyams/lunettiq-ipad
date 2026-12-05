/**
 * The tray before there is a client (doc 11, "Frames first, person later"). Browsing
 * Frames with no visit open still collects frames and whatever staff learn about the
 * person. Nothing reaches Foundry until the tray is saved as a new client or linked to
 * an existing one; then it becomes that client's visit.
 */
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { MMKV } from 'react-native-mmkv';
import { useSessionStore, type FrameTried } from '@/src/features/session/useSessionStore';

export interface GuestDetails {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  notes: string;
}

const EMPTY: GuestDetails = { firstName: '', lastName: '', phone: '', email: '', notes: '' };

interface GuestTrayState {
  frames: FrameTried[];
  details: GuestDetails;
  /** Adds a frame once; false when it is already there. */
  add: (frame: FrameTried) => boolean;
  remove: (id: string) => void;
  setVerdict: (id: string, verdict: FrameTried['verdict']) => void;
  setDetails: (patch: Partial<GuestDetails>) => void;
  clear: () => void;
}

/** What to look existing clients up by: the most telling thing typed so far. Pure, tested. */
export function guestQuery(d: GuestDetails): string {
  const email = d.email.trim();
  if (email.includes('@') && email.length > 4) return email;
  const digits = d.phone.replace(/\D/g, '');
  if (digits.length >= 7) return d.phone.trim();
  const name = `${d.firstName.trim()} ${d.lastName.trim()}`.trim();
  return name.length >= 2 ? name : '';
}

/** Anything worth keeping in the tray: a frame or something written about the person. Pure, tested. */
export function guestHasContent(frames: FrameTried[], d: GuestDetails): boolean {
  return frames.length > 0 || Object.values(d).some((v) => v.trim().length > 0);
}

const storage = new MMKV({ id: 'guest-tray' });
const mmkv = {
  getItem: (k: string) => storage.getString(k) ?? null,
  setItem: (k: string, v: string) => storage.set(k, v),
  removeItem: (k: string) => storage.delete(k),
};

export const useGuestTrayStore = create<GuestTrayState>()(
  persist(
    (set, get) => ({
      frames: [],
      details: EMPTY,
      add: (frame) => {
        if (get().frames.some((f) => f.productId === frame.productId)) return false;
        set((s) => ({ frames: [...s.frames, frame] }));
        return true;
      },
      remove: (id) => set((s) => ({ frames: s.frames.filter((f) => f.id !== id) })),
      setVerdict: (id, verdict) => set((s) => ({ frames: s.frames.map((f) => (f.id === id ? { ...f, verdict } : f)) })),
      setDetails: (patch) => set((s) => ({ details: { ...s.details, ...patch } })),
      clear: () => set({ frames: [], details: EMPTY }),
    }),
    { name: 'guest-tray', storage: createJSONStorage(() => mmkv) },
  ),
);

/**
 * The tray becomes this client's visit: frames (unsent, so the visit sends them to
 * Foundry), verdicts and notes move over, and the guest tray empties. False when another
 * visit is open (nothing moves).
 */
export function handGuestTrayTo(clientId: string, clientName: string): boolean {
  const session = useSessionStore.getState();
  if (session.mode !== 'idle') return false;
  const { frames, details, clear } = useGuestTrayStore.getState();
  session.startSession(clientId, clientName);
  const s = useSessionStore.getState();
  for (const f of frames) s.addFrameTried({ ...f, syncedAt: undefined });
  if (details.notes.trim()) s.setSessionNotes(details.notes.trim());
  if (frames.length) s.setStep('frames');
  clear();
  return true;
}
