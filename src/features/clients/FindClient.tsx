/**
 * Who's here? (floor side, doc 11): one centred question and a search field, for new and
 * returning people alike. Before a word is typed it offers who is here today and who was
 * seen lately; typing finds them, or turns what was typed into someone new, in place.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, TextInput, ScrollView, Pressable, useWindowDimensions } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { Search, X, Play, UserPlus } from 'lucide-react-native';
import { useClients, useRecentClients } from '@/src/api/useClients';
import { useTodayAppointments } from '@/src/api/useAppointments';
import { useSessionStore } from '@/src/features/session/useSessionStore';
import { NewPerson } from './NewPerson';
import { Avatar } from '@/src/ui/Avatar';
import { Button, formatPhone, kitColors } from '@/src/ui/kit';
import { GlassPane, PressCard, Rise } from '@/src/ui/glass';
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
  /** Adding someone new happens here, in place of the results (no sheet). */
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState('');
  const [q, setQ] = useState('');
  // The keyboard is up whenever this screen is: it is a search first. The layout below is
  // sized for that (question and field at the top, results in the room above the keys).
  const input = useRef<TextInput>(null);
  useFocusEffect(useCallback(() => {
    if (adding) return;
    const timer = setTimeout(() => input.current?.focus(), 250);
    return () => clearTimeout(timer);
  }, [adding]));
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
          <GlassPane radius={28} frost flat className="flex-row items-center gap-[16px] pl-[20px] pr-[14px] py-[14px]">
            <Avatar firstName={f ?? ''} lastName={l.join(' ')} size="md" />
            <View className="flex-1">
              <Text className="text-body-lg text-text-primary" numberOfLines={1}>{p.name}</Text>
              {p.detail ? <Text className="text-body-sm text-text-secondary" numberOfLines={1}>{p.detail}</Text> : null}
            </View>
            <Button label={tr('clients.startVisit')} icon={Play} size="sm" onPress={() => start(p)} />
          </GlassPane>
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
      keyboardDismissMode="interactive"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ alignItems: 'center', paddingHorizontal: 28, paddingTop: Math.max(40, Math.round(height * 0.05)), paddingBottom: keyboard.visible ? keyboard.height + 24 : 180 }}
    >
      {adding ? <NewPerson query={text} onBack={() => setAdding(false)} /> : (
      <View className="w-full gap-[22px]" style={{ maxWidth: 680 }}>
        <Rise order={0} className="items-center gap-[12px]">
          <Text className="text-display-xl text-text-primary text-center" style={{ fontWeight: '300' }}>
            {tr('find.askLead')} <Text style={{ fontWeight: '500' }}>{tr('find.askFact')}</Text>
          </Text>
          <Text className="text-body-lg text-text-secondary text-center">{tr('find.askHint')}</Text>
        </Rise>

        <Rise order={1}>
          <GlassPane radius={36} frost className="flex-row items-center gap-[14px] pl-[28px] pr-[14px] h-[72px]">
            <Search size={22} color={kitColors.icon} strokeWidth={1.6} />
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder={tr('find.placeholder')}
              placeholderTextColor={kitColors.textTertiary}
              ref={input}
              className="text-text-primary"
              style={{ flex: 1, fontSize: 18, paddingVertical: 0, height: '100%' }}
              autoCapitalize="words"
              autoCorrect={false}
              returnKeyType="search"
              onSubmitEditing={() => { const first = results[0]; if (first) router.push(`/clients/${first.id}`); else if (q) setAdding(true); }}
              accessibilityLabel={tr('find.eyebrow')}
            />
            {text ? (
              <Pressable onPress={() => setText('')} accessibilityRole="button" accessibilityLabel={tr('find.clear')} hitSlop={8}
                className="w-[44px] h-[44px] rounded-full items-center justify-center bg-bg-elevated">
                <X size={18} color={kitColors.icon} strokeWidth={1.75} />
              </Pressable>
            ) : null}
          </GlassPane>
        </Rise>

        {q ? (
          <View className="gap-[10px]">
            {results.map(row)}
            {!results.length && isFetching ? <Text className="text-body-lg text-text-secondary text-center">{tr('find.searching')}</Text> : null}
            {/* New and returning are one flow: what was typed becomes the new person. */}
            {!isFetching || results.length ? (
              <PressCard onPress={() => setAdding(true)} accessibilityLabel={tr('find.addTyped', { q: text.trim() })}>
                <View className="flex-row items-center gap-[16px] rounded-[28px] pl-[20px] pr-[20px] py-[14px] border border-border-strong">
                  <View className="w-[44px] h-[44px] rounded-full items-center justify-center bg-bg-elevated"><UserPlus size={20} color={kitColors.text} strokeWidth={1.6} /></View>
                  <View className="flex-1">
                    <Text className="text-body-lg text-text-primary" numberOfLines={1}>{tr('find.addTyped', { q: text.trim() })}</Text>
                    <Text className="text-body-sm text-text-secondary">{results.length ? tr('find.addTypedSome') : tr('find.addTypedNone')}</Text>
                  </View>
                </View>
              </PressCard>
            ) : null}
          </View>
        ) : (
          <>
            {group(tr('find.hereToday'), today)}
            {group(tr('find.lately'), lately)}
            <View className="pt-[8px]" style={{ alignSelf: 'center' }}>
              <Button label={tr('find.someoneNew')} icon={UserPlus} onPress={() => setAdding(true)} />
            </View>
          </>
        )}
      </View>
      )}
    </ScrollView>
  );
}
