import { View, Text } from 'react-native';

/**
 * StatRow — a row of key figures in one white panel, divided by hairlines
 * (Found UI StatCard). Values large and tabular, labels as quiet micro-labels.
 */
/** Labels written for uppercase display read as sentence case. */
function sentence(t: string): string {
  if (t !== t.toUpperCase()) return t;
  const l = t.toLowerCase();
  return l.charAt(0).toUpperCase() + l.slice(1);
}

export function StatRow({ stats }: { stats: Array<{ label: string; value: string }> }) {
  return (
    <View className="flex-row bg-bg-surface rounded-[28px] py-[8px]">
      {stats.map((s) => (
        <View key={s.label} className="flex-1 px-[28px] py-[16px]">
          <Text className="text-body-md text-text-secondary">{sentence(s.label)}</Text>
          <Text className="text-display-md text-text-primary mt-[6px]" style={{ fontVariant: ['tabular-nums'], fontWeight: '300' }} numberOfLines={1}>{s.value}</Text>
        </View>
      ))}
    </View>
  );
}
