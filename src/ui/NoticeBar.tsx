import type { ComponentType } from 'react';
import { View, Text, Pressable } from 'react-native';
import { X } from 'lucide-react-native';
import { Button, kitColors } from '@/src/ui/kit';
import { GlassPane } from '@/src/ui/glass';

type Icon = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

/**
 * NoticeBar: the one shape for app-wide notices (above every screen). One slim glass row:
 * what is up on the left, what to do about it on the right. The first action does the thing
 * the notice asks for; the cross puts it away.
 */
export function NoticeBar({ icon: IconC, tone = 'info', title, detail, actions, onDismiss }: {
  icon: Icon;
  tone?: 'info' | 'warning';
  title: string;
  /** One short line; dropped on narrow screens by truncation, never wrapped. */
  detail?: string;
  /** First is the main one. */
  actions?: Array<{ label: string; onPress: () => void }>;
  onDismiss?: () => void;
}) {
  return (
    <View style={{ paddingHorizontal: 12, paddingTop: 8 }}>
      <GlassPane radius={28} flat className="flex-row items-center gap-[12px] pl-[18px] pr-[6px] min-h-[56px]">
        <IconC size={18} color={tone === 'warning' ? kitColors.warning : kitColors.icon} strokeWidth={1.75} />
        <View className="flex-1 flex-row items-baseline gap-[10px]">
          <Text className="text-body-md text-text-primary font-medium flex-shrink-0" numberOfLines={1}>{title}</Text>
          {detail ? <Text className="text-body-sm text-text-tertiary flex-1" numberOfLines={1}>{detail}</Text> : null}
        </View>
        {(actions ?? []).map((a, i) => (
          <Button key={a.label} label={a.label} size="sm" variant={i === 0 ? 'secondary' : 'ghost'} onPress={a.onPress} />
        ))}
        {onDismiss ? (
          <Pressable onPress={onDismiss} accessibilityRole="button" accessibilityLabel="Dismiss" hitSlop={4} className="w-[44px] h-[44px] items-center justify-center">
            <X size={18} color={kitColors.iconMuted} strokeWidth={1.75} />
          </Pressable>
        ) : null}
      </GlassPane>
    </View>
  );
}
