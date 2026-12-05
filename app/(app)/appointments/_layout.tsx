import { Stack } from 'expo-router';
import { glassStack } from '@/src/ui/glass';

export default function AppointmentsLayout() {
  return (
    <Stack screenOptions={glassStack}>
      <Stack.Screen name="index" />
      <Stack.Screen name="week" />
      <Stack.Screen name="staff-schedule" />
    </Stack>
  );
}
