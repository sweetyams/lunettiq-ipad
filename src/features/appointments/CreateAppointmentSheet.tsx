import { useState, useMemo, useEffect } from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useQueries } from '@tanstack/react-query';
import { api } from '@/src/api/client';
import { useCreateAppointment, useAppointmentServices, useSchedulingStaff } from '@/src/api/useAppointments';
import { useClient } from '@/src/api/useClients';
import { ClientSearch } from '@/src/features/clients/ClientSearch';
import type { AppointmentService, CreateAppointmentPayload, TimeSlot } from '@/src/api/appointments.types';
import type { Client } from '@/src/api/clients.types';
import { Avatar } from '@/src/ui/Avatar';
import { toast } from '@/src/ui/useToastStore';
import { Sheet, Field, TextField, ChoiceChips, ListRow, Button, kitColors , staffFirstName } from '@/src/ui/kit';

interface CreateAppointmentSheetProps {
  visible: boolean;
  onClose: () => void;
  preselectedClientId?: string | null;
  preselectedDate?: string | null; // YYYY-MM-DD
  preselectedServiceType?: 'follow-up' | 'pickup' | null;
  followUpContext?: { previousSessionId?: string; suggestedNotes?: string } | null;
}

function serviceName(name: AppointmentService['name'] | string | unknown): string {
  if (typeof name === 'string') return name;
  if (name && typeof name === 'object' && 'en' in name) return (name as { en: string }).en;
  return 'Appointment';
}
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hm = (iso: string) => new Date(iso).toLocaleTimeString('en-CA', { hour: 'numeric', minute: '2-digit' });
const nameOf = (c: Pick<Client, 'firstName' | 'lastName' | 'email'>) => [c.firstName, c.lastName].filter(Boolean).join(' ') || c.email || 'No name yet';

