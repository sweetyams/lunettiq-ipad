import { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useClientLinks, useClientSegments } from '@/src/api/useClients';
import { useRemoveClientLink } from '@/src/api/usePowerUpActions';
import { usePermissions } from '@/src/features/auth/usePermissions';
import { usePrivacyStore } from '@/src/features/privacy/PrivacyModeProvider';
import { Avatar } from '@/src/ui/Avatar';
import { Badge, ListRow, Section, Sheet, formatDate } from '@/src/ui/kit';
import { toast } from '@/src/ui/useToastStore';
import { LoyaltySection } from '../LoyaltySection';
import type { ClientLink } from '@/src/api/clients.types';

interface RelationshipsTabProps {
  clientId: string;
  onLinkClient: () => void;
  onOpenClient: (clientId: string) => void;
}

function linkedName(c: ClientLink['linkedClient']): string {
  return [c.firstName, c.lastName].filter(Boolean).join(' ') || c.email || 'No name yet';
}

export function RelationshipsTab({ clientId, onLinkClient, onOpenClient }: RelationshipsTabProps) {
  const { data: links, isLoading: linksLoading } = useClientLinks(clientId);
  const { data: segments, isLoading: segmentsLoading } = useClientSegments(clientId);
  const list = links ?? [];
  const { has } = usePermissions();
  const staff = usePrivacyStore((st) => st.mode) === 'staff';
  const canUnlink = staff && has('org:client_links:write');
  const [removing, setRemoving] = useState<ClientLink | null>(null);
  const remove = useRemoveClientLink();
  const confirmRemove = () => {
    if (!removing) return;
    remove.mutate({ linkId: removing.id, clientId, otherId: removing.linkedClient.id }, {
      onSuccess: () => { toast.success('Link removed', `${linkedName(removing.linkedClient)} is no longer linked.`); setRemoving(null); },
      onError: () => toast.error('Couldn’t remove the link', 'Check the connection and try again.'),
    });
  };

  return (
    <View className="flex-row gap-[20px] items-start">
      <View className="flex-[3]">
        <Section title="Linked clients" count={list.length || undefined} padded={list.length === 0} action={{ label: 'Link a client', onPress: onLinkClient }}>
          {linksLoading ? (
            <Text className="text-body-sm text-text-tertiary">Loading…</Text>
          ) : list.length === 0 ? (
            <Text className="text-body-sm text-text-tertiary">
              Link family members or partners to see who shops together.
            </Text>
          ) : (
            list.map((link, i) => (
              <ListRow
                key={link.id}
                divider={i > 0}
                onPress={() => onOpenClient(link.linkedClient.id)}
                chevron
                leading={<Avatar size="md" firstName={link.linkedClient.firstName ?? ''} lastName={link.linkedClient.lastName ?? ''} />}
                title={linkedName(link.linkedClient)}
                subtitle={`Linked ${formatDate(link.createdAt) ?? ''}`}
                trailing={
                  <View className="flex-row items-center gap-[16px]">
                    <Badge>{link.relationshipType.charAt(0).toUpperCase() + link.relationshipType.slice(1)}</Badge>
                    {canUnlink ? (
                      <Pressable onPress={() => setRemoving(link)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Remove link to ${linkedName(link.linkedClient)}`}>
                        <Text className="text-body-sm text-text-secondary">Remove</Text>
                      </Pressable>
                    ) : null}
                  </View>
                }
                accessibilityLabel={`${linkedName(link.linkedClient)}, ${link.relationshipType}`}
              />
            ))
          )}
        </Section>
      </View>

      <View className="flex-[2] gap-[20px]">
        {staff && has('org:loyalty:read') ? <LoyaltySection clientId={clientId} /> : null}
        <Section title="Segments" count={segments?.length || undefined}>
          {segmentsLoading ? (
            <Text className="text-body-sm text-text-tertiary">Loading…</Text>
          ) : !segments?.length ? (
            <Text className="text-body-sm text-text-tertiary">Not in any segments.</Text>
          ) : (
            <View className="flex-row flex-wrap gap-[6px]">
              {[...new Set(segments.map((s) => s.name.en))].map((name) => <Badge key={name} tone="outline">{name}</Badge>)}
            </View>
          )}
        </Section>
      </View>
      {removing ? (
        <Sheet visible onClose={() => setRemoving(null)} title="Remove link?"
          subtitle={`${linkedName(removing.linkedClient)} stays a client. They just won’t show as linked here or on their own profile.`}
          danger={{ label: 'Remove link', onPress: confirmRemove, loading: remove.isPending }}>
          <View />
        </Sheet>
      ) : null}
    </View>
  );
}
