import { View, Text } from 'react-native';
import type { ReactNode } from 'react';
import { useLayout } from '@/src/ui/layout';

/**
 * PageHeader — title, quiet subtitle, actions on the right (Found UI PageHeader).
 * Straight on the glass backdrop (Phase R8): large and light, like a gallery wall label.
 */
export function PageHeader({ title, subtitle, actions, meta }: {
  title: string;
  subtitle?: string;
  /** Buttons, right-aligned. */
  actions?: ReactNode;
  /** Small objects next to the title (badges). */
  meta?: ReactNode;
}) {
  const compact = useLayout().size === 'compact';
  return (
    <View className="flex-row items-end justify-between gap-[16px]" style={{ paddingHorizontal: compact ? 24 : 40, paddingTop: compact ? 24 : 44, paddingBottom: compact ? 16 : 24 }}>
      <View className="flex-1">
        <View className="flex-row items-center gap-[12px]">
          <Text className="text-display-xl text-text-primary flex-shrink" style={{ fontWeight: '300' }} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{title}</Text>
          {meta}
        </View>
        {subtitle ? <Text className="text-body-lg text-text-secondary mt-[6px]" numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {actions ? <View className="flex-row items-center gap-[8px]">{actions}</View> : null}
    </View>
  );
}