/** Book an appointment on one page: service, client, with whom, day, time, notes. */
export function CreateAppointmentSheet({
  visible, onClose, preselectedClientId = null, preselectedDate = null, preselectedServiceType = null, followUpContext = null,
}: CreateAppointmentSheetProps) {
  const initialDate = () => {
    if (preselectedDate) return new Date(`${preselectedDate}T12:00:00`);
    const d = new Date();
    if (preselectedServiceType) d.setDate(d.getDate() + 14);
    return d;
  };
  const [service, setService] = useState<AppointmentService | null>(null);
  const [client, setClient] = useState<Client | null>(null);
  const [staffId, setStaffId] = useState<string | null>(null);
  const [date, setDate] = useState<Date>(initialDate);
  const [slot, setSlot] = useState<TimeSlot | null>(null);
  const [notes, setNotes] = useState(followUpContext?.suggestedNotes ?? '');
  // Picking a client takes over the sheet so results stay visible above the keyboard.
  const [picking, setPicking] = useState(false);

  const { data: services } = useAppointmentServices();
  const { data: staffList } = useSchedulingStaff();
  const { data: preselected } = useClient(preselectedClientId ?? '');
  const days = useMemo(() => Array.from({ length: 21 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d; }), []);
  // Open times for the next three weeks at once, so each day says how many it has and the
  // sheet can open on the first day with room. Same key as useAvailableSlots (shared cache).
  const fortnight = useQueries({
    queries: days.map((d) => {
      const params = { date: ymd(d), typeId: service?.id, staffId: staffId ?? undefined };
      return {
        queryKey: ['available-slots', params],
        queryFn: () => api.get<TimeSlot[]>('/api/scheduling/slots', { params: { date: params.date, ...(params.typeId ? { typeId: params.typeId } : {}), ...(params.staffId ? { staffId: params.staffId } : {}) } }),
        enabled: !!service,
        staleTime: 2 * 60 * 1000,
      };
    }),
  });
  const openTimes = (list: TimeSlot[] | undefined) => {
    const byStart = new Map<string, TimeSlot>();
    for (const s of list ?? []) if (s.available && !byStart.has(s.startsAt) && Date.parse(s.startsAt) > Date.now()) byStart.set(s.startsAt, s);
    return [...byStart.values()].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  };
  const openByDay = fortnight.map((q) => (q.data ? openTimes(q.data).length : null));
  const create = useCreateAppointment();

  // The client we were opened for (profile, end of visit).
  useEffect(() => {
    if (preselected && !client) setClient(preselected);
  }, [preselected, client]);

  // Follow-up / pickup bookings pick the matching service.
  useEffect(() => {
    if (!preselectedServiceType || service || !services?.length) return;
    const match = services.find((s) => serviceName(s.name).toLowerCase().includes(preselectedServiceType.replace('-', '')) || serviceName(s.name).toLowerCase().includes(preselectedServiceType));
    if (match) setService(match);
  }, [preselectedServiceType, services, service]);

  // With no service asked for, start on the first one: times show without a tap.
  useEffect(() => {
    if (service || preselectedServiceType || !services?.length) return;
    const first = services.find((s) => s.active !== false);
    if (first) setService(first);
  }, [services, service, preselectedServiceType]);

  const dayKey = ymd(date);
  const dayIndex = days.findIndex((d) => ymd(d) === dayKey);
  const dayQuery = dayIndex >= 0 ? fortnight[dayIndex] : undefined;
  const slotsLoading = !!dayQuery?.isLoading;
  const slotsFailed = !!dayQuery?.isError;
  // One chip per start time; "Anyone" takes the first free staff member.
  const times = openTimes(dayQuery?.data);

  // The day opened on has nothing left (late in the day, a day off): move to the first that has.
  const [dayTouched, setDayTouched] = useState(false);
  const firstOpen = openByDay.findIndex((n) => (n ?? 0) > 0);
  const settled = openByDay.slice(0, Math.max(dayIndex, 0) + 1).every((n) => n != null);
  useEffect(() => {
    if (dayTouched || preselectedDate || !settled || dayIndex < 0 || (openByDay[dayIndex] ?? 0) > 0 || firstOpen < 0) return;
    const next = days[firstOpen];
    if (next) { setDate(next); setSlot(null); }
  }, [dayTouched, preselectedDate, settled, dayIndex, firstOpen, openByDay, days]);

  const submit = () => {
    if (!service || !slot) return;
    const payload: CreateAppointmentPayload = {
      title: serviceName(service.name),
      customerId: client?.id ?? null,
      shopifyCustomerId: client?.id ?? null,
      staffId: staffId ?? slot.staffId ?? null,
      typeId: service.id,
      startsAt: slot.startsAt,
      endsAt: slot.endsAt,
      notes: notes.trim() || null,
      locationId: slot.locationId ?? null,
      source: 'tablet',
    };
    create.mutate(payload, {
      onSuccess: () => {
        toast.success('Booked', client?.email ? `Confirmation sent to ${client.email}` : client ? 'No email on file. Confirm with them directly.' : undefined);
        onClose();
      },
      onError: () => toast.error('Couldn’t book', 'That time may have just been taken. Pick another and try again.'),
    });
  };

  const staffName = staffList?.find((s) => s.id === (staffId ?? slot?.staffId))?.name;

  if (picking) {
    return (
      <Sheet visible={visible} onClose={() => setPicking(false)} title="Who is it for?" subtitle="Book appointment" fill scroll={false}>
        <ClientSearch onPick={(c) => { setClient(c); setPicking(false); }} />
      </Sheet>
    );
  }

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      wide
      title="Book appointment"
      subtitle={slot && service ? `${serviceName(service.name)} · ${date.toLocaleDateString('en-CA', { weekday: 'long', month: 'long', day: 'numeric' })} at ${hm(slot.startsAt)}${staffName ? ` with ${staffName}` : ''}` : 'Pick a service, then a time.'}
      primary={{ label: 'Book', onPress: submit, disabled: !service || !slot, loading: create.isPending }}
    >
      <View className="gap-[24px]">
        <Field label="Service" required>
          <ChoiceChips
            options={(services ?? []).filter((s) => s.active !== false).map((s) => ({ key: s.id, label: `${serviceName(s.name)} · ${s.durationMinutes} min` }))}
            value={service?.id ?? null}
            onChange={(id: string | null) => { setService(services?.find((s) => s.id === id) ?? null); setSlot(null); }}
          />
        </Field>

        <Field label="Client" hint={client ? undefined : 'Optional for a quick hold, but add them so they get a confirmation.'}>
          {client ? (
            <View className="border border-border rounded-md">
              <ListRow
                divider={false}
                leading={<Avatar size="sm" firstName={client.firstName ?? ''} lastName={client.lastName ?? ''} />}
                title={nameOf(client)}
                subtitle={client.email ?? undefined}
                trailing={preselectedClientId ? undefined : <Button label="Change" size="sm" variant="ghost" onPress={() => setClient(null)} />}
              />
            </View>
          ) : (
            <Button label="Find a client" variant="secondary" onPress={() => setPicking(true)} />
          )}
        </Field>

        {staffList?.length ? (
          <Field label="With">
            <ChoiceChips
              options={[{ key: 'any', label: 'Anyone available' }, ...staffList.map((s) => ({ key: s.id, label: s.name.includes('@') ? staffFirstName(s.name) : s.name }))]}
              value={staffId ?? 'any'}
              onChange={(k: string | null) => { setStaffId(!k || k === 'any' ? null : k); setSlot(null); }}
            />
          </Field>
        ) : null}

        <Field label="Day">
          <View className="flex-row items-center gap-[8px]">
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} className="flex-1">
              {days.map((d, i) => {
                const on = ymd(d) === dayKey;
                const open = openByDay[i];
                const none = open === 0;
                return (
                  <Pressable key={ymd(d)} onPress={() => { setDayTouched(true); setDate(d); setSlot(null); }} accessibilityRole="radio" accessibilityState={{ checked: on }}
                    accessibilityLabel={`${d.toLocaleDateString('en-CA', { weekday: 'long', month: 'long', day: 'numeric' })}${open != null ? `, ${open} open` : ''}`}>
                    <View className={`w-[72px] h-[80px] rounded-md border items-center justify-center ${on ? 'bg-accent border-accent' : 'bg-bg-page border-border'}`} style={none && !on ? { opacity: 0.45 } : undefined}>
                      <Text className={`text-body-sm ${on ? 'text-accent-text' : 'text-text-tertiary'}`}>{i === 0 ? 'Today' : d.toLocaleDateString('en-CA', { weekday: 'short' })}</Text>
                      <Text className={`text-heading-lg ${on ? 'text-accent-text' : 'text-text-primary'}`}>{d.getDate()}</Text>
                      <Text className={`text-body-sm ${on ? 'text-accent-text' : 'text-text-tertiary'}`} style={{ fontVariant: ['tabular-nums'] }}>{open == null ? ' ' : none ? 'Full' : `${open} open`}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </ScrollView>
            <DateTimePicker value={date} mode="date" display="compact" themeVariant="dark" minimumDate={new Date()} maximumDate={days[days.length - 1]} onChange={(_e, d) => { if (d) { setDayTouched(true); setDate(d); setSlot(null); } }} accentColor={kitColors.primary} />
          </View>
        </Field>

        <Field label={`Open times · ${date.toLocaleDateString('en-CA', { weekday: 'long', month: 'long', day: 'numeric' })}`} required hint={!service ? 'Pick a service first.' : undefined}>
          {service ? (
            slotsLoading ? (
              <Text className="text-body-sm text-text-tertiary">Finding free times…</Text>
            ) : slotsFailed ? (
              <Text className="text-body-sm text-warning">Couldn’t load the times. Check the connection and pick the day again.</Text>
            ) : dayIndex < 0 ? (
              <Text className="text-body-sm text-text-tertiary">Times are shown for the next three weeks. Pick one of those days.</Text>
            ) : times.length === 0 ? (
              <Text className="text-body-sm text-text-tertiary">Nothing free that day. Try another day{staffId ? ' or “Anyone available”' : ''}.</Text>
            ) : (
              <ChoiceChips
                options={times.map((t) => ({ key: t.startsAt, label: hm(t.startsAt) }))}
                value={slot?.startsAt ?? null}
                onChange={(k: string | null) => setSlot(times.find((t) => t.startsAt === k) ?? null)}
              />
            )
          ) : null}
        </Field>

        <TextField label="Notes" hint="Staff only." value={notes} onChangeText={setNotes} placeholder="e.g. Bring current glasses; wants sunglasses too" multiline />
      </View>
    </Sheet>
  );
}
