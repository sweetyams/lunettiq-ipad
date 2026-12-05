import { useEffect } from 'react';
import { useTenantStore } from './useTenantStore';

interface TabRoute { state?: { key?: string; index?: number; type?: string } }
interface TabsNavigation { dispatch: (action: { type: string; target?: string }) => void }

/** The store the tabs were last showing. Module-level: it outlives the tabs being taken down. */
let shownFor: string | undefined;

/** The stacks (by key) that sit on a screen deeper than their first one. */
export function stacksToReset(routes: readonly TabRoute[]): string[] {
  return routes.flatMap((r) => (r.state?.key && (r.state.index ?? 0) > 0 ? [r.state.key] : []));
}

/**
 * After a change of store, every tab goes back to its first screen. A client, frame or order
 * left open in another tab belongs to the store just left: in the new one it reads "Not found".
 * Rendered from the tab bar slot, which has the tabs' navigation and state.
 */
export function StoreChangeReset({ navigation, routes }: { navigation: TabsNavigation; routes: readonly TabRoute[] }) {
  const slug = useTenantStore((s) => s.activeProject?.slug);
  useEffect(() => {
    if (!slug) return;
    if (shownFor === undefined) { shownFor = slug; return; }
    if (shownFor === slug) return;
    shownFor = slug;
    for (const target of stacksToReset(routes)) navigation.dispatch({ type: 'POP_TO_TOP', target });
    // Only when the store changes; the routes are read as they are at that moment.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);
  return null;
}
