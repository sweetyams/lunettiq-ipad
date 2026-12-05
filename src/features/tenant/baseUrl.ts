import { useTenantStore } from './useTenantStore';
import { sandbox } from './sandbox';

/**
 * Single source of truth for resolving the active Foundry API host.
 *
 * Priority:
 *  0. The sandbox switch (see ./sandbox): its address wins over everything while it is on.
 *  0b. Development builds only: EXPO_PUBLIC_FOUNDRY_DEV_OVERRIDE_URL, to test against a local
 *     Foundry (a sandbox with an unmerged branch). Never read in a release build.
 *  1. The active project's authoritative baseUrl (from /api/platform/my-projects).
 *  2. EXPO_PUBLIC_FOUNDRY_BASE_URL — the build-time default (single-project fallback).
 *  3. A hardcoded dev/prod default, matching the app's original behaviour.
 *
 * Keeping this in one place means the API client and the design-token provider always
 * agree on which host to hit.
 */

/** Build-time / dev fallback used before any project is active. */
export const DEFAULT_BASE_URL: string =
  process.env.EXPO_PUBLIC_FOUNDRY_BASE_URL
  ?? (__DEV__ ? 'http://lunettiq.localhost:4000' : 'https://lunettiq.bentspline.com');

/** Resolve the base URL for the current request/fetch, at call time. */
/** Dev-only: forces every call to one host, whatever the active project says. */
export const DEV_OVERRIDE_URL: string | null =
  (__DEV__ && process.env.EXPO_PUBLIC_FOUNDRY_DEV_OVERRIDE_URL) || null;
if (DEV_OVERRIDE_URL) console.log(`[API] Dev override: every call goes to ${DEV_OVERRIDE_URL}`);

export function resolveBaseUrl(): string {
  if (sandbox) return sandbox.baseUrl;
  if (DEV_OVERRIDE_URL) return DEV_OVERRIDE_URL;
  return useTenantStore.getState().activeProject?.baseUrl ?? DEFAULT_BASE_URL;
}
