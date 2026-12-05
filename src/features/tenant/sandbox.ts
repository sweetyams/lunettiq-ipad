/**
 * Sandbox switch: point the app at a local Foundry sandbox and Clerk's development instance
 * with ONE setting, and back to normal by turning it off.
 *
 *   EXPO_PUBLIC_FOUNDRY_SANDBOX=1                        the switch
 *   EXPO_PUBLIC_SANDBOX_CLERK_PUBLISHABLE_KEY=pk_test_…  Clerk development key
 *   EXPO_PUBLIC_SANDBOX_FOUNDRY_URL=http://…:4036        the sandbox, reachable from the device
 *
 * The normal key and URL stay where they are, untouched. The sandbox only turns on when all
 * three are set and the key is a Clerk development key (pk_test_): a live key can never be
 * paired with a sandbox host, and a half-filled sandbox falls back to normal.
 */
export interface Sandbox { clerkKey: string; baseUrl: string }

export function pickSandbox(on: string | undefined, key: string | undefined, url: string | undefined): Sandbox | null {
  if (on !== '1' && on !== 'true') return null;
  const clerkKey = (key ?? '').trim();
  const baseUrl = (url ?? '').trim().replace(/\/+$/, '');
  if (!clerkKey.startsWith('pk_test_') || !/^https?:\/\/.+/.test(baseUrl)) return null;
  return { clerkKey, baseUrl };
}

/** Why the switch is on but the sandbox is not, for the log and the env screen. */
export function sandboxProblem(on: string | undefined, key: string | undefined, url: string | undefined): string | null {
  if (on !== '1' && on !== 'true') return null;
  if (pickSandbox(on, key, url)) return null;
  if (!(key ?? '').trim().startsWith('pk_test_')) return 'EXPO_PUBLIC_SANDBOX_CLERK_PUBLISHABLE_KEY must be a Clerk development key (pk_test_…)';
  return 'EXPO_PUBLIC_SANDBOX_FOUNDRY_URL must be the sandbox address (http://… reachable from the device)';
}

// Expo inlines EXPO_PUBLIC_* only when each is read in full, by name.
const ON = process.env.EXPO_PUBLIC_FOUNDRY_SANDBOX;
const KEY = process.env.EXPO_PUBLIC_SANDBOX_CLERK_PUBLISHABLE_KEY;
const URL_ = process.env.EXPO_PUBLIC_SANDBOX_FOUNDRY_URL;

export const sandbox: Sandbox | null = pickSandbox(ON, KEY, URL_);
export const sandboxSetupProblem: string | null = sandboxProblem(ON, KEY, URL_);

/** The Clerk key the app signs in with: the sandbox's when it is on, the normal one otherwise. */
export const CLERK_PUBLISHABLE_KEY: string | undefined =
  sandbox?.clerkKey ?? process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;

if (sandbox) console.log(`[Sandbox] ON: Clerk development key, every call goes to ${sandbox.baseUrl}`);
else if (sandboxSetupProblem) console.warn(`[Sandbox] switch is on but ignored: ${sandboxSetupProblem}`);
