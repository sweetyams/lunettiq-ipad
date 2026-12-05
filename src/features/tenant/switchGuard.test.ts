import { describe, it, expect, vi } from 'vitest';

vi.mock('./useTenantStore', () => ({ useTenantStore: () => undefined }));

import { switchBlocker } from './switchGuard';
import { stacksToReset } from './StoreChangeReset';

describe('changing store', () => {
  it('waits for an open visit to end', () => {
    const b = switchBlocker({ visitOpen: true, clientName: 'Ana Roy', pendingCloses: 0 });
    expect(b?.title).toBe('End the open visit first');
    expect(b?.message).toContain('Ana Roy');
  });

  it('waits for finished visits to be saved', () => {
    expect(switchBlocker({ visitOpen: false, pendingCloses: 1 })?.message).toContain('1 finished visit is');
    expect(switchBlocker({ visitOpen: false, pendingCloses: 2 })?.message).toContain('2 finished visits are');
  });

  it('goes ahead when nothing is open', () => {
    expect(switchBlocker({ visitOpen: false, pendingCloses: 0 })).toBeNull();
  });

  it('sends back only the tabs that are on a deeper screen', () => {
    expect(stacksToReset([
      { state: { key: 'home', index: 0 } },
      { state: { key: 'clients', index: 1 } },
      { state: { key: 'frames', index: 2 } },
      {},
    ])).toEqual(['clients', 'frames']);
  });
});
