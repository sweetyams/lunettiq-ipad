import { View, Text, ScrollView, RefreshControl } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { Calendar } from 'lucide-react-native';
import { useTodayAppointments } from '@/src/api/useAppointments';
import { useVisitActions } from '@/src/features/appointments/useVisitActions';
import { AppointmentRow } from '@/src/features/floor/AppointmentRow';
import { HoldsSection } from '@/src/features/floor/FloorRail';
import { WhoIsWalkingIn, TodayStatus, TrafficCounter } from '@/src/features/floor/FloorFunnel';
import { useOrders } from '@/src/api/useRxPipeline';
import { lateOrders } from '@/src/api/ordersMapping';
import { useUser } from '@clerk/clerk-expo';
import { Button, Section, kitColors } from '@/src/ui/kit';
import { LoadingState } from '@/src/ui/LoadingState';
import { ErrorState } from '@/src/ui/ErrorState';
import { toast } from '@/src/ui/useToastStore';
import type { Appointment } from '@/src/api/appointments.types';
import { useLayout } from '@/src/ui/layout';
import { Rise } from '@/src/ui/glass';
import { useT, useLangStore } from '@/src/i18n';

export default function HomeScreen() {
  const layout = useLayout();
  const tr = useT();
  const lang = useLangStore((st) => st.uiLang);
  const router = useRouter();
  const { user } = useUser();
  const { data: orders } = useOrders();
  const [refreshing, setRefreshing] = useState(false);

  const {
    data: appointments,
    isLoading,
    error,
    refetch,
  } = useTodayAppointments();

  const { arrive, startVisit } = useVisitActions();
  const queryClient = useQueryClient();

  // Home is the floor's dashboard: refresh it every time staff come back to it,
  // so arrivals, holds and Rx changes made elsewhere show immediately.
  useFocusEffect(
    useCallback(() => {
      for (const queryKey of [['appointments', 'today'], ['inventory-holds'], ['rx-pipeline'], ['rx-approvals', 'summary'], ['hot-leads']]) {
        queryClient.invalidateQueries({ queryKey });
      }
    }, [queryClient]),
  );

  // Chronological day list; finished or missed visits sink to the bottom.
  const sortedAppointments = [...(appointments ?? [])].sort((a, b) => {
    const aDone = a.status === 'completed' || a.status === 'no_show' || a.status === 'cancelled';
    const bDone = b.status === 'completed' || b.status === 'no_show' || b.status === 'cancelled';
    if (aDone !== bDone) return aDone ? 1 : -1;
    return new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();
  });

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  const list = sortedAppointments;
  const upcoming = list.filter((a) => a.status === 'scheduled' || a.status === 'confirmed').length;
  const dateLabel = new Date().toLocaleDateString(lang === 'fr' ? 'fr-CA' : 'en-CA', { weekday: 'long', month: 'long', day: 'numeric' });

  // Network/auth errors fall back to the normal layout (offline-first); real errors show a retry.
  const isRecoverableError = !!error && error instanceof Error && (
    error.message.includes('Network request failed') ||
    error.message.includes('fetch') ||
    error.message.includes('Not authenticated') ||
    error.name === 'TypeError'
  );

  const hour = new Date().getHours();
  const greeting = tr(hour < 12 ? 'floor.goodMorning' : hour < 18 ? 'floor.goodAfternoon' : 'floor.goodEvening');
  const firstName = user?.firstName ?? '';
  const late = lateOrders((orders ?? []).filter((o) => o.stage !== 'done')).length;
  const pickups = (orders ?? []).filter((o) => o.stage === 'ready_for_pickup').length;
  const facts = [
    list.length ? tr(list.length === 1 ? 'floor.countOne' : 'floor.countMany', { count: list.length }) + (upcoming ? ` (${tr('floor.stillToCome', { count: upcoming })})` : '') : null,
    late ? tr('floor.factLate', { count: late }) : null,
    pickups ? tr('floor.factPickups', { count: pickups }) : null,
  ].filter(Boolean).join(' · ') || tr('floor.factNone');

  return (
    <View className="flex-1 bg-bg-page">
      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: layout.size === 'compact' ? 28 : 44, paddingTop: 36, paddingBottom: 160, gap: 28 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={kitColors.textTertiary} />}
        showsVerticalScrollIndicator={false}
      >
        {/* The day, as a headline: greeting in light, the facts underneath */}
        <Rise order={0} className="flex-row items-end justify-between gap-[24px] pb-[12px]">
          <View className="flex-1 gap-[10px]">
            <View className="flex-row items-center gap-[10px]">
              <View className="w-[6px] h-[6px] rounded-full bg-success" />
              <Text className="text-body-md text-text-secondary">{dateLabel}</Text>
            </View>
            <Text className="text-display-xxl text-text-primary" style={{ fontWeight: '200' }} numberOfLines={1}>
              {greeting}{firstName ? ', ' : ''}<Text style={{ fontWeight: '500' }}>{firstName}</Text>
            </Text>
            <Text className="text-body-xl text-text-secondary" numberOfLines={1}>{facts}</Text>
          </View>
          <Button label={tr('floor.schedule')} icon={Calendar} onPress={() => router.push('/appointments')} />
        </Rise>

        <View style={{ gap: 20, flexDirection: layout.twoPane ? 'row' : 'column', alignItems: layout.twoPane ? 'flex-start' : 'stretch' }}>
        {/* Lead: the question, then the day's appointments under it */}
        <View className={`gap-[20px] ${layout.twoPane ? 'flex-[3]' : ''}`}>
        <Rise order={1}><WhoIsWalkingIn /></Rise>
        <Rise order={2}>
          <Section title={tr('floor.appointments')} count={list.length} padded={false}>
            {isLoading ? (
              <LoadingState />
            ) : error && !isRecoverableError ? (
              <View className="p-[28px]"><ErrorState error="Couldn’t load today’s appointments" onRetry={refetch} /></View>
            ) : list.length === 0 ? (
              <View className="px-[28px] pb-[24px] pt-[4px] items-start gap-[16px]">
                <Text className="text-body-md text-text-secondary">{tr('floor.noneToday')}</Text>
                <Button label={tr('floor.findClient')} size="sm" onPress={() => router.push('/clients')} />
              </View>
            ) : (
              list.map((a, i) => (
                <AppointmentRow
                  key={a.id}
                  first={i === 0}
                  appointment={a}
                  onMarkArrived={() => arrive(a)}
                  onStartVisit={() => startVisit(a)}
                  onOpenVisit={() => startVisit(a)}
                  onPress={() => router.push(`/appointments?selected=${a.id}`)}
                  onOpenClient={(cid) => router.push(`/clients/${cid}`)}
                />
              ))
            )}
          </Section>
        </Rise>
        </View>

        {/* Rail */}
        <View className={`gap-[20px] ${layout.twoPane ? 'flex-[2]' : ''}`}>
          <Rise order={3}><TodayStatus /></Rise>
          <Rise order={4}><TrafficCounter /></Rise>
          <Rise order={5}><HoldsSection /></Rise>
        </View>
        </View>
      </ScrollView>
    </View>
  );
}
