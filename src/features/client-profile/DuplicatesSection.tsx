/**
 * Possible duplicates (power-up P12), for managers with `org:dedup:merge`: other records with this client's email,
 * phone or name. Merging picks the record to keep; the other's visits, orders and Rx move onto it. Can't be undone.
 */
import { useState } from 'react';
import { Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useClientDuplicates, useMergeClients } from '@/src/api/usePowerUpActions';
import type { DuplicateClient } from '@/src/api/duplicateCheck';
import { Badge, ChoiceChips, Field, ListRow, Section, Sheet } from '@/src/ui/kit';
import { toast } from '@/src/ui/useToastStore';

const REASON: Record<DuplicateClient['reason'], string> = { email: 'Same email', phone: 'Same phone', name: 'Same name' };

interface Props {
  client: { id: string; firstName?: string | null; lastName?: string | null; email?: string | null; phone?: string | null };
}

const nameOf = (c: { firstName?: string | null; lastName?: string | null; email?: string | null }) =>
  [c.firstName, c.lastName].filter(Boolean).join(' ') || c.email || 'No name yet';
/** Name plus what tells two same-named records apart. */
const choiceLabel = (name: string, c: { email?: string | null; phone?: string | null }) =>
  [name, c.email || c.phone].filter(Boolean).join(' · ');

export function DuplicatesSection({ client }: Props) {
  const router = useRouter();
  const { data } = useClientDuplicates(client);
  const [other, setOther] = useState<DuplicateClient | null>(null);
  const [keep, setKeep] = useState<'this' | 'other' | null>('this');
  const merge = useMergeClients();
  const list = data ?? [];
  if (list.length === 0) return null;

  const confirm = () => {
    if (!other || !keep) return;
    const winnerId = keep === 'this' ? client.id : other.id;
    merge.mutate({ clientId: client.id, otherId: other.id, winnerId }, {
      onSuccess: (r) => {
        toast.success('Records merged', 'Everything is on one profile now.');
        setOther(null);
        if (r.loserId === client.id) router.replace(`/clients/${r.winnerId}`);
      },
      onError: (e) => toast.error('Couldn’t merge', (e as { status?: number })?.status === 403 ? 'Only managers can merge records.' : 'Check the connection and try again.'),
    });
  };

  return (
    <>
      <Section title="Possible duplicates" count={list.length}>
        {list.map((d, i) => (
          <ListRow key={d.id} divider={i > 0} title={d.fullName || nameOf(d)}
            subtitle={[d.email, d.phone].filter(Boolean).join(' · ') || undefined}
            trailing={<Badge tone="warning">{REASON[d.reason] ?? 'Similar'}</Badge>}
            onPress={() => { setKeep('this'); setOther(d); }} chevron
            accessibilityLabel={`Possible duplicate: ${d.fullName || nameOf(d)}. Review and merge`} />
        ))}
      </Section>
      {other ? (
        <Sheet visible onClose={() => setOther(null)} title="Merge records?"
          subtitle="Visits, orders, prescriptions and notes move onto the record you keep. The other one is closed. This can’t be undone."
          danger={{ label: 'Merge', onPress: confirm, disabled: !keep, loading: merge.isPending }}>
          <View className="gap-[16px]">
            <Field label="Keep this record">
              <ChoiceChips
                options={[{ key: 'this', label: `This one: ${choiceLabel(nameOf(client), client)}` }, { key: 'other', label: choiceLabel(other.fullName || nameOf(other), other) }]}
                value={keep} onChange={setKeep} />
            </Field>
            <Text className="text-body-sm text-text-tertiary">Keep the one with the right email and phone. You can fix details after.</Text>
          </View>
        </Sheet>
      ) : null}
    </>
  );
}
