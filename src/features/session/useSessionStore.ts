import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { MMKV } from 'react-native-mmkv';
import type { VisitStep, VisitPurpose } from '@/src/features/visit/steps';

// --- Types ---

export type WorkContext = 'idle' | 'session' | 'fitting';

export interface FrameTried {
  id: string;
  productId: string;
  productName: string;
  /** Product photo, for the tray and the client's handed view. */
  imageUrl?: string;
  variantId?: string;
  verdict?: 'loved' | 'liked' | 'unsure' | 'rejected';
  notes?: string;
  photoIds: string[];
  triedAt: number;
  /** Picked for them from the lifestyle answers, not yet tried: Foundry hears of it once it has a reaction. */
  suggested?: boolean;
  /** When the `tried_on` interaction reached Foundry. Unset = still to send. */
  syncedAt?: number;
}

/** An Rx order created in this visit: one line of the visit cart (D1 checkout). */
export interface VisitOrder {
  rxOrderId: string;
  productId: string;
  productName: string;
  variantId?: string;
  /** Configurator cart attributes and add-on lines, sent to Foundry to price the checkout. */
  attributes: { key: string; value: string }[];
  addonLines: { variantId: string; quantity: number; attributes: { key: string; value: string }[] }[];
  /** Flow answers Foundry prices the line from (checkout `configData`). */
  configData?: import('@/src/api/configurator.types').CheckoutConfigData;
  /** iPad's quote total in cents; Foundry's price on the checkout is the one that counts. */
  quoteCents: number;
  createdAt: number;
}

/** The visit's payable checkout (Foundry sales order + Shopify invoice link). */
export interface VisitCheckout {
  orderId: string;
  orderNumber?: string;
  invoiceUrl: string;
  totalCents: number;
  /** rx orders the link pays for; a new link is needed when the cart changes. */
  rxOrderIds: string[];
  paidAt?: string;
  paidBy?: 'link' | 'square';
}

export interface StartSessionOptions {
  /** Links the visit to the appointment it came from. */
  appointmentId?: string;
  /** Open on this step instead of Welcome (Home's "Ask a few questions" opens on Lifestyle). */
  step?: VisitStep;
}

export interface SessionState {
  // Core state
  activeClientId: string | null;
  activeClientName: string | null;
  mode: WorkContext;
  /** Local `ses_` placeholder until SessionServerBridge swaps in Foundry's id. */
  sessionId: string | null;
  appointmentId: string | null;
  sessionStartedAt: number | null;
  framesTried: FrameTried[];
  sessionNotes: string;
  notesLastSavedAt: number | null;
  /** Visit spine position (V2 1.1); persisted so a visit resumes where it was. */
  step: VisitStep;
  /** Why they came in (Welcome step). */
  purposes: VisitPurpose[];
  /** Visit cart: Rx orders created in this visit. */
  visitOrders: VisitOrder[];
  checkout: VisitCheckout | null;
  /** Prescription captured in this visit (D2); goes on the checkout's frame lines. */
  visitPrescriptionId: string | null;
}

interface SessionActions {
  // Lifecycle
  startSession: (clientId: string, clientName: string, options?: StartSessionOptions) => void;
  setSessionId: (id: string) => void;
  /** Swap a local placeholder for the server id, only if that session is still the active one. */
  replaceLocalSessionId: (localId: string, serverId: string) => void;
  endSession: () => void;
  startFitting: () => void;
  endFitting: () => void;

  // During session
  addFrameTried: (frame: FrameTried) => void;
  removeFrameTried: (id: string) => void;
  /** Another colour or version of a tray frame in its place: the reaction, notes and photos stay. */
  swapFrameTried: (id: string, next: Pick<FrameTried, 'productId' | 'productName' | 'imageUrl' | 'variantId'>) => void;
  updateFrameVerdict: (id: string, verdict: FrameTried['verdict']) => void;
  markFrameSynced: (id: string) => void;
  setSessionNotes: (notes: string) => void;
  markNotesSaved: () => void;
  setStep: (step: VisitStep) => void;
  togglePurpose: (p: VisitPurpose) => void;
  addVisitOrder: (order: VisitOrder) => void;
  removeVisitOrder: (rxOrderId: string) => void;
  setCheckout: (checkout: VisitCheckout | null) => void;
  setVisitPrescriptionId: (id: string | null) => void;
  markCheckoutPaid: (paidAt: string, paidBy: 'link' | 'square') => void;

  // Legacy compat
  setClient: (id: string | null, options?: StartSessionOptions) => void;
  setMode: (mode: WorkContext) => void;
  reset: () => void;
}

// --- MMKV Storage ---

const storage = new MMKV({ id: 'session-store' });

const mmkvStorage = {
  getItem: (name: string) => {
    const value = storage.getString(name);
    return value ?? null;
  },
  setItem: (name: string, value: string) => {
    storage.set(name, value);
  },
  removeItem: (name: string) => {
    storage.delete(name);
  },
};

// --- ID generation ---

function generateSessionId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 8);
  return `ses_${timestamp}_${random}`;
}

// --- Store ---

