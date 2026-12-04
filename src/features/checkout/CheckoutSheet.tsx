/**
 * D1 · Checkout from the iPad. The visit cart (Rx orders made in this visit) becomes one
 * Foundry sale with a Shopify payment link. The client scans the QR and pays on their own
 * phone (Apple Pay, any card); the sheet watches the sale and turns green when it's paid.
 * Square stays the backup: "Paid on Square" records the amount and the Square receipt #.
 * Then the receipt (D3): send now, date it later, or print.
 */
import { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator, Share } from 'react-native';
import { CheckCircle2, CreditCard, QrCode as QrIcon, Share2, ShieldCheck, Trash2 } from 'lucide-react-native';
import { Badge, Button, KeyValue, ListRow, QrCode, Section, Sheet, TextField, formatDollars, kitColors } from '@/src/ui/kit';
import { toast } from '@/src/ui/useToastStore';
import { describeError } from '@/src/ui/kit/states';
import { APIError } from '@/src/api/client';
import { useLangStore } from '@/src/i18n';
import { useSessionStore } from '@/src/features/session/useSessionStore';
import {
  cartQuoteCents, checkoutIsStale, useCancelCheckout, useCreateCheckout, useOrderPayment, useRecordSquarePayment,
} from '@/src/api/useCheckout';
import { ReceiptPanel } from './ReceiptPanel';
import { insuranceLine, type ClientInsurance } from '@/src/features/client-profile/insurance';

interface Props {
  visible: boolean;
  onClose: () => void;
  client: { id: string; firstName?: string | null; email?: string | null; phone?: string | null };
  insurance?: ClientInsurance | null;
  onInsurance: () => void;
}

const money = (cents: number) => formatDollars(cents / 100);

