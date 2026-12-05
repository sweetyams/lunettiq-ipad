import { Stack } from 'expo-router';
import { glassStack } from '@/src/ui/glass';

export default function AuthLayout() {
  return <Stack screenOptions={glassStack} />;
}
