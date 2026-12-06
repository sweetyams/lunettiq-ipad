import { Stack } from 'expo-router';
import { glassStack } from '@/src/ui/glass';

// Clients is always underneath a profile, however it was opened (Floor, Orders, Approvals, holds):
// "‹ Clients" and the swipe go to the list, never back out to Floor.
export const unstable_settings = { initialRouteName: 'index' };

const noSwipeBack = { gestureEnabled: false, fullScreenGestureEnabled: false } as const;

export default function ClientsLayout() {
  return (
    <Stack screenOptions={glassStack}>
      <Stack.Screen name="index" />
      <Stack.Screen name="new" />
      <Stack.Screen name="[id]" />
      {/* A visit is left with its own buttons, never by a swipe: staff drag across the frames and the tray all the
          time, and the full-screen back swipe caught those drags and showed half of the profile underneath. */}
      <Stack.Screen name="[id]/session" options={noSwipeBack} />
      <Stack.Screen name="[id]/fitting" options={noSwipeBack} />
    </Stack>
  );
}