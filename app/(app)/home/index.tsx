import { View, Text, ScrollView, useWindowDimensions } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { ArrowUpRight } from 'lucide-react-native';
import { useUser } from '@clerk/clerk-expo';
import { useTodayAppointments } from '@/src/api/useAppointments';
import { useVisitActions } from '@/src/features/appointments/useVisitActions';
import { useOrders } from '@/src/api/useRxPipeline';
import { useQuickClient } from '@/src/features/clients/useQuickClient';
import { useSessionStore } from '@/src/features/session/useSessionStore';
import { useAppSide } from '@/src/features/floor/useAppSide';
import { Avatar } from '@/src/ui/Avatar';
import { Button, kitColors } from '@/src/ui/kit';
import { toast } from '@/src/ui/useToastStore';
import { useLayout } from '@/src/ui/layout';
import { GlassPane, PressCard, Rise } from '@/src/ui/glass';
import { useT, useLangStore } from '@/src/i18n';

/** One way a visit begins: a tall pane of glass over the drifting ground, its name at the foot. */
function Moment({ chip, title, sub, height, order, onPress }: {
  chip: string; title: string; sub: string; height: number; order: number; onPress: () => void;
}) {
  return (
    <Rise order={order} style={{ flex: 1 }}>
      <PressCard onPress={onPress} accessibilityLabel={`${title}. ${sub}`}>
        <GlassPane radius={36} frost className="p-[32px] justify-between" style={{ height }}>
          <View className="self-start flex-row items-center gap-[8px] h-[34px] px-[14px] rounded-full bg-bg-elevated">
            <Text className="text-body-sm font-medium text-text-primary">{chip}</Text>
          </View>
          <View className="flex-row items-end justify-between gap-[16px]">
            <View className="flex-1 gap-[8px]">
              <Text className="text-display-xl text-text-primary" style={{ fontWeight: '300' }}>{title}</Text>
              <Text className="text-body-lg text-text-secondary">{sub}</Text>
            </View>
            <View className="w-[56px] h-[56px] rounded-full items-center justify-center border border-border-strong">
              <ArrowUpRight size={22} color={kitColors.text} strokeWidth={1.5} />
            </View>
          </View>
        </GlassPane>
      </PressCard>
    </Rise>
  );
}

/**
 * Home, floor side (doc 11): the few ways a visit begins, and nothing else. The day's
 * numbers, schedule and queues live on the Manage side.
 */
