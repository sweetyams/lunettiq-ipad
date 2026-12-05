import { useState } from 'react';
import { MapPin } from 'lucide-react-native';
import { useTenantStore } from '@/src/features/tenant/useTenantStore';
import { useDeviceLocationId, useDeviceLocationStore } from '@/src/features/tenant/useDeviceLocationStore';
import { useLocations } from '@/src/api/useLocations';
import { LocationPickerSheet } from '@/src/features/client-profile/LocationPickerSheet';
import { NoticeBar } from './NoticeBar';

/**
 * First-run device-location prompt.
 *
 * Shown when the active store is iPad-ready, has locations, but this device has no
 * location pinned yet. A manager sets it right here ("Set location" opens the same picker as
 * Profile → Store → Location); anyone else is told who can.
 *
 * See docs/multi-project/06-device-location-scope.md (Phase L4).
 */
export function DeviceLocationNotice() {
  const activeProject = useTenantStore((s) => s.activeProject);
  const deviceLocationId = useDeviceLocationId();
  const setDeviceLocation = useDeviceLocationStore((s) => s.setLocation);
  const { data: locations } = useLocations();
  const [dismissed, setDismissed] = useState(false);
  const [picking, setPicking] = useState(false);

  const shouldShow =
    !dismissed &&
    activeProject?.ipadReady !== false &&
    !deviceLocationId &&
    (locations?.length ?? 0) > 0;

  if (!shouldShow) return null;

  const canManage = activeProject?.role === 'admin' || activeProject?.role === 'owner';

  return (
    <>
      <NoticeBar
        icon={MapPin}
        title="This iPad has no store yet"
        detail={canManage ? 'Visits and stock need one.' : 'Ask a manager to set it.'}
        actions={canManage ? [{ label: 'Set location', onPress: () => setPicking(true) }] : undefined}
        onDismiss={() => setDismissed(true)}
      />
      <LocationPickerSheet
        isOpen={picking}
        onClose={() => setPicking(false)}
        onSelect={(id) => { if (activeProject) setDeviceLocation(activeProject.slug, id); setPicking(false); }}
        selectedLocationId={deviceLocationId}
        title="This iPad’s location"
      />
    </>
  );
}
