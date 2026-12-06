/**
 * An optician checks an Rx against the paper (power-up P13, `org:rx:verify`): it matches, or there's a
 * discrepancy with a note. Foundry records who checked it and may email the client about it.
 */
import { useState } from 'react';
import { View } from 'react-native';
import { useVerifyPrescription } from '@/src/api/usePowerUpActions';
import { ChoiceChips, Field, Sheet, TextField } from '@/src/ui/kit';
import { toast } from '@/src/ui/useToastStore';

type Verdict = 'matches' | 'discrepancy';
const OPTIONS: ReadonlyArray<{ key: Verdict; label: string }> = [
  { key: 'matches', label: 'Matches the prescription' },
  { key: 'discrepancy', label: 'Found a discrepancy' },
];

export function VerifyRxSheet({ rxId, title, onClose }: { rxId: string; title: string; onClose: () => void }) {
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [notes, setNotes] = useState('');
  const verify = useVerifyPrescription();
  const ok = verdict === 'matches' || (verdict === 'discrepancy' && notes.trim().length > 0);
  const save = () => {
    if (!verdict) return;
    verify.mutate({ id: rxId, verified: verdict === 'matches', discrepancyNotes: verdict === 'discrepancy' ? notes.trim() : undefined }, {
      onSuccess: () => {
        toast.success(verdict === 'matches' ? 'Prescription verified' : 'Discrepancy noted', verdict === 'matches' ? 'It can go to the lab.' : 'Shown on the prescription until it’s fixed.');
        onClose();
      },
      onError: (e) => toast.error('Couldn’t save the check', (e as { status?: number })?.status === 403 ? 'Only opticians can verify a prescription.' : 'Check the connection and try again.'),
    });
  };
  return (
    <Sheet visible onClose={onClose} title="Check prescription" subtitle={`${title}. Saved under your name. The client may get an email about it.`}
      primary={{ label: verdict === 'discrepancy' ? 'Note discrepancy' : 'Verify', onPress: save, disabled: !ok, loading: verify.isPending }}>
      <View className="gap-[20px]">
        <Field label="Against the paper or the exam">
          <ChoiceChips options={OPTIONS} value={verdict} onChange={setVerdict} />
        </Field>
        {verdict === 'discrepancy' ? (
          <TextField label="What doesn’t match" required value={notes} onChangeText={setNotes} placeholder="e.g. Left axis reads 85, not 95" multiline autoFocus />
        ) : null}
      </View>
    </Sheet>
  );
}
