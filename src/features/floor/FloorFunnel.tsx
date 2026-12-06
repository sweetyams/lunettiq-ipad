/**
 * Manage · Today's rail (doc 11): today's status (late orders first) and the store
 * traffic counter. The floor's starts are the moments on Home.
 */
import { useMemo } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { Minus, Plus } from 'lucide-react-native';
import { Badge, ListRow, Section, StatusDot, kitColors, type StatusDotTone } from '@/src/ui/kit';
import { useT } from '@/src/i18n';
import { useOrders } from '@/src/api/useRxPipeline';
import { lateOrders } from '@/src/api/ordersMapping';
import { useFollowUps } from '@/src/api/useHotLeads';
import { useRxApprovalSummary } from '@/src/api/useRxApprovals';
import { usePermissions } from '@/src/features/auth/usePermissions';
import { usePrivacyStore } from '@/src/features/privacy/PrivacyModeProvider';
import { useEffectiveLocationId } from '@/src/features/tenant/useDeviceLocationStore';
import { RX_REMINDER_DAY } from '@/src/features/orders/leadTime';
import { useWalkInCounter, dayKey } from './useWalkInCounter';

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

/**
 * The people counter, small, for the top right of Home (owner notes, Dec 6): tap + when anyone walks in;
 * hold to take one back. Visits started count as helped (HelpedCounterBridge).
 */
export function TrafficPill() {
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
    <Pressable onPress={() => tapIn(key)} onLongPress={() => cameIn && undo(key)} delayLongPress={450}
      accessibilityRole="button" accessibilityHint={tr('floor.pillHint')}
      accessibilityLabel={`${tr('floor.tapIn')}. ${tr('floor.cameIn')} ${cameIn}, ${tr('floor.helped')} ${helped}`}
      className="flex-row items-center gap-[10px] rounded-full border border-rim bg-bg-elevated pl-[6px] pr-[16px] min-h-[48px] active:bg-bg-solid">
      <View className="w-[36px] h-[36px] rounded-full bg-accent items-center justify-center"><Plus size={18} color={kitColors.inverse} /></View>
      <Text className="text-body-lg font-semibold text-text-primary" style={{ fontVariant: ['tabular-nums'] }}>{cameIn}</Text>
      <Text className="text-body-sm text-text-tertiary">{tr('floor.cameIn')} · {helped} {tr('floor.helped').toLowerCase()}</Text>
    </Pressable>
  );
}
