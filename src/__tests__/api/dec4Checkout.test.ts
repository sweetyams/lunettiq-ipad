import { describe, it, expect } from 'vitest';
import { cartQuoteCents, checkoutIsStale, readOrderPayment, splitCents, squareNote, toCheckoutBody } from '@/src/api/checkoutMapping';
import { isFutureDate, nextBenefitYear, nextRenewal, toReceiptPayload } from '@/src/features/checkout/receiptPlan';
import { qrPath } from '@/src/ui/kit/qr';
import type { VisitOrder } from '@/src/features/session/useSessionStore';

const order = (id: string, cents: number, variantId?: string): VisitOrder => ({
  rxOrderId: id, productId: `p-${id}`, productName: `Frame ${id}`, variantId,
  attributes: [{ key: '_lensType', value: 'progressive' }], addonLines: [], quoteCents: cents, createdAt: 0,
});

describe('D1 checkout body', () => {
  it('sends the visit cart with rx order links, no prices, no discounts', () => {
    const body = toCheckoutBody({
      customerId: 'c1', locationId: 'loc', tryonSessionId: '11111111-1111-1111-1111-111111111111',
      orders: [order('a', 45000, 'gid://shopify/ProductVariant/1'), order('b', 30000)], locale: 'fr',
    });
    expect(body.rxOrderIds).toEqual(['a', 'b']);
    expect(body.items[0]).toMatchObject({ variantId: 'gid://shopify/ProductVariant/1', quantity: 1, rxOrderId: 'a' });
    expect(body.items[1]).toMatchObject({ productId: 'p-b', rxOrderId: 'b' });
    expect(body.tryonSessionId).toBe('11111111-1111-1111-1111-111111111111');
    expect(JSON.stringify(body)).not.toMatch(/code|points|discount|price/i);
  });

  it('drops the local ses_ placeholder and a missing location', () => {
    const body = toCheckoutBody({ customerId: 'c1', locationId: null, tryonSessionId: 'ses_abc', orders: [order('a', 1)], locale: 'en' });
    expect('tryonSessionId' in body).toBe(false);
    expect('locationId' in body).toBe(false);
  });

  it('knows when the link no longer matches the cart', () => {
    const co = { orderId: 'o', invoiceUrl: 'u', totalCents: 1, rxOrderIds: ['b', 'a'] };
    expect(checkoutIsStale(co, [order('a', 1), order('b', 1)])).toBe(false);
    expect(checkoutIsStale(co, [order('a', 1)])).toBe(true);
    expect(checkoutIsStale(null, [order('a', 1)])).toBe(false);
    expect(cartQuoteCents([order('a', 45000), order('b', 30050)])).toBe(75050);
  });

  it('reads payment status from Foundry order shapes', () => {
    expect(readOrderPayment({ paymentStatus: 'paid', paidAt: '2026-12-04T10:00:00Z', totalCents: 5000 })).toEqual({ state: 'paid', paidAt: '2026-12-04T10:00:00Z', totalCents: 5000 });
    expect(readOrderPayment({ order: { paymentStatus: 'unpaid', totalCents: '1200' } }).state).toBe('unpaid');
    expect(readOrderPayment({ order: { paymentStatus: 'unpaid', totalCents: '1200' } }).totalCents).toBe(1200);
    expect(readOrderPayment({ status: 'cancelled', paymentStatus: 'unpaid' }).state).toBe('cancelled');
    expect(readOrderPayment(null).state).toBe('unpaid');
  });

  it('splits a Square payment over rx orders and notes the receipt', () => {
    expect(splitCents(1001, 3)).toEqual([335, 333, 333]);
    expect(splitCents(500, 1)).toEqual([500]);
    expect(splitCents(500, 0)).toEqual([]);
    expect(squareNote(45000, ' R-123 ')).toBe('Paid on Square: $450.00 (receipt R-123)');
    expect(squareNote(100, '')).toBe('Paid on Square: $1.00');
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
