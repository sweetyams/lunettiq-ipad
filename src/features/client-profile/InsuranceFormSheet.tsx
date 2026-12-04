/**
 * D4b · Insurance on the client file: insurer, renewal month, cycle (1 or 2 years) and
 * coverage amount. Staff ask at checkout; Foundry's yearly flow (plan C4) uses them.
 */
import { View, Text } from 'react-native';
import { useState, useEffect } from 'react';
import { Sheet, TextField, Field, ChoiceChips, KeyValue, formatDate } from '@/src/ui/kit';
import { useClientInsurance, useSaveClientInsurance } from '@/src/api/useInsurance';
import { toast } from '@/src/ui/useToastStore';
import { describeError } from '@/src/ui/kit/states';
import { useLangStore } from '@/src/i18n';
import { coverageLeft, monthName, nextEligible, type ClientInsurance } from './insurance';

interface InsuranceFormSheetProps {
  clientId: string;
  visible: boolean;
  onClose: () => void;
}

const PROVIDERS = ['Desjardins', 'Sun Life', 'Manulife', 'Canada Life', 'Blue Cross', 'Green Shield', 'Beneva'];
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

export function InsuranceFormSheet({ clientId, visible, onClose }: InsuranceFormSheetProps) {
  const lang = useLangStore((s) => s.uiLang);
  const fr = lang === 'fr';
  const { data: existing, isLoading } = useClientInsurance(clientId);
  const save = useSaveClientInsurance();

  const [provider, setProvider] = useState('');
  const [plan, setPlan] = useState('');
  const [month, setMonth] = useState<number | null>(null);
  const [cycle, setCycle] = useState<1 | 2>(1);
  const [coverage, setCoverage] = useState('');
  const [used, setUsed] = useState('');
  const [lastClaim, setLastClaim] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!existing) return;
    setProvider(existing.provider);
    setPlan(existing.plan ?? '');
    setMonth(existing.renewalMonth);
    setCycle(existing.cycleYears);
    setCoverage(existing.coverageCents != null ? (existing.coverageCents / 100).toFixed(0) : '');
    setUsed(existing.usedCents ? (existing.usedCents / 100).toFixed(2) : '');
    setLastClaim(existing.lastClaimedAt ?? '');
    setNotes(existing.notes ?? '');
  }, [existing]);

  const dollars = (s: string) => {
    const n = parseFloat(s.replace(',', '.'));
    return Number.isFinite(n) ? Math.round(n * 100) : null;
  };
  const coverageCents = coverage.trim() ? dollars(coverage) : null;
  const usedCents = dollars(used) ?? 0;
  const coverageError = coverage.trim() && coverageCents == null ? (fr ? 'Un montant, ex. 300.' : 'An amount, e.g. 300.') : null;
  const usedError = coverageCents != null && usedCents > coverageCents ? (fr ? 'Plus que la couverture.' : 'More than the coverage.') : null;
  const claimError = lastClaim.trim() && (!ISO_DATE.test(lastClaim.trim()) || Number.isNaN(Date.parse(lastClaim.trim()))) ? (fr ? 'AAAA-MM-JJ, ex. 2025-03-14.' : 'Use YYYY-MM-DD, e.g. 2025-03-14.') : null;
  const canSave = !!provider.trim() && !coverageError && !usedError && !claimError;

  const draft: ClientInsurance = {
    id: existing?.id,
    provider: provider.trim(),
    plan: plan.trim() || null,
    renewalMonth: month,
    cycleYears: cycle,
    coverageCents,
    usedCents,
    lastClaimedAt: lastClaim.trim() || null,
    notes: notes.trim() || null,
  };

  const onSave = async () => {
    try {
      await save.mutateAsync({ customerId: clientId, insurance: draft });
      toast.success(fr ? 'Assurance enregistrée' : 'Insurance saved');
      onClose();
    } catch (e) {
      toast.error(fr ? 'Assurance non enregistrée' : 'Couldn’t save insurance', describeError(e).message);
    }
  };

  const eligible = provider.trim() ? nextEligible(draft, new Date()) : null;
  const left = coverageLeft(draft);

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={fr ? 'Assurance' : 'Insurance'}
      subtitle={fr ? 'Demandez-le au paiement. Sert au rappel annuel et aux reçus.' : 'Ask at checkout. Used for the yearly reminder and receipts.'}
      primary={{ label: fr ? 'Enregistrer' : 'Save insurance', onPress: onSave, disabled: !canSave || isLoading, loading: save.isPending }}
    >
      <View className="gap-[20px]">
        <Field label={fr ? 'Assureur' : 'Insurer'} required>
          <ChoiceChips options={PROVIDERS} value={PROVIDERS.includes(provider) ? provider : null} onChange={(p: string | null) => setProvider(p ?? '')} />
        </Field>
        <View className="flex-row gap-[16px]">
          <TextField className="flex-1" label={fr ? 'Autre assureur' : 'Other insurer'} value={PROVIDERS.includes(provider) ? '' : provider} onChangeText={setProvider} />
          <TextField className="flex-1" label={fr ? 'Régime ou no de police' : 'Plan or policy #'} value={plan} onChangeText={setPlan} autoCorrect={false} />
        </View>
        <Field label={fr ? 'Mois de renouvellement' : 'Renewal month'} hint={fr ? 'Quand leur couverture repart.' : 'When their coverage resets.'}>
          <ChoiceChips
            options={Array.from({ length: 12 }, (_, k) => ({ key: String(k + 1), label: monthName(k + 1, lang).slice(0, 3) }))}
            value={month ? String(month) : null}
            onChange={(v: string | null) => setMonth(v ? Number(v) : null)}
          />
        </Field>
        <Field label={fr ? 'Cycle' : 'Cycle'}>
          <ChoiceChips
            options={[{ key: '1', label: fr ? 'Chaque année' : 'Every year' }, { key: '2', label: fr ? 'Aux 2 ans' : 'Every 2 years' }]}
            value={String(cycle)}
            onChange={(v: string | null) => v && setCycle(v === '2' ? 2 : 1)}
          />
        </Field>
        <View className="flex-row gap-[16px]">
          <TextField className="flex-1" label={fr ? 'Couverture ($)' : 'Coverage ($)'} hint={fr ? 'Pour le cycle.' : 'Per cycle.'} value={coverage} onChangeText={setCoverage} error={coverageError} keyboardType="decimal-pad" placeholder="300" />
          <TextField className="flex-1" label={fr ? 'Déjà utilisé ($)' : 'Already used ($)'} value={used} onChangeText={setUsed} error={usedError} keyboardType="decimal-pad" placeholder="0" />
          <TextField className="flex-1" label={fr ? 'Dernière réclamation' : 'Last claim'} value={lastClaim} onChangeText={setLastClaim} error={claimError} placeholder="YYYY-MM-DD" keyboardType="numbers-and-punctuation" />
        </View>
        <TextField label="Notes" value={notes} onChangeText={setNotes} placeholder={fr ? 'ex. Partagée avec le conjoint' : 'e.g. Shared with spouse; needs receipt itemised'} multiline />
        {provider.trim() ? (
          <Field label={fr ? 'Résumé' : 'Summary'}>
            <View className="border border-border rounded-md px-[16px]">
              <KeyValue
                mono
                rows={[
                  { label: fr ? 'Couverture restante' : 'Coverage left', value: left != null ? money(left) : null },
                  { label: fr ? 'Prochaine admissibilité' : 'Next eligible', value: eligible === 'now' ? (fr ? 'Maintenant' : 'Now') : eligible ? formatDate(`${eligible}T12:00:00`) : null },
                ]}
              />
            </View>
          </Field>
        ) : null}
        {!isLoading && !existing ? <Text className="text-body-sm text-text-tertiary">{fr ? 'Rien au dossier.' : 'Nothing on file yet.'}</Text> : null}
      </View>
    </Sheet>
  );
}
