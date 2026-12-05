import { Stack } from 'expo-router';
import { glassStack } from '@/src/ui/glass';

export default function Layout() {
  return <Stack screenOptions={glassStack} />;
}
