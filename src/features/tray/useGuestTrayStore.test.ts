import { beforeEach, describe, expect, it } from 'vitest';
import { guestHasContent, guestQuery, handGuestTrayTo, useGuestTrayStore } from './useGuestTrayStore';
import { useSessionStore } from '@/src/features/session/useSessionStore';

const frame = (id: string) => ({ id, productId: `p-${id}`, productName: `Frame ${id}`, photoIds: [], triedAt: 1 });
const none = { firstName: '', lastName: '', phone: '', email: '', notes: '' };

describe('guest tray', () => {
  beforeEach(() => { useGuestTrayStore.getState().clear(); useSessionStore.getState().reset(); });

  it('keeps a frame once', () => {
    expect(useGuestTrayStore.getState().add(frame('a'))).toBe(true);
    expect(useGuestTrayStore.getState().add({ ...frame('b'), productId: 'p-a' })).toBe(false);
    expect(useGuestTrayStore.getState().frames).toHaveLength(1);
  });

  it('looks existing clients up by email, then phone, then name', () => {
    expect(guestQuery({ ...none, firstName: 'Ana', email: 'ana@x.co', phone: '514 555 0101' })).toBe('ana@x.co');
    expect(guestQuery({ ...none, firstName: 'Ana', phone: '514 555 0101' })).toBe('514 555 0101');
    expect(guestQuery({ ...none, firstName: 'Ana', lastName: 'Roy' })).toBe('Ana Roy');
    expect(guestQuery({ ...none, firstName: 'A' })).toBe('');
  });

  it('knows when there is something to keep', () => {
    expect(guestHasContent([], none)).toBe(false);
    expect(guestHasContent([], { ...none, notes: 'wants round' })).toBe(true);
    expect(guestHasContent([frame('a')], none)).toBe(true);
  });

  it('becomes the client’s visit and empties', () => {
    const g = useGuestTrayStore.getState();
    g.add({ ...frame('a'), syncedAt: 5 });
    g.setVerdict('a', 'loved');
    g.setDetails({ notes: ' budget 400 ' });
    expect(handGuestTrayTo('c1', 'Ana Roy')).toBe(true);
    const s = useSessionStore.getState();
    expect(s.activeClientId).toBe('c1');
    expect(s.framesTried).toMatchObject([{ id: 'a', verdict: 'loved' }]);
    expect(s.framesTried[0]!.syncedAt).toBeUndefined();
    expect(s.sessionNotes).toBe('budget 400');
    expect(s.step).toBe('frames');
    expect(useGuestTrayStore.getState().frames).toHaveLength(0);
  });

  it('moves nothing while another visit is open', () => {
    useSessionStore.getState().startSession('c9', 'Someone');
    useGuestTrayStore.getState().add(frame('a'));
    expect(handGuestTrayTo('c1', 'Ana Roy')).toBe(false);
    expect(useGuestTrayStore.getState().frames).toHaveLength(1);
    expect(useSessionStore.getState().activeClientId).toBe('c9');
  });
});
