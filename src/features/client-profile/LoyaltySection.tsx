/**
 * Store credit on the profile (power-up P14), read only: the balance and the last few movements.
 * Shown to staff with `org:loyalty:read`. Issuing credit stays in Foundry for now.
 */
import { Text, View } from 'react-native';
import { useLoyaltyBalance } from '@/src/api/useLoyalty';
import { Section, formatDate } from '@/src/ui/kit';

const SHOWN = 4;
const TYPE_LABEL: Record<string, string> = {
  adjustment: 'Adjustment', manual: 'Added by staff', purchase: 'Purchase', referral: 'Referral',
  second_sight: 'Second Sight trade-in', redemption: 'Used',
};

function money(n: number, currency = 'CAD'): string {
  try { return new Intl.NumberFormat('en-CA', { style: 'currency', currency }).format(n); } catch { return `${n.toFixed(2)} ${currency}`; }
}

export function LoyaltySection({ clientId }: { clientId: string }) {
  const { data, isLoading, error } = useLoyaltyBalance(clientId);
  const entries = data?.entries ?? [];
  const currency = entries[0]?.currency ?? 'CAD';
  return (
    <Section title="Store credit" padded>
      {isLoading ? <Text className="text-body-sm text-text-tertiary">Loading…</Text>
        : error ? <Text className="text-body-sm text-text-tertiary">Couldn’t load store credit. Check the connection.</Text>
        : (
          <View className="gap-[10px]">
            <Text className="text-heading-xl text-text-primary" style={{ fontVariant: ['tabular-nums'] }}>{money(data?.balance ?? 0, currency)}</Text>
            {entries.length === 0 ? <Text className="text-body-sm text-text-tertiary">No credit earned or used yet.</Text>
              : entries.slice(0, SHOWN).map((e) => (
                <View key={e.id} className="flex-row items-center gap-[12px]">
                  <View className="flex-1">
                    <Text className="text-body-sm text-text-primary" numberOfLines={1}>{e.reason || TYPE_LABEL[e.type] || e.type}</Text>
                    <Text className="text-body-sm text-text-tertiary">{formatDate(e.createdAt)}</Text>
                  </View>
                  <Text className={`text-body-sm ${e.amount < 0 ? 'text-text-secondary' : 'text-text-primary'}`} style={{ fontVariant: ['tabular-nums'] }}>
                    {e.amount > 0 ? '+' : ''}{money(e.amount, e.currency ?? currency)}
                  </Text>
                </View>
              ))}
          </View>
        )}
    </Section>
  );
}
