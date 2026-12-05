import { useState } from 'react';
import { View, Text } from 'react-native';
import { Sheet, TextField } from '@/src/ui/kit';
import { toast } from '@/src/ui/useToastStore';
import { DELETE_WORD, confirmsDelete, deleteClientProblem, useDeleteClient } from '@/src/api/deleteClient';

/**
 * Delete a client for good (they asked, or the profile was a mistake). Says what goes and what
 * stays, and asks for the word DELETE: there is no undo. Foundry does the removing.
 */
export function DeleteClientSheet({ clientId, clientName, visible, onClose, onDeleted }: {
  clientId: string;
  clientName: string;
  visible: boolean;
  onClose: () => void;
  /** After Foundry took the request: leave the profile. */
  onDeleted: () => void;
}) {
  const [typed, setTyped] = useState('');
  const remove = useDeleteClient();

  const submit = async () => {
    try {
      await remove.mutateAsync(clientId);
      toast.success('Client deleted', 'Their details are being removed everywhere. It can take a few minutes.');
      onDeleted();
    } catch (e) {
      const [title, detail] = deleteClientProblem(e);
      toast.error(title, detail);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={`Delete ${clientName}?`}
      subtitle="This can’t be undone."
      danger={{ label: 'Delete for good', onPress: submit, disabled: !confirmsDelete(typed), loading: remove.isPending }}
    >
      <View className="gap-[20px]">
        <View className="gap-[8px]">
          <Text className="text-body-md text-text-secondary">Removed: their name, email, phone, photos, try-ons, notes and preferences. Upcoming bookings are cancelled.</Text>
          <Text className="text-body-md text-text-secondary">Kept, without their name: past orders, and prescription records the law asks the store to keep.</Text>
        </View>
        <TextField
          label={`Type ${DELETE_WORD} to confirm`}
          value={typed}
          onChangeText={setTyped}
          autoCapitalize="characters"
          autoCorrect={false}
          placeholder={DELETE_WORD}
        />
      </View>
    </Sheet>
  );
}
