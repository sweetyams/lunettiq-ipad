import { describe, expect, it } from 'vitest';
import { pickSandbox, sandboxProblem } from './sandbox';

const KEY = 'pk_test_abc';
const URL_ = 'http://lunettiq-demo.localhost:4036';

describe('sandbox switch', () => {
  it('is off unless the switch is on', () => {
    expect(pickSandbox(undefined, KEY, URL_)).toBeNull();
    expect(pickSandbox('0', KEY, URL_)).toBeNull();
    expect(sandboxProblem(undefined, undefined, undefined)).toBeNull();
  });
  it('turns on with a development key and an address', () => {
    expect(pickSandbox('1', KEY, `${URL_}/`)).toEqual({ clerkKey: KEY, baseUrl: URL_ });
  });
  it('never pairs a live key with a sandbox', () => {
    expect(pickSandbox('1', 'pk_live_abc', URL_)).toBeNull();
    expect(sandboxProblem('1', 'pk_live_abc', URL_)).toMatch(/pk_test_/);
  });
  it('falls back to normal when half filled, and says why', () => {
    expect(pickSandbox('1', KEY, undefined)).toBeNull();
    expect(sandboxProblem('1', KEY, '')).toMatch(/SANDBOX_FOUNDRY_URL/);
  });
});
