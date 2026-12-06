/**
 * The rest of the client's story for the History tab (power-up P9): Foundry's merged timeline
 * (`GET /api/clients/{id}/timeline`) adds appointments, Rx orders, Foundry orders, frames tried or
 * saved, and merges. Interactions are already listed from their own route, so they are left out here.
 * Each event becomes an interaction-shaped row so the tab renders one list. Pure, tested.
 */
import type { Interaction } from '@/src/api/interactions.types';
import { stageLabel, toOrderItem } from '@/src/api/ordersMapping';

export interface TimelineEvent {
  type: 'order' | 'interaction' | 'product_interaction' | 'appointment' | 'rx' | 'merge' | string;
  at: string;
  title: string;
  meta: Record<string, unknown>;
}

const row = (id: string, type: string, at: string, subject: string, metadata: Record<string, unknown> = {}): Interaction => ({
  id, type, subject, occurredAt: at, createdAt: at, metadata,
  shopifyCustomerId: '', direction: 'internal', body: null, staffId: null, locationId: null, surface: 'web',
});

/** Product reactions worth a line (a "viewed" per frame would drown the rest). */
const PRODUCT_KINDS: Record<string, string> = { tried_on: 'Tried on a frame', favorited: 'Saved a frame', saved: 'Saved a frame', wishlisted: 'Saved a frame', purchased: 'Bought a frame', loved: 'Loved a frame' };

export function timelineRows(events: TimelineEvent[], lang: 'en' | 'fr' = 'en'): Interaction[] {
  const out: Interaction[] = [];
  events.forEach((e, i) => {
    const m = e.meta ?? {};
    switch (e.type) {
      case 'appointment':
        out.push(row(`tl-appt-${m.appointmentId ?? i}`, 'appointment', e.at, e.title || 'Appointment', { status: m.status }));
        break;
      case 'rx': {
        const state = String(m.status ?? '');
        const stage = stageLabel(toOrderItem({ id: '', state, createdAt: e.at }).stage, lang);
        out.push(row(`tl-rx-${m.rxOrderId ?? i}`, 'rx_order', e.at, `${lang === 'fr' ? 'Commande Rx' : 'Rx order'} · ${stage}`, { status: state, rxOrderId: m.rxOrderId }));
        break;
      }
      case 'order':
        out.push(row(`tl-order-${m.orderId ?? i}`, 'store_order', e.at, e.title || 'Order', { status: m.status }));
        break;
      case 'product_interaction': {
        const label = PRODUCT_KINDS[String(m.kind ?? '')];
        if (label) out.push(row(`tl-prod-${i}-${e.at}`, String(m.kind) === 'tried_on' ? 'tried_on' : 'product_saved', e.at, label, { productId: m.productId }));
        break;
      }
      case 'merge':
        out.push(row(`tl-merge-${i}`, 'merge', e.at, lang === 'fr' ? 'Doublon fusionné dans ce dossier' : 'A duplicate record was merged in'));
        break;
    }
  });
  return out;
}
