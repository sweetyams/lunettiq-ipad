import { describe, it, expect } from 'vitest';
import {
  cartQuoteCents, checkoutIsStale, linesMissingVariant, newIdempotencyKey, readCheckoutStatus,
  toCheckoutBody, toCheckoutConfigData, toSquarePaymentBody,
} from '@/src/api/checkoutMapping';
import { isFutureDate, nextBenefitYear, nextRenewal, toReceiptPayload } from '@/src/features/checkout/receiptPlan';
import { qrPath } from '@/src/ui/kit/qr';
import type { VisitOrder } from '@/src/features/session/useSessionStore';

const RX_A = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const RX_B = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
const PRESC = 'cccccccc-cccc-cccc-cccc-cccccccccccc';

const order = (id: string, cents: number, variantId?: string, configData?: VisitOrder['configData']): VisitOrder => ({
  rxOrderId: id, productId: `p-${id}`, productName: `Frame ${id}`, variantId, configData,
  attributes: [{ key: '_lensType', value: 'progressive' }], addonLines: [], quoteCents: cents, createdAt: 0,
});

describe('D1 checkout body (POST /api/clients/{id}/checkout)', () => {
  const flow = { flowId: 'f1', selections: { g1: ['c1'] } };

  it('sends flow answers for a configured frame, no prices, no discounts', () => {
    const body = toCheckoutBody({
      clientId: 'c1', locationId: 'loc', tryOnSessionId: '11111111-1111-1111-1111-111111111111',
      orders: [order(RX_A, 45000, 'gid://shopify/ProductVariant/1', flow)], locale: 'fr',
    });
    expect(body.rxOrderIds).toEqual([RX_A]);
    expect(body.items[0]).toEqual({ variantId: 'gid://shopify/ProductVariant/1', quantity: 1, configData: flow, rxOrderId: RX_A });
    expect(body.tryOnSessionId).toBe('11111111-1111-1111-1111-111111111111');
    expect(body.locationId).toBe('loc');
    expect(JSON.stringify(body)).not.toMatch(/addonLines|points|discount|price|cents/i);
  });

  it('puts the visit prescription on each frame line', () => {
    const body = toCheckoutBody({
      clientId: 'c1', locationId: null, prescriptionId: PRESC, locale: 'en',
      orders: [order(RX_A, 1, 'v1', flow), order(RX_B, 1, 'v2')],
    });
    expect(body.items[0]).toMatchObject({ configData: { attributes: [{ key: '_rx_prescription_id', value: PRESC }] } });
    expect((body.items[1] as { attributes: unknown[] }).attributes).toContainEqual({ key: '_rx_prescription_id', value: PRESC });
  });

  it('leaves out lines with no variant, the local ses_ id and a missing location', () => {
    const orders = [order(RX_A, 1, 'v1'), order(RX_B, 1)];
    const body = toCheckoutBody({ clientId: 'c1', locationId: null, tryOnSessionId: 'ses_abc', orders, locale: 'en' });
    expect(body.items).toHaveLength(1);
    expect(body.rxOrderIds).toEqual([RX_A]);
    expect('tryOnSessionId' in body).toBe(false);
    expect('locationId' in body).toBe(false);
    expect(linesMissingVariant(orders).map((o) => o.rxOrderId)).toEqual([RX_B]);
  });

  it('turns configurator colour keys into choiceId → colour', () => {
    expect(toCheckoutConfigData('f', { g1: ['c1'], g2: [] }, { 'g1:c1:colour': 'col9' })).toEqual({
      flowId: 'f', selections: { g1: ['c1'] }, colourSelections: { c1: 'col9' },
    });
    expect(toCheckoutConfigData('f', {})).toEqual({ flowId: 'f', selections: {} });
  });

  it('knows when the link no longer matches the cart', () => {
    const co = { orderId: 'o', invoiceUrl: 'u', totalCents: 1, rxOrderIds: ['b', 'a'] };
    expect(checkoutIsStale(co, [order('a', 1), order('b', 1)])).toBe(false);
    expect(checkoutIsStale(co, [order('a', 1)])).toBe(true);
    expect(checkoutIsStale(null, [order('a', 1)])).toBe(false);
    expect(cartQuoteCents([order('a', 45000), order('b', 30050)])).toBe(75050);
  });

  it('reads the checkout poll', () => {
    expect(readCheckoutStatus({
      orderId: 'o', orderNumber: '#1234', status: 'confirmed', paymentStatus: 'paid', paid: true, totalCents: 50017, taxCents: 6517,
      receipt: { id: 'r1', status: 'draft' }, paidAt: '2026-12-04T10:00:00Z', paymentMethod: 'shopify',
    })).toEqual({ state: 'paid', paidAt: '2026-12-04T10:00:00Z', totalCents: 50017, taxCents: 6517, paymentMethod: 'shopify', orderNumber: '#1234', receiptId: 'r1', lastSentAt: null, lastSentChannel: null });
    expect(readCheckoutStatus({ paid: false, paymentStatus: 'unpaid', receipt: null }).state).toBe('unpaid');
    expect(readCheckoutStatus({ status: 'cancelled', paymentStatus: 'unpaid' }).state).toBe('cancelled');
    expect(readCheckoutStatus(null).state).toBe('unpaid');
  });

  it('builds the Square payment body and unique idempotency keys', () => {
    expect(toSquarePaymentBody(50017, ' R-123 ')).toEqual({ method: 'square', amountCents: 50017, reference: 'R-123' });
    expect(toSquarePaymentBody(500, '', 65)).toEqual({ method: 'square', amountCents: 500, taxCents: 65 });
    expect(toSquarePaymentBody(500, '', 900)).toEqual({ method: 'square', amountCents: 500 });
    expect(newIdempotencyKey('x')).not.toBe(newIdempotencyKey('x'));
    expect(newIdempotencyKey('x')).toMatch(/^x-/);
  });
});

