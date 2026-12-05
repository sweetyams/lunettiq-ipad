import { describe, it, expect } from 'vitest';
import { readCheckoutStatus, toSendLinkBody, validSendTarget } from '@/src/api/checkoutMapping';

describe('sending the pay link', () => {
  it('accepts a real email and refuses a broken one', () => {
    expect(validSendTarget('email', ' ana@example.com ')).toBe(true);
    expect(validSendTarget('email', 'ana@example')).toBe(false);
    expect(validSendTarget('email', '')).toBe(false);
  });

  it('accepts a phone with 10 to 15 digits, however it is typed', () => {
    expect(validSendTarget('sms', '(514) 555-0134')).toBe(true);
    expect(validSendTarget('sms', '+1 514 555 0134')).toBe(true);
    expect(validSendTarget('sms', '555-0134')).toBe(false);
    expect(validSendTarget('sms', 'call me')).toBe(false);
  });

  it('leaves `to` out when it is the address on file', () => {
    expect(toSendLinkBody('email', 'ana@example.com', 'ana@example.com', 'fr')).toEqual({ channel: 'email', locale: 'fr' });
    expect(toSendLinkBody('sms', '514 555 0134', null, 'en')).toEqual({ channel: 'sms', locale: 'en', to: '514 555 0134' });
    expect(toSendLinkBody('email', 'new@example.com', 'ana@example.com', 'en')).toEqual({ channel: 'email', locale: 'en', to: 'new@example.com' });
  });

  it('reads when the link was last sent, if Foundry says', () => {
    expect(readCheckoutStatus({ lastSentAt: '2026-12-04T20:12:00Z', lastSentChannel: 'email' })).toMatchObject({ lastSentAt: '2026-12-04T20:12:00Z', lastSentChannel: 'email' });
    expect(readCheckoutStatus({})).toMatchObject({ lastSentAt: null, lastSentChannel: null });
  });
});
