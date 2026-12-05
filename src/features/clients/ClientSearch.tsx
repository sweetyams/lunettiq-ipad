import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View, Text, TextInput, Pressable, FlatList } from 'react-native';
import { Search, X } from 'lucide-react-native';
import { useClients } from '@/src/api/useClients';
import { Avatar } from '@/src/ui/Avatar';
import { kitColors } from '@/src/ui/kit';
import { GlassPane, PressCard } from '@/src/ui/glass';
import { formatPhone } from '@/src/ui/kit/format';
import type { Client } from '@/src/api/clients.types';
import { useT } from '@/src/i18n';

export const clientName = (c: Client) => [c.firstName, c.lastName].filter(Boolean).join(' ') || c.email || 'No name yet';

/** Wait for a pause in typing before querying (one request per word, not per letter). */
export function useDebounced<T>(value: T, ms = 250): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/**
 * Find a client — the one search for Walk-in, Link client, booking and the tray. It looks and
 * reads like Who's here (FindClient): the same glass field, the same wording, the same rows.
 *
 * Built for the on-screen keyboard: the field stays at the top, results fill the space
 * down to the keyboard (give this a flex-1 parent, e.g. a `fill` Sheet with
 * `scroll={false}`), Return picks the highlighted top result, and dragging the list
 * dismisses the keyboard to see more.
 */
export function ClientSearch({
  onPick, trailing, placeholder, autoFocus = true, excludeIds, emptyHint, selectedId, header,
}: {
  onPick: (client: Client) => void;
  /** Per-row action (e.g. a "Start visit" button). Rows are tappable either way. */
  trailing?: (client: Client) => ReactNode;
  placeholder?: string;
  autoFocus?: boolean;
  excludeIds?: string[];
  /** Shown when a search finds nothing. */
  emptyHint?: string;
  selectedId?: string | null;
  /** Rendered above the results when the field is empty (e.g. recent clients). */
  header?: ReactNode;
}) {
  const tr = useT();
  const [query, setQuery] = useState('');
  const input = useRef<TextInput>(null);
  const q = useDebounced(query.trim());
  const active = q.length >= 2;
  const { data, isFetching } = useClients(active ? { q, limit: 25 } : { limit: 0 });
  const results = active ? (data?.clients ?? []).filter((c) => !excludeIds?.includes(c.id)) : [];
  const waiting = query.trim().length >= 2 && (q !== query.trim() || isFetching);

  return (
    <View className="flex-1">
      <View className="px-[20px] pt-[8px] pb-[10px]">
        <GlassPane radius={30} frost flat className="flex-row items-center gap-[12px] pl-[22px] pr-[10px] h-[60px]">
          <Search size={20} color={kitColors.icon} strokeWidth={1.6} />
          <TextInput
            ref={input}
            value={query}
            onChangeText={setQuery}
            placeholder={placeholder ?? tr('find.placeholder')}
            placeholderTextColor={kitColors.textTertiary}
            className="text-text-primary"
            style={{ flex: 1, fontSize: 17, paddingVertical: 0, height: '100%' }}
            autoFocus={autoFocus}
            autoCapitalize="words"
            autoCorrect={false}
            spellCheck={false}
            returnKeyType="search"
            enablesReturnKeyAutomatically
            blurOnSubmit={false}
            onSubmitEditing={() => { if (results[0]) onPick(results[0]); }}
            accessibilityLabel={tr('search.a11y')}
          />
          {query ? (
            <Pressable onPress={() => { setQuery(''); input.current?.focus(); }} hitSlop={8} accessibilityRole="button" accessibilityLabel={tr('search.clear')}
              className="w-[40px] h-[40px] rounded-full items-center justify-center bg-bg-elevated">
              <X size={18} color={kitColors.icon} strokeWidth={1.75} />
            </Pressable>
          ) : null}
        </GlassPane>
        {active && results.length > 0 ? (
          <Text className="text-body-sm text-text-tertiary mt-[8px] px-[8px]">
            {tr(results.length === 1 ? 'search.matchOne' : 'search.matchMany', { count: results.length })} · {waiting ? tr('search.searching') : tr('search.returnOpens')}
          </Text>
        ) : null}
      </View>

      <FlatList
        data={results}
        keyExtractor={(c) => c.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 16, gap: 10 }}
        renderItem={({ item }) => (
          <PressCard onPress={() => onPick(item)} accessibilityLabel={clientName(item)}>
            <GlassPane radius={26} frost flat className="flex-row items-center gap-[14px] pl-[16px] pr-[14px] py-[12px]"
              style={item.id === selectedId ? { borderWidth: 1, borderColor: kitColors.text } : undefined}>
              <Avatar size="sm" firstName={item.firstName ?? ''} lastName={item.lastName ?? ''} />
              <View className="flex-1">
                <Text className="text-body-lg text-text-primary" numberOfLines={1}>{clientName(item)}</Text>
                {item.email || item.phone ? <Text className="text-body-sm text-text-secondary" numberOfLines={1}>{[item.email, item.phone ? formatPhone(item.phone) : null].filter(Boolean).join(' · ')}</Text> : null}
              </View>
              {trailing?.(item)}
            </GlassPane>
          </PressCard>
        )}
        ListEmptyComponent={
          <View className="px-[8px] py-[8px]">
            {!active ? (header ?? <Text className="text-body-sm text-text-tertiary">{tr('search.typeMore')}</Text>)
              : waiting ? <Text className="text-body-sm text-text-tertiary">{tr('search.searchingLong')}</Text>
              : <Text className="text-body-sm text-text-tertiary">{emptyHint ?? tr('search.none', { q })}</Text>}
          </View>
        }
      />
    </View>
  );
}
