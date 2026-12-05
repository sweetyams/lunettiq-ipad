/**
 * GlassChip (Phase G): a small smoked-glass pill for things that float over an aura or
 * a photo — a time, a state. Solid under Reduce Transparency.
 */
import type { ComponentType } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import { BlurView } from 'expo-blur';
import { glass } from './tokens';
import { kitColors } from '../kit/colors';
import { useGlassPrefs } from './useGlassPrefs';

export function GlassChip({ label, icon: Icon, dot }: { label: string; icon?: ComponentType<{ size?: number; color?: string; strokeWidth?: number }>; dot?: string }) {
  const { reduceTransparency } = useGlassPrefs();
  return (
    <View className="self-start flex-row items-center gap-[8px] h-[34px] px-[14px] rounded-full overflow-hidden" style={reduceTransparency ? { backgroundColor: glass.solid } : undefined}>
      {reduceTransparency ? null : (
        <>
          <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: glass.chip }]} />
        </>
      )}
      {dot ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: dot }} /> : null}
      {Icon ? <Icon size={15} color={kitColors.text} strokeWidth={1.75} /> : null}
      <Text className="text-body-sm font-medium text-text-primary">{label}</Text>
    </View>
  );
}
