/**
 * D3 · Receipt for an iPad sale: send it now, date it later for the insurer (new benefit
 * year or the client's renewal month), or print it. Uses Foundry's insurance receipts on
 * the sales order the checkout created (one receipt per order).
 */
import { useState } from 'react';
import { View, Text } from 'react-native';
import * as WebBrowser from 'expo-web-browser';
import { Mail, CalendarClock, Printer } from 'lucide-react-native';
import { Badge, Button, ChoiceChips, Field, TextField, formatDate } from '@/src/ui/kit';
import { toast } from '@/src/ui/useToastStore';
import { describeError } from '@/src/ui/kit/states';
import { useLangStore } from '@/src/i18n';
import { fetchSignedReceiptPdf, useCreateOrderReceipt, useOrderReceipts, useSendReceipt } from '@/src/api/useReceipts';
import type { Receipt, ScheduleReason } from '@/src/api/receipts.types';
import { isFutureDate, nextBenefitYear, nextRenewal, toReceiptPayload, type ReceiptChoice } from './receiptPlan';

interface Props {
  orderId: string;
  /** Client's insurance renewal month (1–12), if on file: offered as a date. */
  renewalMonth?: number | null;
  hasEmail: boolean;
}

export function ReceiptPanel({ orderId, renewalMonth, hasEmail }: Props) {
  const fr = useLangStore((s) => s.uiLang) === 'fr';
  const { data: receipts = [], isLoading } = useOrderReceipts(orderId);
  const create = useCreateOrderReceipt();
  const send = useSendReceipt();
  const [later, setLater] = useState(false);
  const today = new Date();
  const benefit = nextBenefitYear(today);
  const renewal = renewalMonth ? nextRenewal(renewalMonth, today) : null;
  const [date, setDate] = useState<string>(renewal ?? benefit);
  const [reason, setReason] = useState<ScheduleReason>('benefits_renewal');
  const [note, setNote] = useState('');
  const existing: Receipt | undefined = receipts[0];

  const openPdf = async (id: string) => {
    try {
      const url = await fetchSignedReceiptPdf(id);
      if (!url) throw new Error(fr ? 'Pas de PDF pour ce reçu.' : 'No PDF for this receipt yet.');
      // Safari's PDF view has Share → Print (AirPrint); no native print module needed.
      await WebBrowser.openBrowserAsync(url);
    } catch (e) {
      const d = describeError(e);
      toast.error(fr ? 'Impression impossible' : 'Couldn’t open the receipt', d.message);
    }
  };

  const run = async (choice: ReceiptChoice) => {
    try {
      const r = await create.mutateAsync({ orderId, payload: toReceiptPayload(choice) });
      if (choice.kind === 'now') toast.success(fr ? 'Reçu envoyé' : 'Receipt sent');
      if (choice.kind === 'later') toast.success(fr ? 'Reçu daté et programmé' : 'Receipt dated and scheduled', formatDate(`${choice.date}T12:00:00`) ?? undefined);
      if (choice.kind === 'print' && r?.id) await openPdf(r.id);
      setLater(false);
    } catch (e) {
      const d = describeError(e);
      toast.error(fr ? 'Reçu non créé' : 'Couldn’t make the receipt', d.message);
    }
  };

  if (isLoading) return <Text className="text-body-md text-text-tertiary">{fr ? 'Reçu…' : 'Receipt…'}</Text>;

  if (existing) {
    const scheduled = existing.status === 'scheduled' && existing.scheduledDate;
    return (
      <View className="gap-[12px]">
        <View className="flex-row items-center gap-[10px]">
          <Badge tone={existing.status === 'sent' || existing.status === 'delivered' ? 'success' : scheduled ? 'info' : 'neutral'} dot>
            {existing.status === 'sent' || existing.status === 'delivered' ? (fr ? 'Reçu envoyé' : 'Receipt sent')
              : scheduled ? `${fr ? 'Programmé le' : 'Scheduled for'} ${formatDate(existing.scheduledDate!) ?? ''}`
                : fr ? 'Reçu prêt' : 'Receipt ready'}
          </Badge>
        </View>
        <View className="flex-row gap-[8px]">
          {existing.status !== 'sent' && existing.status !== 'delivered' && hasEmail ? (
            <Button label={fr ? 'Envoyer maintenant' : 'Send now'} icon={Mail} size="sm" loading={send.isPending}
              onPress={async () => {
                try { await send.mutateAsync({ id: existing.id }); toast.success(fr ? 'Reçu envoyé' : 'Receipt sent'); }
                catch (e) { toast.error(fr ? 'Non envoyé' : 'Not sent', describeError(e).message); }
              }} />
          ) : null}
          <Button label={fr ? 'Imprimer' : 'Print'} icon={Printer} size="sm" onPress={() => openPdf(existing.id)} />
        </View>
      </View>
    );
  }

  const dateOk = isFutureDate(date, today);
  const noteNeeded = reason === 'custom_hold' && !note.trim();

  return (
    <View className="gap-[16px]">
      <View className="flex-row flex-wrap gap-[8px]">
        <Button label={fr ? 'Envoyer maintenant' : 'Send now'} icon={Mail} variant="primary" disabled={!hasEmail || create.isPending}
          loading={create.isPending && !later} onPress={() => run({ kind: 'now' })} />
        <Button label={fr ? 'Dater plus tard' : 'Date it later'} icon={CalendarClock} onPress={() => setLater((v) => !v)} />
        <Button label={fr ? 'Imprimer' : 'Print'} icon={Printer} disabled={create.isPending} onPress={() => run({ kind: 'print' })} />
      </View>
      {!hasEmail ? <Text className="text-body-sm text-text-tertiary">{fr ? 'Pas de courriel au dossier : imprimez, ou ajoutez un courriel.' : 'No email on file: print it, or add an email first.'}</Text> : null}
      {later ? (
        <View className="gap-[12px] border border-border rounded-md p-[16px]">
          <Field label={fr ? 'Date du reçu' : 'Receipt date'} hint={fr ? 'Le reçu porte cette date et part ce jour-là.' : 'The receipt carries this date and is emailed that day.'}>
            <ChoiceChips
              options={[
                { key: benefit, label: `${fr ? 'Nouvelle année' : 'New benefit year'} · ${formatDate(`${benefit}T12:00:00`)}` },
                ...(renewal && renewal !== benefit ? [{ key: renewal, label: `${fr ? 'Leur renouvellement' : 'Their renewal'} · ${formatDate(`${renewal}T12:00:00`)}` }] : []),
              ]}
              value={date === benefit || date === renewal ? date : null}
              onChange={(v: string | null) => v && setDate(v)}
            />
          </Field>
          <TextField label={fr ? 'Ou une date' : 'Or a date'} value={date} onChangeText={setDate} placeholder="2027-01-01"
            keyboardType="numbers-and-punctuation" error={date && !dateOk ? (fr ? 'Une date future, AAAA-MM-JJ.' : 'A future date, YYYY-MM-DD.') : null} />
          <Field label={fr ? 'Raison' : 'Reason'}>
            <ChoiceChips
              options={[
                { key: 'benefits_renewal', label: fr ? 'Renouvellement des garanties' : 'Benefits renewal' },
                { key: 'tax_year_split', label: fr ? 'Année fiscale' : 'Tax year' },
                { key: 'custom_hold', label: fr ? 'Autre' : 'Other' },
              ]}
              value={reason}
              onChange={(v: ScheduleReason | null) => v && setReason(v)}
            />
          </Field>
          {reason === 'custom_hold' ? <TextField label={fr ? 'Note' : 'Note'} value={note} onChangeText={setNote} required /> : null}
          <View className="flex-row">
            <Button label={fr ? 'Programmer le reçu' : 'Schedule the receipt'} variant="primary" disabled={!dateOk || noteNeeded || !hasEmail}
              loading={create.isPending} onPress={() => run({ kind: 'later', date, reason, note })} />
          </View>
        </View>
      ) : null}
    </View>
  );
}
