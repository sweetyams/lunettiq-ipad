import { View, Text, ScrollView, useWindowDimensions } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, type ReactNode } from 'react';
import { ArrowUpRight, Search } from 'lucide-react-native';
import { useUser } from '@clerk/clerk-expo';
import { useTodayAppointments } from '@/src/api/useAppointments';
import { useVisitActions } from '@/src/features/appointments/useVisitActions';
import { useOrders } from '@/src/api/useRxPipeline';
import { useSessionStore } from '@/src/features/session/useSessionStore';
import { Avatar } from '@/src/ui/Avatar';
import { Button, kitColors } from '@/src/ui/kit';
import { toast } from '@/src/ui/useToastStore';
import { useLayout } from '@/src/ui/layout';
import { Aura, GlassPane, PressCard, Rise, glass } from '@/src/ui/glass';
import { Grain } from '@/src/ui/glass/Grain';
import { useT, useLangStore } from '@/src/i18n';

/**
 * One way a visit begins: a tall card, its name at the foot. The lead card is lit (its own warm
 * light and grain, like a blurred photograph); the others are glass over the ground. One lit
 * card a screen: the mix reads as depth, two would fight.
 */
function Moment({ chip, title, sub, height, order, onPress, lead, children }: {
  chip: string; title: string; sub: string; height: number; order: number; onPress: () => void;
  /** The lead moment sets its title a size up. */
  lead?: boolean; children?: ReactNode;
}) {
  return (
    <Rise order={order} style={{ flex: 1 }}>
      <PressCard onPress={onPress} accessibilityLabel={`${title}. ${sub}`}>
        <GlassPane radius={40} frost className="p-[36px] justify-between" style={{ height }}>
          {lead ? <><Aura radius={40} tone="sand" /><Grain radius={40} opacity={0.35} /></> : null}
          <View className="flex-row items-start justify-between">
            <View className="flex-row items-center gap-[8px] h-[34px] px-[14px] rounded-full" style={{ backgroundColor: glass.chip }}>
              <Text className="text-body-sm font-medium text-text-primary">{chip}</Text>
            </View>
            <View className="w-[56px] h-[56px] rounded-full items-center justify-center border border-border-strong">
              <ArrowUpRight size={22} color={kitColors.text} strokeWidth={1.5} />
            </View>
          </View>
          <View className="gap-[10px]">
            <Text className={lead ? 'text-display-xxl text-text-primary' : 'text-display-xl text-text-primary'} style={{ fontWeight: '300' }}>{title}</Text>
            <Text className={`text-body-lg ${lead ? 'text-text-primary' : 'text-text-secondary'}`} style={lead ? { opacity: 0.8, maxWidth: 520 } : undefined}>{sub}</Text>
            {children}
          </View>
        </GlassPane>
      </PressCard>
    </Rise>
  );
}

/**
 * Home, floor side (doc 11): the three ways a visit begins, and nothing else.
 *  - Someone's here: new or returning, one flow (Find).
 *  - Start with frames: straight to the frames; the person is added later.
 *  - A pickup: the pairs that are ready, as frames.
 * The day's numbers, schedule and queues live on the Manage side.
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
  const hour = new Date().getHours();
  const greeting = tr(hour < 12 ? 'floor.goodMorning' : hour < 18 ? 'floor.goodAfternoon' : 'floor.goodEvening');
  const firstName = user?.firstName ?? '';
  const dateLabel = new Date().toLocaleDateString(lang === 'fr' ? 'fr-CA' : 'en-CA', { weekday: 'long', month: 'long', day: 'numeric' });
  const pickups = (orders ?? []).filter((o) => o.stage === 'ready_for_pickup').length;
  const next = [...(appointments ?? [])]
    .filter((a) => a.status === 'scheduled' || a.status === 'confirmed' || a.status === 'arrived')
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime())[0];

  // The cards own the screen: the lead takes the larger share, two share the row under it.
  const room = Math.max(560, height - 300 - (visitOpen ? 200 : 0) - (next ? 100 : 0));
  const tall = Math.round(room * 0.56);
  const short = Math.round(room * 0.44);
  const pad = layout.size === 'compact' ? 28 : 44;

  return (
    <View className="flex-1 bg-bg-page">
      <ScrollView className="flex-1" contentContainerStyle={{ paddingHorizontal: pad, paddingTop: 28, paddingBottom: 160, gap: 20 }} showsVerticalScrollIndicator={false}>
        {/* The greeting is a caption, not a headline: the cards are the screen. */}
        <Rise order={0} className="flex-row items-center gap-[10px] px-[8px]">
          <View className="w-[6px] h-[6px] rounded-full bg-success" />
          <Text className="text-body-md text-text-secondary" numberOfLines={1}>{dateLabel} · {greeting}{firstName ? `, ${firstName}` : ''}</Text>
        </Rise>

        {visitOpen ? (
          <Moment order={1} height={180} chip={tr('floor.mOpenChip')} title={tr('floor.mOpen', { name: activeName ?? tr('floor.client') })} sub={tr('floor.mOpenSub')}
            onPress={() => router.push(`/clients/${activeId}/session`)} />
        ) : null}

        <View className="flex-row">
          <Moment lead order={1} height={tall} chip={tr('floor.mHereChip')} title={tr('floor.mHere')} sub={tr('floor.mHereSub')}
            onPress={() => router.push('/clients')}>
            {/* The search itself, as the invitation. */}
            <View className="flex-row items-center gap-[14px] h-[64px] rounded-full bg-accent px-[26px] mt-[14px]">
              <Search size={20} color={kitColors.inverse} strokeWidth={1.75} />
              <Text className="text-body-xl text-accent-text">{tr('find.placeholder')}</Text>
            </View>
          </Moment>
        </View>
        <View className="flex-row gap-[20px]">
          <Moment order={2} height={short} chip={tr('floor.mFramesChip')} title={tr('floor.mFrames')} sub={tr('floor.mFramesSub')}
            onPress={() => router.push('/products')} />
          <Moment order={3} height={short} chip={tr('floor.mPickupChip')} title={tr('floor.mPickup')} sub={pickups ? tr('floor.mPickupSub', { count: pickups }) : tr('floor.mPickupNone')}
            onPress={() => router.push('/home/pickup')} />
        </View>

        {next ? (
          <Rise order={4}>
            <GlassPane radius={28} frost flat className="flex-row items-center gap-[16px] px-[24px] py-[16px]">
              <Avatar firstName={(next.clientName ?? '').split(' ')[0] ?? ''} lastName={(next.clientName ?? '').split(' ').slice(1).join(' ')} size="md" />
              <View className="flex-1">
                <Text className="text-body-sm text-text-secondary">
                  {tr('floor.nextUp')} · {new Date(next.startsAt).toLocaleTimeString(lang === 'fr' ? 'fr-CA' : 'en-CA', { hour: 'numeric', minute: '2-digit' })}
                </Text>
                <Text className="text-body-lg text-text-primary" numberOfLines={1}>{next.clientName ?? tr('floor.client')}</Text>
              </View>
              <Button label={tr('clients.startVisit')} onPress={() => {
                if (visitOpen) { toast.warning(tr('floor.visitOpenTitle'), tr('floor.visitOpenBody', { name: activeName ?? '' })); return; }
                startVisit(next);
              }} />
            </GlassPane>
          </Rise>
        ) : null}
      </ScrollView>
    </View>
  );
}
