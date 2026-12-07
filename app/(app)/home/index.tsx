import { View, Text, Pressable } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState, type ReactNode } from 'react';
import { ArrowUpRight, X } from 'lucide-react-native';
import { EndSessionSheet } from '@/src/features/session/EndSessionSheet';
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
import { useQuickClient } from '@/src/features/clients/useQuickClient';
import { TrafficPill } from '@/src/features/floor/FloorFunnel';

/**
 * One way a visit begins: a tall card, its name at the foot. The lead card is lit (its own warm
 * light and grain, like a blurred photograph); the others are glass over the ground. One lit
 * card a screen: the mix reads as depth, two would fight.
 */
function Moment({ chip, title, sub, height, order, onPress, lead, compact, children, onDismiss, dismissLabel }: {
  /** A small X beside the arrow (ending the open visit from here). */
  onDismiss?: () => void; dismissLabel?: string;
  /** A fixed height for the tall cards; leave out and the card is as tall as its words. */
  chip: string; title: string; sub: string; height?: number; order: number; onPress: () => void;
  /** Narrow iPads: tighter padding, a smaller arrow. */
  compact?: boolean;
  /** The lead moment sets its title a size up. */
  lead?: boolean; children?: ReactNode;
}) {
  // Short cards (landscape, a visit open) tighten: less padding, a smaller title, one line under it.
  const tight = !!height && height < 290;
  const small = compact || tight;
  return (
    <Rise order={order} style={{ flex: 1 }}>
      <PressCard onPress={onPress} accessibilityLabel={`${title}. ${sub}`}>
        <GlassPane radius={small ? 32 : 40} frost className="justify-between" style={{ height, padding: tight ? 20 : compact ? 24 : 36, gap: height ? undefined : compact ? 16 : 20 }}>
          {lead ? <><Aura radius={small ? 32 : 40} tone="sky" /><Grain radius={small ? 32 : 40} opacity={0.35} /></> : null}
          {/* A short lead card keeps its title and buttons only: they are the ways in. */}
          {tight && lead ? null : <View className="flex-row items-start justify-between">
            <View className="flex-row items-center gap-[8px] h-[34px] px-[14px] rounded-full" style={{ backgroundColor: glass.chip }}>
              <Text className="text-body-sm font-medium text-text-primary">{chip}</Text>
            </View>
            <View className="flex-row items-center gap-[10px]">
              {onDismiss ? (
                <Pressable onPress={onDismiss} hitSlop={8} accessibilityRole="button" accessibilityLabel={dismissLabel} className="rounded-full items-center justify-center border border-border-strong" style={{ width: small ? 44 : 56, height: small ? 44 : 56 }}>
                  <X size={small ? 18 : 22} color={kitColors.text} strokeWidth={1.5} />
                </Pressable>
              ) : null}
              <View className="rounded-full items-center justify-center border border-border-strong" style={{ width: small ? 44 : 56, height: small ? 44 : 56 }}>
                <ArrowUpRight size={small ? 18 : 22} color={kitColors.text} strokeWidth={1.5} />
              </View>
            </View>
          </View>}
          <View className={tight ? 'gap-[6px]' : 'gap-[10px]'}>
            <Text className={tight ? (lead ? 'text-display-lg text-text-primary' : 'text-display-md text-text-primary') : lead ? 'text-display-xxl text-text-primary' : 'text-display-xl text-text-primary'} style={{ fontWeight: '300' }} numberOfLines={tight ? 1 : lead ? 2 : 3} adjustsFontSizeToFit minimumFontScale={0.8}>{title}</Text>
            {tight && lead ? null : <Text className={`${tight ? 'text-body-md' : 'text-body-lg'} ${lead ? 'text-text-primary' : 'text-text-secondary'}`} style={lead ? { opacity: 0.8, maxWidth: 520 } : undefined} numberOfLines={tight ? 1 : 2}>{sub}</Text>}
            {children}
          </View>
        </GlassPane>
      </PressCard>
    </Rise>
  );
}

/**
 * Home, floor side (doc 11): the ways a visit begins, and nothing else.
 *  - Someone's here: find them, see who's booked, or someone new (each a button).
 *  - Start with frames: straight to the frames; the person is added later.
 *  - Ask a few questions: a visit that opens on the lifestyle questions (owner notes, Dec 6).
 *  - A pickup: the pairs that are ready, as frames.
 * The people counter sits top right (tap + per walk-in).
 * The day's numbers, schedule and queues live on the Manage side.
 */
