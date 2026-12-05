/**
 * Floor as a funnel (gap checklist, Home): four big starts (start a visit, find a
 * client, open a profile, new client), today's status (late orders first), and the
 * store traffic counter. Every tile is one tap to the work.
 */
import { useMemo, useState, type ComponentType } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowRight, ArrowUpRight, DoorOpen, Search, UserRound, UserPlus, Minus, Plus, type LucideProps } from 'lucide-react-native';
import { PressCard, Rise } from '@/src/ui/glass';
import { useLayout } from '@/src/ui/layout';
import { Badge, ListRow, Section, Sheet, StatusDot, elevation, kitColors, type StatusDotTone } from '@/src/ui/kit';
import { Avatar } from '@/src/ui/Avatar';
import { useT } from '@/src/i18n';
import { useOrders } from '@/src/api/useRxPipeline';
import { lateOrders } from '@/src/api/ordersMapping';
import { useFollowUps } from '@/src/api/useHotLeads';
import { useRxApprovalSummary } from '@/src/api/useRxApprovals';
import { useRecentClients } from '@/src/api/useClients';
import { useTodayAppointments } from '@/src/api/useAppointments';
import { usePermissions } from '@/src/features/auth/usePermissions';
import { usePrivacyStore } from '@/src/features/privacy/PrivacyModeProvider';
import { useQuickClient } from '@/src/features/clients/useQuickClient';
import { WalkInSheet } from '@/src/features/appointments/WalkInButton';
import { useEffectiveLocationId } from '@/src/features/tenant/useDeviceLocationStore';
import { RX_REMINDER_DAY } from '@/src/features/orders/leadTime';
import { useWalkInCounter, dayKey } from './useWalkInCounter';

/** One of the three quieter starts: a slim glass card, icon left, title and hint. */
function Tile({ icon: Icon, title, hint, onPress }: { icon: ComponentType<LucideProps>; title: string; hint: string; onPress: () => void }) {
  return (
    <PressCard onPress={onPress} accessibilityLabel={`${title}. ${hint}`} className="flex-1">
      <View className="flex-1 flex-row items-center gap-[18px] rounded-[32px] px-[24px] py-[18px] min-h-[96px] bg-bg-surface border border-rim" style={elevation.raised}>
        <View className="w-[52px] h-[52px] rounded-full items-center justify-center bg-bg-elevated border border-rim">
          <Icon size={22} color={kitColors.text} strokeWidth={1.5} />
        </View>
        <View className="flex-1 gap-[2px]">
          <Text className="text-heading-xl text-text-primary" numberOfLines={1}>{title}</Text>
          <Text className="text-body-sm text-text-tertiary" numberOfLines={1}>{hint}</Text>
        </View>
        <ArrowUpRight size={20} color={kitColors.iconMuted} strokeWidth={1.5} />
      </View>
    </PressCard>
  );
}

/**
 * The main start, as a stack: the card in front, two fainter glass layers peeking out
 * below it (the visits still to come), and a white round arrow to go.
 */
function HeroStack({ title, hint, onPress }: { title: string; hint: string; onPress: () => void }) {
  return (
    <PressCard onPress={onPress} accessibilityLabel={`${title}. ${hint}`} className="flex-1" style={{ paddingBottom: 28 }}>
      {/* Glass is see-through, so the layers only exist below the front card. */}
      <View pointerEvents="none" className="absolute left-[44px] right-[44px] bottom-0 h-[14px] rounded-b-[28px] bg-white/[0.05] border border-t-0 border-rim" />
      <View pointerEvents="none" className="absolute left-[22px] right-[22px] bottom-[14px] h-[14px] rounded-b-[32px] bg-white/[0.09] border border-t-0 border-rim" />
      <View className="flex-1 rounded-[36px] p-[32px] min-h-[300px] justify-between bg-white/[0.16] border border-rim overflow-hidden" style={elevation.float}>
        <View className="flex-row items-start justify-between">
          <View className="w-[56px] h-[56px] rounded-full items-center justify-center bg-white/15 border border-rim">
            <DoorOpen size={24} color={kitColors.text} strokeWidth={1.5} />
          </View>
          <Text className="text-caption-sm uppercase text-text-tertiary">Walk-in · Appointment</Text>
        </View>
        <View className="flex-row items-end justify-between gap-[24px]">
          <View className="flex-1 gap-[8px]">
            <Text className="text-display-xl text-text-primary">{title}</Text>
            <Text className="text-body-lg text-text-secondary">{hint}</Text>
          </View>
          <View className="w-[72px] h-[72px] rounded-full bg-accent items-center justify-center" style={elevation.raised}>
            <ArrowRight size={28} color={kitColors.inverse} strokeWidth={1.75} />
          </View>
        </View>
      </View>
    </PressCard>
  );
}