describe('D3 receipt plan', () => {
  const dec4 = new Date(2026, 11, 4);
  it('offers the new benefit year and the client renewal month', () => {
    expect(nextBenefitYear(dec4)).toBe('2027-01-01');
    expect(nextRenewal(3, dec4)).toBe('2027-03-01');
    expect(nextRenewal(12, new Date(2026, 10, 30))).toBe('2026-12-01');
    expect(nextRenewal(12, dec4)).toBe('2027-12-01');
    expect(nextRenewal(13, dec4)).toBeNull();
  });

  it('accepts only real future dates', () => {
    expect(isFutureDate('2027-01-01', dec4)).toBe(true);
    expect(isFutureDate('2026-12-04', dec4)).toBe(false);
    expect(isFutureDate('2027-02-30', dec4)).toBe(false);
    expect(isFutureDate('Jan 1', dec4)).toBe(false);
  });

  it('maps each choice to the receipt create body', () => {
    expect(toReceiptPayload({ kind: 'now' })).toEqual({ deliveryMode: 'immediate', sendImmediately: true });
    expect(toReceiptPayload({ kind: 'print' })).toEqual({ deliveryMode: 'print', sendImmediately: false });
    expect(toReceiptPayload({ kind: 'later', date: '2027-01-01', reason: 'benefits_renewal', note: '  ' })).toEqual({
      deliveryMode: 'scheduled', sendImmediately: false, receiptDate: '2027-01-01', scheduledDate: '2027-01-01', scheduleReason: 'benefits_renewal',
    });
    expect(toReceiptPayload({ kind: 'later', date: '2027-01-01', reason: 'custom_hold', note: 'Ask first' }).scheduleNote).toBe('Ask first');
  });
});

describe('QR code', () => {
  it('encodes a checkout link into a square module path', () => {
    const { size, d } = qrPath('https://lunettiq.myshopify.com/1/invoices/abc123');
    expect(size).toBeGreaterThanOrEqual(21);
    expect((size - 17) % 4).toBe(0);
    expect(d.startsWith('M0 0h7')).toBe(true); // top-left finder pattern
  });
});
