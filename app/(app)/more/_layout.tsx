import { Stack } from 'expo-router';
import { glassStack } from '@/src/ui/glass';

export default function MoreLayout() {
  return (
    <Stack screenOptions={glassStack}>
      <Stack.Screen name="second-sight" />
      <Stack.Screen name="second-sight-demo" />
      <Stack.Screen name="custom-design" />
    </Stack>
  );
}
