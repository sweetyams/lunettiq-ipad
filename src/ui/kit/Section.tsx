import { View, Text, Pressable } from 'react-native';
import type { ReactNode } from 'react';

/**
 * Section — a plate (docs/v2/10-design-language.md): a fill a shade lighter than the
 * room, large radius, no border, no shadow. The header is a quiet eyebrow, not an
 * uppercase label.
 */
export function Section({ children, title, count, action, padded = true }: {
  children: ReactNode;
  title?: string;
  count?: number;
  action?: { label: string; onPress: () => void };
  /** false for edge-to-edge lists (rows bring their own padding). */
  padded?: boolean;
}) {
  return (
    <View className="bg-bg-surface rounded-[28px] overflow-hidden">
      {title ? <SectionHeader title={title} count={count} action={action} /> : null}
      <View className={padded ? 'px-[28px] pb-[28px]' : 'pb-[8px]'} style={!title && padded ? { paddingTop: 28 } : undefined}>
        {children}
      </View>
    </View>
  );
}

/** Eyebrow: sentence case at 66%, the count quieter beside it, a text action on the right. */
export function SectionHeader({ title, count, action }: {
  title: string;
  count?: number;
  action?: { label: string; onPress: () => void };
}) {
  return (
    <View className="flex-row items-center justify-between px-[28px] pt-[24px] pb-[8px] min-h-[60px]">
      <View className="flex-row items-baseline gap-[10px]">
        <Text className="text-body-md text-text-secondary">{sentence(title)}</Text>
        {typeof count === 'number' ? (
          <Text className="text-body-md text-text-dim" style={{ fontVariant: ['tabular-nums'] }}>{count}</Text>
        ) : null}
      </View>
      {action ? (
        <Pressable onPress={action.onPress} hitSlop={10} accessibilityRole="button" className="min-h-[44px] justify-center">
          <Text className="text-body-sm font-medium text-text-primary">{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** "TODAY'S STATUS" or "Today's status" → "Today's status" (labels were written for uppercase). */
function sentence(s: string): string {
  if (s !== s.toUpperCase()) return s;
  const lower = s.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}
