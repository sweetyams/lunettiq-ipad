import { describe, expect, it } from 'vitest';
import { SIDE_TABS, sideOfRoute } from './useAppSide';

describe('sideOfRoute', () => {
  it('puts floor-only and manage-only routes on their side', () => {
    expect(sideOfRoute('home')).toBe('floor');
    expect(sideOfRoute('products')).toBe('floor');
    expect(sideOfRoute('orders')).toBe('manage');
    expect(sideOfRoute('manage')).toBe('manage');
  });
  it('leaves shared and unknown routes alone', () => {
    expect(sideOfRoute('clients')).toBeNull();
    expect(sideOfRoute('appointments')).toBe('manage');
  });
  it('gives every side a first tab to land on', () => {
    expect(SIDE_TABS.floor[0]).toBe('home');
    expect(SIDE_TABS.manage[0]).toBe('manage');
  });
});