export default function HomeScreen() {
  const layout = useLayout();
  const tr = useT();
  const lang = useLangStore((st) => st.uiLang);
  const router = useRouter();
  const { user } = useUser();
  const { data: orders } = useOrders();
  const { data: appointments } = useTodayAppointments();
  const { startVisit } = useVisitActions();
  const mode = useSessionStore((s) => s.mode);
  const activeId = useSessionStore((s) => s.activeClientId);
  const activeName = useSessionStore((s) => s.activeClientName);
  const queryClient = useQueryClient();
  const [ending, setEnding] = useState(false);
  const quickClient = useQuickClient((s) => s.show);
  const busy = () => { toast.warning(tr('floor.visitOpenTitle'), tr('floor.visitOpenBody', { name: activeName ?? '' })); };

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

  const compact = layout.size === 'compact';
  // The cards own the screen and all four fit on it without scrolling (owner, Dec 6): they share whatever height is
  // left under the greeting (and the open visit / next-up rows), measured, the lead taking the larger share.
  const [cardsH, setCardsH] = useState(0);
  const wide = layout.width >= 1100;
  const minCard = 150;
  const tall = Math.max(minCard, Math.round((cardsH - (compact ? 14 : 20)) * 0.54));
  const short = Math.max(minCard, Math.round((cardsH - (compact ? 14 : 20)) * 0.46));
  const pad = compact ? 24 : 44;
  const gap = compact ? 14 : 20;

  return (
    <View className="flex-1 bg-bg-page">
      {/* No scrolling: everything sits on one screen, and the cards share the height that's left (measured). */}
      <View className="flex-1" style={{ paddingHorizontal: pad, paddingTop: compact ? 16 : 28, paddingBottom: compact ? 110 : 130, gap }}>
        {/* The greeting is a caption, not a headline: the cards are the screen. */}
        <Rise order={0} className="flex-row items-center gap-[10px] px-[8px]">
          <View className="w-[6px] h-[6px] rounded-full bg-success" />
          <Text className="flex-1 text-body-md text-text-secondary" numberOfLines={1}>{dateLabel} · {greeting}{firstName ? `, ${firstName}` : ''}</Text>
          <TrafficPill />
        </Rise>

        {/* The open visit is a slim bar, so the four ways in still fit on the screen under it. */}
        {visitOpen ? (
          <Rise order={1}>
            <Pressable onPress={() => router.push(`/clients/${activeId}/session`)} accessibilityRole="button" accessibilityLabel={tr('floor.mOpen', { name: activeName ?? tr('floor.client') })}>
              <GlassPane radius={28} frost flat className="flex-row items-center gap-[16px] px-[24px] py-[14px]">
                <View className="h-[30px] px-[12px] rounded-full justify-center" style={{ backgroundColor: glass.chip }}>
                  <Text className="text-body-sm font-medium text-text-primary">{tr('floor.mOpenChip')}</Text>
                </View>
                <Text className="flex-1 text-heading-md text-text-primary" numberOfLines={1}>{tr('floor.mOpen', { name: activeName ?? tr('floor.client') })}</Text>
                <Pressable onPress={() => setEnding(true)} hitSlop={8} accessibilityRole="button" accessibilityLabel={tr('floor.mOpenEnd', { name: activeName ?? tr('floor.client') })}
                  className="w-[44px] h-[44px] rounded-full items-center justify-center border border-border-strong">
                  <X size={18} color={kitColors.text} strokeWidth={1.5} />
                </Pressable>
                <View className="w-[44px] h-[44px] rounded-full items-center justify-center border border-border-strong">
                  <ArrowUpRight size={18} color={kitColors.text} strokeWidth={1.5} />
                </View>
              </GlassPane>
            </Pressable>
          </Rise>
        ) : null}

        <View style={{ flex: 1, gap }} onLayout={(e) => setCardsH(e.nativeEvent.layout.height)}>
          <View className="flex-row" style={{ gap }}>
            <Moment lead order={1} compact={compact} height={tall} chip={tr('floor.mHereChip')} title={tr('floor.mHere')} sub={tr('floor.mHereSub')}
              onPress={() => router.push('/clients')}>
              {/* Three ways in, each its own button: Someone new opens the new-client sheet and starts the visit. */}
              <View className={`flex-row flex-wrap gap-[8px] ${tall < 290 ? "mt-[4px]" : "mt-[14px]"}`}>
                {([
                  [tr('floor.mHereFind'), () => router.push('/clients')],
                  [tr('floor.mHereToday'), () => router.push('/appointments')],
                  [tr('floor.mHereNew'), () => (visitOpen ? busy() : quickClient({ startVisit: true }))],
                ] as const).map(([label, onPress], i) => (
                  <Pressable key={label} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
                    className={`h-[44px] px-[18px] rounded-full justify-center ${i === 2 ? 'bg-accent' : ''}`} style={i === 2 ? undefined : { backgroundColor: glass.chip }}>
                    <Text className={`text-body-md ${i === 2 ? 'font-medium text-text-inverse' : 'text-text-primary'}`}>{label}</Text>
                  </Pressable>
                ))}
              </View>
            </Moment>
            {wide ? null : <Moment order={2} compact={compact} height={tall} chip={tr('floor.mFramesChip')} title={tr('floor.mFrames')} sub={tr('floor.mFramesSub')}
              onPress={() => router.push('/products')} />}
          </View>
          {/* Frames first, the questions and pickups: three across on a wide iPad; two, then pickups, on a narrow one. */}
          {(() => {
            const frames = <Moment order={2} compact={compact} height={short} chip={tr('floor.mFramesChip')} title={tr('floor.mFrames')} sub={tr('floor.mFramesSub')}
              onPress={() => router.push('/products')} />;
            const ask = <Moment order={3} compact={compact} height={short} chip={tr('floor.mAskChip')} title={tr('floor.mAsk')} sub={tr('floor.mAskSub')}
              onPress={() => (visitOpen ? busy() : quickClient({ startVisit: true, anonymous: true, step: 'lifestyle' }))} />;
            const pickup = (h?: number) => <Moment order={4} compact={compact} height={h} chip={tr('floor.mPickupChip')} title={tr('floor.mPickup')} sub={pickups ? tr('floor.mPickupSub', { count: pickups }) : tr('floor.mPickupNone')}
              onPress={() => router.push('/home/pickup')} />;
            // Wide: the lead on its own row, the other three across under it. Narrow: two rows of two.
            return wide ? (
              <View className="flex-row" style={{ gap }}>{frames}{ask}{pickup(short)}</View>
            ) : (
              <View className="flex-row" style={{ gap }}>{ask}{pickup(short)}</View>
            );
          })()}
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
              <Button label={tr('clients.startVisit')} onPress={() => (visitOpen ? busy() : startVisit(next))} />
            </GlassPane>
          </Rise>
        ) : null}
      </View>
      <EndSessionSheet visible={ending} onDismiss={() => setEnding(false)} onComplete={() => setEnding(false)} />
    </View>
  );
}
