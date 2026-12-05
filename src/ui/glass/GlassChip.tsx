/**
 * GlassChip (Phase G): a small smoked-glass pill for things that float over an aura or
 * a photo — a time, a state. Solid under Reduce Transparency.
 */
import type { ComponentType } from 'react';
import { Text, View } from 'react-native';
import { kitColors } from '../kit/colors';
import { GlassPane } from './GlassPane';

export function GlassChip({ label, icon: Icon, dot }: { label: string; icon?: ComponentType<{ size?: number; color?: string; strokeWidth?: number }>; dot?: string }) {
  return (
    <GlassPane radius={17} flat className="self-start flex-row items-center gap-[8px] h-[34px] px-[14px]">
      {dot ? <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: dot }} /> : null}
      {Icon ? <Icon size={15} color={kitColors.text} strokeWidth={1.75} /> : null}
      <Text className="text-body-sm font-medium text-text-primary">{label}</Text>
    </GlassPane>
  );
}
