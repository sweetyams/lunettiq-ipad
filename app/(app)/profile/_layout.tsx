import { Stack } from 'expo-router';
import { glassStack } from '@/src/ui/glass';

export default function ProfileLayout() {
  return (
    <Stack screenOptions={glassStack}>
      <Stack.Screen name="index" />
    </Stack>
  );
}
