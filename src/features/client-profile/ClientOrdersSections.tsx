/**
 * On the profile (power-up P3/P4, Dec 6):
 * - Rx orders: the client's glasses in progress, with stage and lateness; a tap opens the order.
 * - Purchases (staff only, it shows money): past orders from Foundry, Shopify and Square.
 */
import { useMemo, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { useClientOrders } from '@/src/api/useClients';
import { useOrders } from '@/src/api/useRxPipeline';
import { formatMoney, stageLabel, type OrderItem } from '@/src/api/ordersMapping';
import { OrderDetailSheet } from '@/src/features/orders/OrderDetailSheet';
import { Badge, Section, formatDate, kitColors } from '@/src/ui/kit';
import { useLangStore } from '@/src/i18n';
import { purchaseSummary, rxOrdersFor, sourceLabel, statusBadge } from './clientOrders';

const SHOWN = 5;

function RxRow({ o, fr, onPress, staff }: { o: OrderItem; fr: boolean; onPress: () => void; staff: boolean }) {
  const late = o.lateness === 'late' ? { tone: 'danger' as const, label: fr ? 'En retard' : 'Late' }
    : o.lateness === 'running_late' ? { tone: 'warning' as const, label: fr ? 'Retard proche' : 'Running late' } : null;
  const days = o.stage === 'done' ? null : fr ? `${o.daysInStage} j à cette étape` : `${o.daysInStage} ${o.daysInStage === 1 ? 'day' : 'days'} in this stage`;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${o.description}, ${stageLabel(o.stage, fr ? 'fr' : 'en')}`}
      className="flex-row items-center gap-[12px] px-[28px] min-h-[64px] py-[10px] active:bg-bg-subtle">
      <View className="flex-1 gap-[4px]">
        <Text className="text-body-md text-text-primary" numberOfLines={1}>{o.description}</Text>
        <View className="flex-row items-center gap-[8px] flex-wrap">
          <Badge tone={o.stage === 'ready_for_pickup' ? 'success' : o.stage === 'done' ? 'neutral' : 'info'} dot={o.stage !== 'done'}>{stageLabel(o.stage, fr ? 'fr' : 'en')}</Badge>
          {late ? <Badge tone={late.tone}>{late.label}</Badge> : null}
          <Text className="text-body-sm text-text-tertiary">{[days, formatDate(o.purchasedAt), staff && o.balanceCents > 0 && o.stage !== 'done' ? `${fr ? 'Solde' : 'Balance'} ${formatMoney(o.balanceCents)}` : null].filter(Boolean).join(' · ')}</Text>
        </View>
      </View>
      <ChevronRight size={18} color={kitColors.iconMuted} />
    </Pressable>
  );
}

/** The client's Rx orders. Foundry can't filter its list by client yet (ask F3): the list is filtered here. */
export function RxOrdersSection({ clientId, staff }: { clientId: string; staff: boolean }) {
  const fr = useLangStore((s) => s.uiLang) === 'fr';
  const { data: all, isLoading, error } = useOrders();
  const { open, done } = useMemo(() => rxOrdersFor(all ?? [], clientId), [all, clientId]);
  const [opened, setOpened] = useState<OrderItem | null>(null);
  const rows = [...open, ...done];
  return (
    <>
      <Section title={fr ? 'Commandes Rx' : 'Rx orders'} count={open.length || undefined} padded={rows.length === 0}>
        {isLoading ? <Text className="text-body-sm text-text-tertiary">{fr ? 'Chargement…' : 'Loading…'}</Text>
          : error ? <Text className="text-body-sm text-text-tertiary">{fr ? 'Impossible de charger les commandes.' : 'Couldn’t load orders. Check the connection.'}</Text>
          : rows.length === 0 ? <Text className="text-body-sm text-text-tertiary">{fr ? 'Aucune commande de lunettes.' : 'No glasses on order.'}</Text>
          : rows.map((o) => <RxRow key={o.id} o={o} fr={fr} staff={staff} onPress={() => setOpened(o)} />)}
      </Section>
      {opened ? <OrderDetailSheet order={opened} onClose={() => setOpened(null)} /> : null}
    </>
  );
}

/** Past purchases: a line of totals, then the latest orders. Totals only until Foundry sends line items (ask F5). */
export function PurchasesSection({ clientId }: { clientId: string }) {
  const fr = useLangStore((s) => s.uiLang) === 'fr';
  const { data, isLoading, error } = useClientOrders(clientId);
  const orders = useMemo(() => (Array.isArray(data) ? data : []), [data]);
  const summary = useMemo(() => purchaseSummary(orders), [orders]);
  const [all, setAll] = useState(false);
  const shown = all ? orders : orders.slice(0, SHOWN);
  const more = orders.length - SHOWN;
  return (
    <Section title={fr ? 'Achats' : 'Purchases'} count={orders.length || undefined} padded={orders.length === 0}
      action={more > 0 ? { label: all ? (fr ? 'Moins' : 'Show less') : (fr ? `Tout voir (${orders.length})` : `Show all ${orders.length}`), onPress: () => setAll((v) => !v) } : undefined}>
      {isLoading ? <Text className="text-body-sm text-text-tertiary">{fr ? 'Chargement…' : 'Loading…'}</Text>
        : error ? <Text className="text-body-sm text-text-tertiary">{fr ? 'Impossible de charger les achats.' : 'Couldn’t load purchases. Check the connection.'}</Text>
        : orders.length === 0 ? <Text className="text-body-sm text-text-tertiary">{fr ? 'Aucun achat enregistré.' : 'No purchases on file.'}</Text>
        : (
          <>
            <Text className="text-body-sm text-text-secondary px-[28px] pb-[6px]" style={{ fontVariant: ['tabular-nums'] }}>
              {fr
                ? `${summary.count} achat${summary.count === 1 ? '' : 's'} · ${formatMoney(summary.spentCents)}${summary.lastAt ? ` · dernier le ${formatDate(summary.lastAt)}` : ''}`
                : `${summary.count} ${summary.count === 1 ? 'purchase' : 'purchases'} · ${formatMoney(summary.spentCents)}${summary.lastAt ? ` · last ${formatDate(summary.lastAt)}` : ''}`}
            </Text>
            {shown.map((o) => {
              const badge = statusBadge(o.status);
              return (
                <View key={`${o.source}-${o.id}`} className="flex-row items-center gap-[12px] px-[28px] min-h-[52px]">
                  <View className="flex-1 gap-[2px]">
                    <View className="flex-row items-center gap-[8px]">
                      <Text className="text-body-md text-text-primary">{o.orderNumber ? `#${String(o.orderNumber).replace(/^#/, '')}` : sourceLabel(o.source)}</Text>
                      {badge ? <Badge tone={badge.tone}>{badge.label}</Badge> : null}
                    </View>
                    <Text className="text-body-sm text-text-tertiary">{[formatDate(o.createdAt), o.orderNumber ? sourceLabel(o.source) : null].filter(Boolean).join(' · ')}</Text>
                  </View>
                  {o.total != null ? <Text className="text-body-md text-text-secondary" style={{ fontVariant: ['tabular-nums'] }}>{formatMoney(o.total)}</Text> : null}
                </View>
              );
            })}
          </>
        )}
    </Section>
  );
}
