import { useAuth } from '@clerk/clerk-expo';
import { AlertTriangle } from 'lucide-react-native';
import { NoticeBar } from './NoticeBar';
import { useTenantStore } from '@/src/features/tenant/useTenantStore';
import { useOperatorStore } from '@/src/features/auth/useOperatorStore';

/**
 * Banner shown when the active store is not set up for the iPad app.
 *
 * Authoritative signal: `my-projects` returns `ipadReady` per project. A store with
 * `ipadReady === false` (e.g. `bentspline`) can't run the app's core flows, so we tell
 * the user plainly and give them a way out (change store / sign out).
 *
 * NOTE: this is NOT the same as "device quick-switch (PIN) is disabled". A store can be
 * fully iPad-ready and simply not use PIN quick-switch — that must not trigger this
 * banner. PIN availability is handled separately in AuthProvider.
 *
 * See docs/multi-project/04-capability-gap.md.
 */
export function TenantCapabilityNotice() {
  const { signOut } = useAuth();
  const activeProject = useTenantStore((s) => s.activeProject);
  const knownProjects = useTenantStore((s) => s.knownProjects);
  const clearActiveProject = useTenantStore((s) => s.clearActiveProject);
  const clearOperator = useOperatorStore((s) => s.clearOperator);

  // Only show when the store explicitly reports it is not iPad-ready.
  // (undefined = unknown/older backend → don't nag.)
  if (activeProject?.ipadReady !== false) return null;

  const name = activeProject?.name;
  const canChangeStore = knownProjects.length > 1;

  const handleChangeStore = (): void => {
    clearOperator();
    clearActiveProject(); // root gate re-runs discovery → picker
  };

  const handleSignOut = (): void => {
    clearOperator();
    void signOut();
  };

  return (
    <NoticeBar
      icon={AlertTriangle}
      tone="warning"
      title={`${name ?? 'This store'} isn't set up for the iPad app`}
      detail={canChangeStore ? 'Some features are unavailable here.' : 'Some features are unavailable. Ask your manager.'}
      actions={[
        ...(canChangeStore ? [{ label: 'Change store', onPress: handleChangeStore }] : []),
        { label: 'Sign out', onPress: handleSignOut },
      ]}
    />
  );
}
