/**
 * Follow-ups on the profile (power-up P8, staff only): the client's open Foundry tasks, done or snoozed
 * with one tap, and a short sheet to add one for yourself. Foundry's daily 9am job reminds whoever has it.
 */
import { useMemo, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { Check } from 'lucide-react-native';
import { useCompleteTask, useCreateTask, useOpenTasks, useSnoozeTask } from '@/src/api/useStaffTasks';
import { useStaffProfile } from '@/src/features/auth/useStaffProfile';
import { Badge, ChoiceChips, Field, Section, Sheet, TextField, formatDate, kitColors } from '@/src/ui/kit';
import { toast } from '@/src/ui/useToastStore';
import { dueAtFor, snoozeUntil, tasksFor, type ClientTask, type DueChoice } from './clientTasks';

const STATE_BADGE: Record<ClientTask['state'], { label: string; tone: 'danger' | 'warning' | 'neutral' | 'info' } | null> = {
  overdue: { label: 'Overdue', tone: 'danger' },
  today: { label: 'Today', tone: 'warning' },
  later: null,
  snoozed: { label: 'Snoozed', tone: 'neutral' },
};

const DUE_OPTIONS: ReadonlyArray<{ key: DueChoice; label: string }> = [
  { key: 'tomorrow', label: 'Tomorrow' },
  { key: 'week', label: 'In a week' },
  { key: 'month', label: 'In a month' },
  { key: 'quarter', label: 'In 3 months' },
];

const QUICK = ['Call when the glasses are in', 'Check in on the new lenses', 'Remind about the eye exam', 'Send frame ideas'] as const;

function TaskRow({ t, canWrite }: { t: ClientTask; canWrite: boolean }) {
  const complete = useCompleteTask();
  const snooze = useSnoozeTask();
  const badge = STATE_BADGE[t.state];
  const done = () => complete.mutate(t.id, {
    onSuccess: () => toast.success('Follow-up done', t.title),
    onError: () => toast.error('Couldn’t mark it done', 'Check the connection and try again.'),
  });
  const later = () => snooze.mutate({ id: t.id, until: snoozeUntil(t) }, {
    onSuccess: () => toast.info(`Snoozed until ${formatDate(snoozeUntil(t))}`, t.title),
    onError: () => toast.error('Couldn’t snooze it', 'Check the connection and try again.'),
  });
  return (
    <View className="flex-row items-center gap-[12px] px-[28px] min-h-[60px] py-[8px]">
      {canWrite ? (
        <Pressable onPress={done} disabled={complete.isPending} accessibilityRole="button" accessibilityLabel={`Mark done: ${t.title}`} hitSlop={10}
          className="w-[28px] h-[28px] rounded-full border border-border-strong items-center justify-center active:bg-bg-subtle">
          {complete.isPending ? <Check size={16} color={kitColors.iconMuted} /> : null}
        </Pressable>
      ) : null}
      <View className="flex-1 gap-[4px]">
        <Text className="text-body-md text-text-primary" numberOfLines={2}>{t.title}</Text>
        <View className="flex-row items-center gap-[8px]">
          {badge ? <Badge tone={badge.tone}>{badge.label}</Badge> : null}
          <Text className="text-body-sm text-text-tertiary">
            {t.state === 'snoozed' && t.snoozedUntil ? `Until ${formatDate(t.snoozedUntil)}` : `Due ${formatDate(t.dueAt)}`}
          </Text>
        </View>
      </View>
      {canWrite && t.state !== 'snoozed' ? (
        <Pressable onPress={later} disabled={snooze.isPending} accessibilityRole="button" accessibilityLabel={`Snooze a week: ${t.title}`} hitSlop={8}>
          <Text className="text-body-sm text-text-secondary">Snooze</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function FollowUpsSection({ clientId, clientName }: { clientId: string; clientName: string }) {
  const { staffId, role } = useStaffProfile();
  const canWrite = role !== 'viewer';
  const { data, isLoading, error } = useOpenTasks();
  const tasks = useMemo(() => tasksFor(Array.isArray(data) ? data : [], clientId), [data, clientId]);
  const [adding, setAdding] = useState(false);
  return (
    <>
      <Section title="Follow-ups" count={tasks.length || undefined} padded={tasks.length === 0 || isLoading || !!error}
        action={canWrite ? { label: 'Add', onPress: () => setAdding(true) } : undefined}>
        {isLoading ? <Text className="text-body-sm text-text-tertiary">Loading…</Text>
          : error ? <Text className="text-body-sm text-text-tertiary">Couldn’t load follow-ups. Check the connection.</Text>
          : tasks.length === 0 ? <Text className="text-body-sm text-text-tertiary">Nothing to follow up. Add one so you get a reminder.</Text>
          : tasks.map((t) => <TaskRow key={t.id} t={t} canWrite={canWrite} />)}
      </Section>
      {adding ? <AddFollowUpSheet clientId={clientId} clientName={clientName} staffId={staffId} onClose={() => setAdding(false)} /> : null}
    </>
  );
}

function AddFollowUpSheet({ clientId, clientName, staffId, onClose }: { clientId: string; clientName: string; staffId: string; onClose: () => void }) {
  const [title, setTitle] = useState('');
  const [due, setDue] = useState<DueChoice | null>('week');
  const create = useCreateTask();
  const save = () => {
    if (!due || !title.trim() || !staffId) return;
    create.mutate(
      { assignedTo: staffId, title: title.trim(), entityType: 'client', entityId: clientId, dueAt: dueAtFor(due), body: clientName ? `For ${clientName}` : undefined },
      {
        onSuccess: () => { toast.success('Follow-up added', `You’ll get a reminder on ${formatDate(dueAtFor(due))}.`); onClose(); },
        onError: () => toast.error('Couldn’t add the follow-up', 'Check the connection and try again. Your text is still here.'),
      },
    );
  };
  return (
    <Sheet visible onClose={onClose} title="Add follow-up" subtitle="For you. Foundry reminds you at 9am on the day."
      primary={{ label: 'Add follow-up', onPress: save, disabled: !title.trim() || !due || !staffId, loading: create.isPending }}>
      <View className="gap-[20px]">
        <TextField label="What to do" required value={title} onChangeText={setTitle} placeholder="e.g. Call when the glasses are in" autoFocus />
        <Field label="Ideas">
          <ChoiceChips options={QUICK} value={QUICK.includes(title as never) ? (title as (typeof QUICK)[number]) : null} onChange={(v: string | null) => setTitle(v ?? '')} />
        </Field>
        <Field label="When">
          <ChoiceChips options={DUE_OPTIONS} value={due} onChange={setDue} />
        </Field>
      </View>
    </Sheet>
  );
}