const INITIAL_STATE: SessionState = {
  activeClientId: null,
  activeClientName: null,
  mode: 'idle',
  sessionId: null,
  appointmentId: null,
  sessionStartedAt: null,
  framesTried: [],
  sessionNotes: '',
  notesLastSavedAt: null,
  step: 'welcome',
  purposes: [],
  visitOrders: [],
  checkout: null,
  visitPrescriptionId: null,
};

export const useSessionStore = create<SessionState & SessionActions>()(
  persist(
    (set, get) => ({
      ...INITIAL_STATE,

      startSession: (clientId: string, clientName: string, options?: StartSessionOptions) => {
        const current = get();
        // Prevent starting a new session if one is already active
        if (current.mode !== 'idle') return;

        set({
          activeClientId: clientId,
          activeClientName: clientName,
          mode: 'session',
          sessionId: generateSessionId(), // local placeholder — replaced by server ID
          appointmentId: options?.appointmentId ?? null,
          sessionStartedAt: Date.now(),
          framesTried: [],
          sessionNotes: '',
          notesLastSavedAt: null,
          step: options?.step ?? 'welcome',
          purposes: [],
          visitOrders: [],
          checkout: null,
          visitPrescriptionId: null,
        });
      },

      setSessionId: (id: string) => {
        set({ sessionId: id });
      },

      replaceLocalSessionId: (localId: string, serverId: string) => {
        if (get().sessionId !== localId) return;
        set({ sessionId: serverId });
      },

      endSession: () => {
        set(INITIAL_STATE);
      },

      startFitting: () => {
        const current = get();
        // Can only start fitting from session
        if (current.mode !== 'session') return;
        set({ mode: 'fitting' });
      },

      endFitting: () => {
        const current = get();
        // Can only end fitting if currently fitting
        if (current.mode !== 'fitting') return;
        set({ mode: 'session' });
      },

      addFrameTried: (frame: FrameTried) => {
        set((state) => ({
          framesTried: [...state.framesTried, frame],
        }));
      },

      removeFrameTried: (id: string) => {
        set((state) => ({
          framesTried: state.framesTried.filter((f) => f.id !== id),
        }));
      },

      swapFrameTried: (id, next) => {
        set((state) => ({
          // Unsent again, so Foundry hears they tried the new one on.
          framesTried: state.framesTried.map((f) => (f.id === id ? { ...f, ...next, syncedAt: undefined } : f)),
        }));
      },

      updateFrameVerdict: (id: string, verdict: FrameTried['verdict']) => {
        set((state) => ({
          framesTried: state.framesTried.map((f) =>
            f.id === id ? { ...f, verdict } : f
          ),
        }));
      },

      markFrameSynced: (id: string) => {
        set((state) => ({
          framesTried: state.framesTried.map((f) =>
            f.id === id ? { ...f, syncedAt: Date.now() } : f
          ),
        }));
      },

      setSessionNotes: (notes: string) => {
        set({ sessionNotes: notes });
      },

      markNotesSaved: () => {
        set({ notesLastSavedAt: Date.now() });
      },

      setStep: (step) => set({ step }),

      togglePurpose: (p) => set((state) => ({
        purposes: state.purposes.includes(p) ? state.purposes.filter((x) => x !== p) : [...state.purposes, p],
      })),

      addVisitOrder: (order) => set((state) => ({
        visitOrders: [...state.visitOrders.filter((o) => o.rxOrderId !== order.rxOrderId), order],
      })),

      removeVisitOrder: (rxOrderId) => set((state) => ({
        visitOrders: state.visitOrders.filter((o) => o.rxOrderId !== rxOrderId),
      })),

      setCheckout: (checkout) => set({ checkout }),
      setVisitPrescriptionId: (visitPrescriptionId) => set({ visitPrescriptionId }),

      markCheckoutPaid: (paidAt, paidBy) => set((state) => ({
        checkout: state.checkout ? { ...state.checkout, paidAt, paidBy } : state.checkout,
      })),

      // Legacy compat — used by StartSessionButton and other existing code
      setClient: (id: string | null, options?: StartSessionOptions) => {
        if (id) {
          // startSession should be preferred, but this maintains backward compat
          set({
            activeClientId: id,
            mode: 'session',
            sessionId: generateSessionId(),
            appointmentId: options?.appointmentId ?? null,
            sessionStartedAt: Date.now(),
          });
        } else {
          set(INITIAL_STATE);
        }
      },

      setMode: (mode: WorkContext) => set({ mode }),

      reset: () => set(INITIAL_STATE),
    }),
    {
      name: 'session-state',
      storage: createJSONStorage(() => mmkvStorage),
      // Only persist critical state — not UI ephemeral state
      partialize: (state) => ({
        activeClientId: state.activeClientId,
        activeClientName: state.activeClientName,
        mode: state.mode,
        sessionId: state.sessionId,
        appointmentId: state.appointmentId,
        sessionStartedAt: state.sessionStartedAt,
        framesTried: state.framesTried,
        sessionNotes: state.sessionNotes,
        notesLastSavedAt: state.notesLastSavedAt,
        step: state.step,
        purposes: state.purposes,
        visitOrders: state.visitOrders,
        checkout: state.checkout,
        visitPrescriptionId: state.visitPrescriptionId,
      }),
    }
  )
);