/** Today's and recent clients, one tap to their profile. */
function OpenProfileSheet({ onClose }: { onClose: () => void }) {
  const tr = useT();
  const router = useRouter();
  const { data: appts } = useTodayAppointments();
  const { data: recent } = useRecentClients();
  const rows = useMemo(() => {
    const seen = new Set<string>();
    const out: Array<{ id: string; name: string; detail: string }> = [];
    for (const a of appts ?? []) {
      if (!a.clientId || seen.has(a.clientId)) continue;
      seen.add(a.clientId);
      out.push({ id: a.clientId, name: a.clientName ?? tr('floor.client'), detail: `${new Date(a.startsAt).toLocaleTimeString('en-CA', { hour: 'numeric', minute: '2-digit' })} · ${a.type}` });
    }
    for (const c of recent?.clients ?? []) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      out.push({ id: c.id, name: [c.firstName, c.lastName].filter(Boolean).join(' ') || tr('floor.client'), detail: tr('floor.recentClients') });
    }
    return out;
  }, [appts, recent, tr]);
  return (
    <Sheet visible onClose={onClose} title={tr('floor.openAProfile')} subtitle={tr('floor.openAProfileHint')}>
      <View className="border border-rim bg-bg-surface rounded-[20px] overflow-hidden">
        {rows.length === 0 ? <Text className="p-[16px] text-body-sm text-text-tertiary">{tr('floor.noRecent')}</Text> : rows.map((r, i) => {
          const [f, ...l] = r.name.split(' ');
          return (
            <ListRow key={r.id} divider={i > 0} chevron
              leading={<Avatar firstName={f ?? ''} lastName={l.join(' ')} size="sm" />}
              title={r.name} subtitle={r.detail}
              onPress={() => { onClose(); router.push(`/clients/${r.id}`); }} />
          );
        })}
      </View>
    </Sheet>
  );
}

export function FunnelTiles() {
  const tr = useT();
  const router = useRouter();
  const layout = useLayout();
  const showQuickClient = useQuickClient((s) => s.show);
  const [walkIn, setWalkIn] = useState(false);
  const [profiles, setProfiles] = useState(false);
  const wide = layout.twoPane;
  return (
    <>
      <View style={{ flexDirection: wide ? 'row' : 'column', gap: 20, alignItems: 'stretch' }}>
        <Rise order={0} style={{ flex: wide ? 1.25 : undefined }}>
          <HeroStack title={tr('floor.startVisit')} hint={tr('floor.startVisitHint')} onPress={() => setWalkIn(true)} />
        </Rise>
        <View style={{ flex: 1, gap: 14, paddingBottom: wide ? 28 : 0 }}>
          <Rise order={1} className="flex-1"><Tile icon={Search} title={tr('floor.findClient2')} hint={tr('floor.findClientHint')} onPress={() => router.push('/clients')} /></Rise>
          <Rise order={2} className="flex-1"><Tile icon={UserRound} title={tr('floor.openAProfile')} hint={tr('floor.openAProfileHint')} onPress={() => setProfiles(true)} /></Rise>
          <Rise order={3} className="flex-1"><Tile icon={UserPlus} title={tr('floor.newClient')} hint={tr('floor.newClientHint')} onPress={() => showQuickClient()} /></Rise>
        </View>
      </View>
      <WalkInSheet visible={walkIn} onClose={() => setWalkIn(false)} />
      {profiles ? <OpenProfileSheet onClose={() => setProfiles(false)} /> : null}
    </>
  );
}

