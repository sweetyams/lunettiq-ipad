/**
 * Find someone (floor side, doc 11): one centred question and a search field. Before a
 * word is typed it offers who is here today and who was seen lately; each person is one
 * tap to their story, or straight into a visit.
 */
import { useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, ScrollView, Pressable, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { Search, X, Play, UserPlus } from 'lucide-react-native';
import { useClients, useRecentClients } from '@/src/api/useClients';
import { useTodayAppointments } from '@/src/api/useAppointments';
import { useSessionStore } from '@/src/features/session/useSessionStore';
import { useQuickClient } from './useQuickClient';
import { Avatar } from '@/src/ui/Avatar';
import { Button, formatPhone, kitColors } from '@/src/ui/kit';
import { PressCard, Rise } from '@/src/ui/glass';
import { toast } from '@/src/ui/useToastStore';
import { useKeyboard } from '@/src/ui/layout';
import { useT, useLangStore } from '@/src/i18n';

interface Person { id: string; name: string; detail: string }

export function FindClient() {
  const tr = useT();
  const lang = useLangStore((st) => st.uiLang);
  const router = useRouter();
  const keyboard = useKeyboard();
  const { height } = useWindowDimensions();
  const showQuickClient = useQuickClient((st) => st.show);
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setQ(text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text]);

  const { data: found, isFetching } = useClients(q ? { q, limit: 12 } : { limit: 1 });
  const { data: appts } = useTodayAppointments();
  const { data: recent } = useRecentClients();

  const results: Person[] = useMemo(() => (q ? (found?.clients ?? []) : []).map((c) => ({
    id: c.id,
    name: [c.firstName, c.lastName].filter(Boolean).join(' ') || tr('clients.noName'),
    detail: [c.email, formatPhone(c.phone)].filter(Boolean).join(' · '),
  })), [q, found, tr]);

  const { today, lately } = useMemo(() => {
    const seen = new Set<string>();
    const t: Person[] = [];
    for (const a of appts ?? []) {
      if (!a.clientId || seen.has(a.clientId) || a.status === 'cancelled' || a.status === 'no_show') continue;
      seen.add(a.clientId);
      t.push({ id: a.clientId, name: a.clientName ?? tr('floor.client'), detail: new Date(a.startsAt).toLocaleTimeString(lang === 'fr' ? 'fr-CA' : 'en-CA', { hour: 'numeric', minute: '2-digit' }) });
    }
    const l: Person[] = [];
    for (const c of recent?.clients ?? []) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      l.push({ id: c.id, name: [c.firstName, c.lastName].filter(Boolean).join(' ') || tr('clients.noName'), detail: [c.email, formatPhone(c.phone)].filter(Boolean).join(' · ') });
    }
    return { today: t, lately: l };
  }, [appts, recent, tr, lang]);

  const start = (p: Person) => {
    const { mode, activeClientId, activeClientName, startSession } = useSessionStore.getState();
    if (mode !== 'idle' && activeClientId !== p.id) {
      toast.warning(tr('floor.visitOpenTitle'), tr('floor.visitOpenBody', { name: activeClientName ?? '' }));
      return;
    }
    startSession(p.id, p.name);
    router.push(`/clients/${p.id}/session`);
  };

  const row = (p: Person, i: number) => {
    const [f, ...l] = p.name.split(' ');
    return (
      <Rise key={p.id} order={Math.min(i, 6)}>
        <PressCard onPress={() => router.push(`/clients/${p.id}`)} accessibilityLabel={tr('find.openA11y', { name: p.name })}>
          <View className="flex-row items-center gap-[16px] bg-bg-surface rounded-[28px] pl-[20px] pr-[14px] py-[14px]">
            <Avatar firstName={f ?? ''} lastName={l.join(' ')} size="md" />
            <View className="flex-1">
              <Text className="text-body-lg text-text-primary" numberOfLines={1}>{p.name}</Text>
              {p.detail ? <Text className="text-body-sm text-text-secondary" numberOfLines={1}>{p.detail}</Text> : null}
            </View>
            <Button label={tr('clients.startVisit')} icon={Play} size="sm" onPress={() => start(p)} />
          </View>
        </PressCard>
      </Rise>
    );
  };

  const group = (label: string, people: Person[]) => people.length ? (
    <View className="gap-[10px]">
      <Text className="text-body-md text-text-secondary px-[8px]">{label}</Text>
      {people.map(row)}
    </View>
  ) : null;

  return (
    <ScrollView
      className="flex-1 bg-bg-page"
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ alignItems: 'center', paddingHorizontal: 28, paddingTop: keyboard.visible ? 56 : Math.round(height * 0.13), paddingBottom: keyboard.visible ? keyboard.height + 24 : 180 }}
    >
      <View className="w-full gap-[28px]" style={{ maxWidth: 680 }}>
        <Rise order={0} className="items-center gap-[12px]">
          <View className="flex-row items-center gap-[10px]">
            <View className="w-[6px] h-[6px] rounded-full bg-success" />
            <Text className="text-body-md text-text-secondary">{tr('find.eyebrow')}</Text>
          </View>
          <Text className="text-display-xl text-text-primary text-center" style={{ fontWeight: '300' }}>
            {tr('find.askLead')} <Text style={{ fontWeight: '500' }}>{tr('find.askFact')}</Text>
          </Text>
        </Rise>

        <Rise order={1}>
          <View className="flex-row items-center gap-[14px] bg-bg-elevated rounded-full pl-[28px] pr-[14px] h-[72px]">
            <Search size={22} color={kitColors.iconMuted} strokeWidth={1.6} />
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder={tr('clients.searchPlaceholder')}
              placeholderTextColor={kitColors.textTertiary}
              className="flex-1 text-body-xl text-text-primary"
              autoCapitalize="words"
              autoCorrect={false}
              returnKeyType="search"
              onSubmitEditing={() => { const first = results[0]; if (first) router.push(`/clients/${first.id}`); }}
              accessibilityLabel={tr('find.eyebrow')}
            />
            {text ? (
              <Pressable onPress={() => setText('')} accessibilityRole="button" accessibilityLabel={tr('find.clear')} hitSlop={8}
                className="w-[44px] h-[44px] rounded-full items-center justify-center bg-bg-elevated">
                <X size={18} color={kitColors.icon} strokeWidth={1.75} />
              </Pressable>
            ) : null}
          </View>
        </Rise>

        {q ? (
          results.length ? <View className="gap-[10px]">{results.map(row)}</View> : (
            <Text className="text-body-lg text-text-secondary text-center">{isFetching ? tr('find.searching') : tr('find.none', { q })}</Text>
          )
        ) : (
          <>
            {group(tr('find.hereToday'), today)}
            {group(tr('find.lately'), lately)}
          </>
        )}

        <View className="flex-row items-center justify-center gap-[14px] pt-[8px]">
          <Text className="text-body-md text-text-secondary">{tr('find.notHere')}</Text>
          <Button label={tr('find.addThem')} icon={UserPlus} size="sm" onPress={() => showQuickClient({ startVisit: true })} />
        </View>
      </View>
    </ScrollView>
  );
}