export function CheckoutSheet({ visible, onClose, client, insurance, onInsurance }: Props) {
  const lang = useLangStore((s) => s.uiLang);
  const fr = lang === 'fr';
  const { visitOrders, removeVisitOrder, checkout, setCheckout, markCheckoutPaid, sessionId } = useSessionStore();
  const create = useCreateCheckout();
  const cancel = useCancelCheckout();
  const square = useRecordSquarePayment();
  const [mode, setMode] = useState<'cart' | 'square'>('cart');
  const [squareAmount, setSquareAmount] = useState('');
  const [squareRef, setSquareRef] = useState('');

  const stale = checkoutIsStale(checkout, visitOrders);
  const paid = !!checkout?.paidAt;
  const payment = useOrderPayment(checkout && !paid ? checkout.orderId : null, visible && !!checkout && !paid && !stale);
  const paidNow = payment.data?.state === 'paid';
  useEffect(() => {
    // Foundry saw the Shopify payment (orders/paid webhook): lock the cart.
    if (checkout && !checkout.paidAt && paidNow) markCheckoutPaid(payment.data?.paidAt ?? new Date().toISOString(), 'link');
  }, [paidNow]); // eslint-disable-line react-hooks/exhaustive-deps

  const quote = cartQuoteCents(visitOrders);
  const total = checkout && !stale ? checkout.totalCents : quote;

  const makeLink = async () => {
    try {
      if (checkout && stale && !paid) await cancel.mutateAsync(checkout.orderId).catch(() => undefined);
      const r = await create.mutateAsync({ customerId: client.id, tryonSessionId: sessionId, orders: visitOrders, locale: lang === 'fr' ? 'fr' : 'en', send: null });
      setCheckout({ orderId: r.orderId, orderNumber: r.orderNumber, invoiceUrl: r.invoiceUrl, totalCents: r.totalCents, rxOrderIds: visitOrders.map((o) => o.rxOrderId) });
    } catch (e) {
      if (e instanceof APIError && (e.status === 404 || e.status === 405)) {
        toast.warning(fr ? 'Lien de paiement pas encore disponible' : 'Payment links aren’t on this Foundry yet', fr ? 'Encaissez sur Square pour l’instant.' : 'Take payment on Square for now.');
        setMode('square');
        return;
      }
      toast.error(fr ? 'Lien non créé' : 'Couldn’t make the payment link', describeError(e).message);
    }
  };

  const shareLink = async () => {
    if (!checkout) return;
    const first = client.firstName?.trim();
    const msg = fr
      ? `${first ? `Bonjour ${first}, voici` : 'Voici'} le lien pour payer votre commande Lunettiq : ${checkout.invoiceUrl}`
      : `${first ? `Hi ${first}, here’s` : 'Here’s'} the link to pay for your Lunettiq order: ${checkout.invoiceUrl}`;
    try { await Share.share({ message: msg }); } catch { /* dismissed */ }
  };

  const recordSquare = async () => {
    const cents = Math.round((parseFloat(squareAmount.replace(',', '.')) || 0) * 100);
    if (cents <= 0) return;
    try {
      await square.mutateAsync({ orderId: checkout?.orderId ?? null, rxOrderIds: visitOrders.map((o) => o.rxOrderId), amountCents: cents, reference: squareRef });
      if (checkout) markCheckoutPaid(new Date().toISOString(), 'square');
      else setCheckout({ orderId: '', invoiceUrl: '', totalCents: cents, rxOrderIds: visitOrders.map((o) => o.rxOrderId), paidAt: new Date().toISOString(), paidBy: 'square' });
      setMode('cart');
      toast.success(fr ? 'Paiement Square enregistré' : 'Square payment recorded', money(cents));
    } catch (e) {
      toast.error(fr ? 'Paiement non enregistré' : 'Couldn’t record the payment', describeError(e).message);
    }
  };

  const insuranceRow = (
    <ListRow
      title={fr ? 'Assurance' : 'Insurance'}
      subtitle={insuranceLine(insurance ?? null, lang) ?? (fr ? 'Demandez-leur : assureur, mois de renouvellement, cycle et montant.' : 'Ask them: insurer, renewal month, cycle and amount.')}
      trailing={<Button label={insurance?.provider ? (fr ? 'Modifier' : 'Edit') : (fr ? 'Ajouter' : 'Add')} size="sm" icon={ShieldCheck} onPress={onInsurance} />}
    />
  );

  // ── Paid ──────────────────────────────────────────────────────────────
  if (paid && checkout) {
    return (
      <Sheet visible={visible} onClose={onClose} wide title={fr ? 'Payé' : 'Paid'}
        subtitle={checkout.paidBy === 'square' ? (fr ? 'Encaissé sur Square.' : 'Taken on Square.') : (fr ? 'Payé par le lien, sur leur téléphone.' : 'Paid by link, on their phone.')}
        primary={{ label: fr ? 'Terminé' : 'Done', onPress: onClose }}>
        <View className="gap-[20px]">
          <View className="flex-row items-center gap-[12px]">
            <CheckCircle2 size={32} color={kitColors.success} />
            <Text className="text-display-sm text-text-primary" style={{ fontVariant: ['tabular-nums'] }}>{money(checkout.totalCents)}</Text>
            {checkout.orderNumber ? <Badge tone="neutral">{checkout.orderNumber}</Badge> : null}
          </View>
          <Section title={fr ? 'Reçu' : 'Receipt'}>
            {checkout.orderId ? (
              <ReceiptPanel orderId={checkout.orderId} renewalMonth={insurance?.renewalMonth ?? null} hasEmail={!!client.email} />
            ) : (
              <Text className="text-body-md text-text-tertiary">
                {fr ? 'Payé sur Square sans vente Foundry : le reçu vient de Square pour l’instant.' : 'Paid on Square without a Foundry sale: the receipt comes from Square for now.'}
              </Text>
            )}
          </Section>
          <Section padded={false}>{insuranceRow}</Section>
        </View>
      </Sheet>
    );
  }

  // ── Square fallback ───────────────────────────────────────────────────
  if (mode === 'square') {
    const cents = Math.round((parseFloat(squareAmount.replace(',', '.')) || 0) * 100);
    return (
      <Sheet visible={visible} onClose={onClose} title={fr ? 'Payé sur Square' : 'Paid on Square'}
        subtitle={fr ? 'Encaissez sur le terminal Square, puis notez le montant et le no de reçu.' : 'Charge on the Square terminal, then note the amount and the receipt number.'}
        secondary={{ label: fr ? 'Retour' : 'Back', onPress: () => setMode('cart') }}
        primary={{ label: fr ? 'Enregistrer le paiement' : 'Record payment', onPress: recordSquare, disabled: cents <= 0 || !visitOrders.length, loading: square.isPending }}>
        <View className="gap-[16px]">
          <TextField label={fr ? 'Montant ($)' : 'Amount ($)'} hint={`${fr ? 'Panier' : 'Cart'}: ${money(total)}`} value={squareAmount} onChangeText={setSquareAmount}
            keyboardType="decimal-pad" placeholder={(total / 100).toFixed(2)} />
          <TextField label={fr ? 'No de reçu Square' : 'Square receipt #'} value={squareRef} onChangeText={setSquareRef} autoCapitalize="characters" autoCorrect={false} />
        </View>
      </Sheet>
    );
  }

  // ── Link on screen ────────────────────────────────────────────────────
  if (checkout && !stale) {
    return (
      <Sheet visible={visible} onClose={onClose} wide title={fr ? 'Payer sur leur téléphone' : 'Pay on their phone'}
        subtitle={fr ? 'Ils scannent le code avec l’appareil photo et paient avec Apple Pay ou une carte.' : 'They scan with the camera and pay with Apple Pay or any card.'}
        secondary={{ label: fr ? 'Payé sur Square' : 'Paid on Square', onPress: () => { setSquareAmount((checkout.totalCents / 100).toFixed(2)); setMode('square'); } }}
        primary={{ label: fr ? 'Partager le lien' : 'Share the link', onPress: shareLink }}>
        <View className="flex-row gap-[32px] items-center">
          <View className="p-[12px] bg-bg-page border border-border rounded-lg">
            <QrCode value={checkout.invoiceUrl} size={300} accessibilityLabel={fr ? 'Code QR du lien de paiement' : 'Payment link QR code'} />
          </View>
          <View className="flex-1 gap-[16px]">
            <KeyValue mono rows={[
              ...(checkout.orderNumber ? [{ label: fr ? 'Commande' : 'Order', value: checkout.orderNumber }] : []),
              { label: fr ? 'Total, taxes incluses' : 'Total incl. tax', value: <Text className="text-heading-lg text-text-primary" style={{ fontVariant: ['tabular-nums'] }}>{money(checkout.totalCents)}</Text> },
            ]} />
            <View className="flex-row items-center gap-[10px]">
              {payment.isError ? <Badge tone="warning" dot>{fr ? 'Statut indisponible, on réessaie' : 'Can’t check status, retrying'}</Badge>
                : <><ActivityIndicator color={kitColors.iconMuted} /><Text className="text-body-md text-text-secondary">{fr ? 'En attente du paiement…' : 'Waiting for payment…'}</Text></>}
            </View>
            <Text className="text-body-sm text-text-tertiary" numberOfLines={2} selectable>{checkout.invoiceUrl}</Text>
            <View className="flex-row gap-[8px]">
              <Button label={fr ? 'Partager' : 'Share'} icon={Share2} size="sm" onPress={shareLink} />
              <Button label={fr ? 'Annuler le lien' : 'Cancel link'} icon={Trash2} size="sm" variant="danger" loading={cancel.isPending}
                onPress={async () => {
                  await cancel.mutateAsync(checkout.orderId).catch(() => undefined);
                  setCheckout(null);
                }} />
            </View>
          </View>
        </View>
      </Sheet>
    );
  }

  // ── Cart ──────────────────────────────────────────────────────────────
  return (
    <Sheet visible={visible} onClose={onClose} wide title={fr ? 'Paiement' : 'Checkout'}
      subtitle={visitOrders.length ? (fr ? 'Les commandes de cette visite. Les taxes sont calculées au lien.' : 'Orders from this visit. Tax is added on the payment link.') : (fr ? 'Aucune commande dans cette visite.' : 'No orders in this visit yet.')}
      secondary={{ label: fr ? 'Payé sur Square' : 'Paid on Square', onPress: () => { setSquareAmount((quote / 100).toFixed(2)); setMode('square'); }, disabled: !visitOrders.length }}
      primary={{ label: stale ? (fr ? 'Nouveau lien' : 'Make a new link') : (fr ? 'Code QR pour payer' : 'Show QR to pay'), onPress: makeLink, disabled: !visitOrders.length, loading: create.isPending || cancel.isPending }}>
      <View className="gap-[20px]">
        {stale ? <Badge tone="warning" dot>{fr ? 'Le panier a changé depuis le dernier lien' : 'The cart changed since the last link'}</Badge> : null}
        {visitOrders.length ? (
          <Section padded={false}>
            {visitOrders.map((o, i) => (
              <ListRow key={o.rxOrderId} divider={i > 0} title={o.productName}
                subtitle={o.attributes.find((a) => a.key === '_lensType')?.value ?? undefined}
                trailing={
                  <View className="flex-row items-center gap-[12px]">
                    <Text className="text-body-md text-text-primary" style={{ fontVariant: ['tabular-nums'] }}>{money(o.quoteCents)}</Text>
                    <Button label={fr ? 'Retirer' : 'Remove'} size="sm" variant="ghost" onPress={() => removeVisitOrder(o.rxOrderId)}
                      accessibilityLabel={`${fr ? 'Retirer' : 'Remove'} ${o.productName}`} />
                  </View>
                } />
            ))}
            <ListRow divider title={fr ? 'Sous-total' : 'Subtotal'}
              trailing={<Text className="text-heading-md text-text-primary" style={{ fontVariant: ['tabular-nums'] }}>{money(quote)}</Text>} />
          </Section>
        ) : (
          <View className="flex-row items-center gap-[10px]">
            <QrIcon size={20} color={kitColors.iconMuted} />
            <Text className="flex-1 text-body-md text-text-tertiary">
              {fr ? 'Commandez une monture aimée (étape Devis) : elle apparaît ici.' : 'Order a loved frame (Quote step) and it shows up here.'}
            </Text>
          </View>
        )}
        <Section padded={false}>{insuranceRow}</Section>
        <View className="flex-row items-center gap-[8px]">
          <CreditCard size={16} color={kitColors.iconMuted} />
          <Text className="flex-1 text-body-sm text-text-tertiary">
            {fr ? 'Aucune carte ne passe par l’iPad. Retirer une ligne ne supprime pas la commande dans Commandes.' : 'No card touches the iPad. Removing a line doesn’t delete the order from Orders.'}
          </Text>
        </View>
      </View>
    </Sheet>
  );
}