/** The daily status view: late orders first, then what needs a hand today. */
export function TodayStatus() {
  const tr = useT();
  const router = useRouter();
  const privacy = usePrivacyStore((s) => s.mode);
  const { data: orders } = useOrders();
  const { data: followUps } = useFollowUps();
  const { data: approvals } = useRxApprovalSummary();
  const { hasAny } = usePermissions();
  const canReview = hasAny('org:rx:verify', 'org:rx:sign_off');
  const open = useMemo(() => (orders ?? []).filter((o) => o.stage !== 'done'), [orders]);
  const late = useMemo(() => lateOrders(open), [open]);
  if (privacy === 'client') return null;

  const waiting = open.filter((o) => o.stage === 'awaiting_rx');
  const toRemind = waiting.filter((o) => o.daysInStage >= RX_REMINDER_DAY).length;
  const pickups = open.filter((o) => o.stage === 'ready_for_pickup').length;
  const calls = (followUps ?? []).filter((f) => f.due === 'call_now' || f.due === 'last_chance').length;

  const rows: Array<{ key: string; tone: StatusDotTone; label: string; detail?: string; count: number; route: string }> = [
    { key: 'late', tone: late.length ? 'danger' : 'success', label: late.length ? tr('floor.late') : tr('floor.lateNone'), detail: late.slice(0, 3).map((o) => o.clientName).join(', ') || undefined, count: late.length, route: '/orders?filter=late' },
    { key: 'pickup', tone: 'success', label: tr('floor.pickups'), count: pickups, route: '/orders?filter=ready_for_pickup' },
    { key: 'rx', tone: toRemind ? 'warning' : 'muted', label: tr('floor.waitingRx'), detail: toRemind ? tr('floor.remindDue', { count: toRemind }) : undefined, count: waiting.length, route: '/orders?filter=awaiting_rx' },
    { key: 'calls', tone: calls ? 'warning' : 'muted', label: tr('floor.followUps'), count: calls, route: '/follow-ups' },
  ];
  if (canReview) rows.push({ key: 'approvals', tone: 'info', label: tr('floor.approvals'), count: approvals?.submitted ?? 0, route: '/review' });

  return (
    <Section title={tr('floor.status')} padded={false}>
      {rows.map((r, i) => (
        <ListRow
          key={r.key}
          divider={i > 0}
          chevron
          leading={<StatusDot tone={r.tone} />}
          title={r.label}
          subtitle={r.detail}
          trailing={r.key === 'late' && !r.count ? null : r.key === 'late' ? <Badge tone="danger" pill>{String(r.count)}</Badge> : <Text className="text-heading-lg font-normal text-text-primary" style={{ fontVariant: ['tabular-nums'] }}>{r.count}</Text>}
          onPress={() => router.push(r.route as never)}
        />
      ))}
    </Section>
  );
}

/** Store traffic: one big tap per person in; helped comes from visits started. */
export function TrafficCounter() {
  const tr = useT();
  const location = useEffectiveLocationId();
  const key = dayKey(location);
  const day = useWalkInCounter((s) => s.days[key]);
  const { tapIn, undo } = useWalkInCounter();
  const privacy = usePrivacyStore((s) => s.mode);
  if (privacy === 'client') return null;
  const cameIn = day?.cameIn ?? 0;
  const helped = day?.helped ?? 0;
  return (
    <Section title={tr('floor.traffic')}>
      <View className="flex-row items-center gap-[16px]">
        <Pressable onPress={() => tapIn(key)} accessibilityRole="button" accessibilityLabel={`${tr('floor.tapIn')}. ${tr('floor.cameIn')} ${cameIn}`}
          className="flex-1 flex-row items-center gap-[12px] rounded-full border border-rim bg-bg-elevated pl-[10px] pr-[20px] min-h-[68px] active:bg-bg-solid">
          <View className="w-[48px] h-[48px] rounded-full bg-accent items-center justify-center"><Plus size={22} color={kitColors.inverse} /></View>
          <View>
            <Text className="text-display-sm text-text-primary" style={{ fontVariant: ['tabular-nums'] }}>{cameIn}</Text>
            <Text className="text-body-sm text-text-tertiary">{tr('floor.cameIn')}</Text>
          </View>
        </Pressable>
        <View className="items-center min-w-[72px]">
          <Text className="text-display-sm text-text-primary" style={{ fontVariant: ['tabular-nums'] }}>{helped}</Text>
          <Text className="text-body-sm text-text-tertiary">{tr('floor.helped')}</Text>
        </View>
        <Pressable onPress={() => undo(key)} disabled={!cameIn} accessibilityRole="button" accessibilityLabel={tr('floor.undo')} hitSlop={8}
          className={`w-[44px] h-[44px] rounded-full border border-rim bg-bg-elevated items-center justify-center ${cameIn ? '' : 'opacity-40'}`}>
          <Minus size={18} color={kitColors.icon} />
        </Pressable>
      </View>
      <Text className="text-body-sm text-text-tertiary mt-[10px]">{tr('floor.trafficHint')}</Text>
    </Section>
  );
}