export default function HomeScreen() {
  const layout = useLayout();
  const tr = useT();
  const lang = useLangStore((st) => st.uiLang);
  const router = useRouter();
  const { user } = useUser();
  const { height } = useWindowDimensions();
  const { data: orders } = useOrders();
  const { data: appointments } = useTodayAppointments();
  const { startVisit } = useVisitActions();
  const showQuickClient = useQuickClient((st) => st.show);
  const setSide = useAppSide((st) => st.setSide);
  const mode = useSessionStore((s) => s.mode);
  const activeId = useSessionStore((s) => s.activeClientId);
  const activeName = useSessionStore((s) => s.activeClientName);
  const queryClient = useQueryClient();

  useFocusEffect(
    useCallback(() => {
      for (const queryKey of [['appointments', 'today'], ['rx-pipeline']]) queryClient.invalidateQueries({ queryKey });
    }, [queryClient]),
  );

  const visitOpen = mode !== 'idle' && !!activeId;
  /** A new visit can't begin over an open one: say whose it is. */
  const begin = (fn: () => void) => () => {
    if (visitOpen) { toast.warning(tr('floor.visitOpenTitle'), tr('floor.visitOpenBody', { name: activeName ?? '' })); return; }
    fn();
  };

  const hour = new Date().getHours();
  const greeting = tr(hour < 12 ? 'floor.goodMorning' : hour < 18 ? 'floor.goodAfternoon' : 'floor.goodEvening');
  const firstName = user?.firstName ?? '';
  const dateLabel = new Date().toLocaleDateString(lang === 'fr' ? 'fr-CA' : 'en-CA', { weekday: 'long', month: 'long', day: 'numeric' });
  const pickups = (orders ?? []).filter((o) => o.stage === 'ready_for_pickup').length;
  const next = [...(appointments ?? [])]
    .filter((a) => a.status === 'scheduled' || a.status === 'confirmed' || a.status === 'arrived')
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())[0];

  // Two rows of moments fill the screen between the greeting and the tab bar.
  const room = Math.max(520, height - 470);
  const tall = Math.round(room * 0.56);
  const short = Math.round(room * 0.44);
  const pad = layout.size === 'compact' ? 28 : 44;

  return (
    <View className="flex-1 bg-bg-page">
      <ScrollView className="flex-1" contentContainerStyle={{ paddingHorizontal: pad, paddingTop: 44, paddingBottom: 160, gap: 20 }} showsVerticalScrollIndicator={false}>
        <Rise order={0} className="gap-[10px] pb-[16px]">
          <View className="flex-row items-center gap-[10px]">
            <View className="w-[6px] h-[6px] rounded-full bg-success" />
            <Text className="text-body-md text-text-secondary">{dateLabel}</Text>
          </View>
          <Text className="text-display-xxl text-text-primary" style={{ fontWeight: '200' }} numberOfLines={1}>
            {greeting}{firstName ? ', ' : ''}<Text style={{ fontWeight: '500' }}>{firstName}</Text>
          </Text>
          <Text className="text-body-xl text-text-secondary">{tr('floor.prompt')}</Text>
        </Rise>

        {visitOpen ? (
          <Moment order={1} height={220} chip={tr('floor.mOpenChip')} title={tr('floor.mOpen', { name: activeName ?? tr('floor.client') })} sub={tr('floor.mOpenSub')}
            onPress={() => router.push(`/clients/${activeId}/session`)} />
        ) : null}

        <View className="flex-row gap-[20px]">
          <Moment order={1} height={tall} chip={tr('floor.mNewChip')} title={tr('floor.mNew')} sub={tr('floor.mNewSub')}
            onPress={begin(() => showQuickClient({ startVisit: true }))} />
          <Moment order={2} height={tall} chip={tr('floor.mKnownChip')} title={tr('floor.mKnown')} sub={tr('floor.mKnownSub')}
            onPress={() => router.push('/clients')} />
        </View>
        <View className="flex-row gap-[20px]">
          <Moment order={3} height={short} chip={tr('floor.mFramesChip')} title={tr('floor.mFrames')} sub={tr('floor.mFramesSub')}
            onPress={begin(() => showQuickClient({ startVisit: true, anonymous: true }))} />
          <Moment order={4} height={short} chip={tr('floor.mPickupChip')} title={tr('floor.mPickup')} sub={pickups ? tr('floor.mPickupSub', { count: pickups }) : tr('floor.mPickupNone')}
            onPress={() => { setSide('manage'); router.push('/orders'); }} />
        </View>

        {next ? (
          <Rise order={5}>
            <GlassPane radius={28} frost flat className="flex-row items-center gap-[16px] px-[24px] py-[16px]">
              <Avatar firstName={(next.clientName ?? '').split(' ')[0] ?? ''} lastName={(next.clientName ?? '').split(' ').slice(1).join(' ')} size="md" />
              <View className="flex-1">
                <Text className="text-body-sm text-text-secondary">
                  {tr('floor.nextUp')} · {new Date(next.startsAt).toLocaleTimeString(lang === 'fr' ? 'fr-CA' : 'en-CA', { hour: 'numeric', minute: '2-digit' })}
                </Text>
                <Text className="text-body-lg text-text-primary" numberOfLines={1}>{next.clientName ?? tr('floor.client')}</Text>
              </View>
              <Button label={tr('clients.startVisit')} onPress={begin(() => startVisit(next))} />
            </GlassPane>
          </Rise>
        ) : null}
      </ScrollView>
    </View>
  );
}
