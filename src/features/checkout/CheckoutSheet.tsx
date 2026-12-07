/**
 * D1 · Checkout from the iPad. The visit cart (Rx orders made in this visit) becomes one
 * Foundry sale with a Shopify payment link. The client scans the QR and pays on their own
 * phone (Apple Pay, any card); the sheet watches the sale and turns green when it's paid.
 * Square stays the backup: "Paid on Square" records the amount and the Square receipt #.
 * Then the receipt (D3): send now, date it later, or print.
 */
import { useEffect, useRef, useState } from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { CheckCircle2, CreditCard, Mail, MessageSquare, QrCode as QrIcon, ShieldCheck, Trash2 } from 'lucide-react-native';
import { Badge, Button, KeyValue, ListRow, QrCode, Section, Sheet, TextField, formatDollars, kitColors } from '@/src/ui/kit';
import { toast } from '@/src/ui/useToastStore';
import { describeError } from '@/src/ui/kit/states';
import { APIError } from '@/src/api/client';
import { useLangStore } from '@/src/i18n';
import { useSessionStore } from '@/src/features/session/useSessionStore';
import { useLayout } from '@/src/ui/layout';
import {
  cartQuoteCents, checkoutIsStale, linesMissingVariant, newIdempotencyKey,
  useCancelCheckout, useCheckoutStatus, useCreateCheckout, useRecordSquarePayment, useSendCheckoutLink, validSendTarget,
  type SendChannel,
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

function sentLabel(s: { channel: SendChannel; to: string; at: string }, fr: boolean): string {
  const time = new Date(s.at).toLocaleTimeString(fr ? 'fr-CA' : 'en-CA', { hour: 'numeric', minute: '2-digit' });
  const how = s.channel === 'email' ? (fr ? 'par courriel' : 'by email') : (fr ? 'par texto' : 'by text');
  return fr ? `Envoyé ${how}${s.to ? ` à ${s.to}` : ''}, ${time}` : `Sent ${how}${s.to ? ` to ${s.to}` : ''} at ${time}`;
}

export function CheckoutSheet({ visible, onClose, client, insurance, onInsurance }: Props) {
  const lang = useLangStore((s) => s.uiLang);
  const fr = lang === 'fr';
  const { visitOrders, removeVisitOrder, checkout, setCheckout, sessionId, visitPrescriptionId, framesTried, setStep } = useSessionStore();
  const create = useCreateCheckout();
  const cancel = useCancelCheckout();
  const square = useRecordSquarePayment();
  const [mode, setMode] = useState<'cart' | 'square'>('cart');
  const narrow = useLayout().size === 'compact';
  const [squareAmount, setSquareAmount] = useState('');
  const [squareRef, setSquareRef] = useState('');
  const send = useSendCheckoutLink();
  // Which way the link is being sent (the address field is open), and what was sent last.
  const [sendVia, setSendVia] = useState<SendChannel | null>(null);
  const [sendTo, setSendTo] = useState('');
  const [sent, setSent] = useState<{ channel: SendChannel; to: string; at: string } | null>(null);

  const stale = checkoutIsStale(checkout, visitOrders);
  const paid = !!checkout?.paidAt;
  const status = useCheckoutStatus(client.id, checkout && !paid ? checkout.orderId : null, visible && !!checkout && !paid && !stale);
  const paidNow = status.data?.state === 'paid';
  useEffect(() => {
    // Foundry saw the payment (Shopify's paid webhook): lock the cart with the real total.
    const d = status.data;
    if (checkout && !checkout.paidAt && paidNow && d) {
      setCheckout({
        ...checkout,
        totalCents: d.totalCents ?? checkout.totalCents,
        orderNumber: d.orderNumber ?? checkout.orderNumber,
        paidAt: d.paidAt ?? new Date().toISOString(),
        paidBy: d.paymentMethod === 'square' ? 'square' : 'link',
      });
    }
  }, [paidNow]); // eslint-disable-line react-hooks/exhaustive-deps

  const quote = cartQuoteCents(visitOrders);
  const total = checkout && !stale ? checkout.totalCents : quote;
  const noVariant = linesMissingVariant(visitOrders);
  const payable = visitOrders.length > noVariant.length;
  // One key per checkout attempt: a retry after a dropped connection gets the same sale back.
  const createKey = useRef<string | null>(null);

  /** Make the Foundry order + invoice link for the cart as it is now. */
  const createCheckout = async () => {
    if (checkout && stale && !paid) await cancel.mutateAsync({ clientId: client.id, orderId: checkout.orderId }).catch(() => undefined);
    createKey.current ??= newIdempotencyKey('checkout');
    try {
      const r = await create.mutateAsync({
        clientId: client.id, tryOnSessionId: sessionId, orders: visitOrders,
        locale: lang === 'fr' ? 'fr' : 'en', prescriptionId: visitPrescriptionId, idempotencyKey: createKey.current,
      });
      createKey.current = null;
      const next = { orderId: r.orderId, orderNumber: r.orderNumber, invoiceUrl: r.invoiceUrl, totalCents: r.totalCents ?? r.subtotalCents, rxOrderIds: visitOrders.map((o) => o.rxOrderId) };
      setCheckout(next);
      return next;
    } catch (e) {
      if (e instanceof APIError) createKey.current = null; // Foundry answered: a new attempt is a new key
      throw e;
    }
  };

  const checkoutError = (e: unknown) => {
    if (e instanceof APIError && (e.status === 405 || e.code === 'PARSE_ERROR')) {
      return fr ? 'Ce Foundry n’a pas encore le paiement en magasin.' : 'This Foundry doesn’t have in-store checkout yet.';
    }
    if (e instanceof APIError && e.code === 'SHOPIFY_WRITE_BLOCKED') {
      return fr ? 'Les liens de paiement sont désactivés pour cette boutique.' : 'Payment links are switched off for this store.';
    }
    if (e instanceof APIError && e.code === 'DRAFT_ORDER_FAILED') {
      // Shopify refused the draft: retrying won't help, so say what Shopify said and the way out.
      return fr
        ? `Shopify a refusé la commande (${e.message}). Encaissez au terminal Square et prévenez un gestionnaire.`
        : `Shopify refused the order (${e.message}). Take it on the Square terminal and tell a manager.`;
    }
    if (e instanceof APIError && e.code === 'STORE_OPTION_NOT_SOLD') {
      return fr
        ? `Shopify ne peut pas encore vendre : ${e.message}. Choisissez une autre option ou encaissez au terminal Square.`
        : `Shopify can’t sell this option yet: ${e.message}. Pick another option, or take it on the Square terminal.`;
    }
    // Foundry's 409s say what it refused (a product no longer sold, options not offered, an Rx order taken):
    // show that, not the generic "someone else updated this".
    if (e instanceof APIError && e.status === 409 && e.message) return e.message;
    return describeError(e).message;
  };

  const makeLink = async () => {
    try {
      await createCheckout();
    } catch (e) {
      const blocked = e instanceof APIError && (e.code === 'SHOPIFY_WRITE_BLOCKED' || e.status === 405 || e.code === 'PARSE_ERROR');
      toast.error(fr ? 'Lien non créé' : 'Couldn’t make the payment link', checkoutError(e));
      if (blocked) setMode('square');
    }
  };


  const openSend = (channel: SendChannel) => {
    setSendVia(channel);
    setSendTo((channel === 'email' ? client.email : client.phone) ?? '');
  };

  const sendLink = async () => {
    if (!checkout || !sendVia || !validSendTarget(sendVia, sendTo)) return;
    const channel = sendVia;
    try {
      const r = await send.mutateAsync({
        clientId: client.id, orderId: checkout.orderId, channel, to: sendTo,
        onFile: channel === 'email' ? client.email : client.phone, locale: fr ? 'fr' : 'en',
      });
      setSent({ channel, to: r.to ?? sendTo.trim(), at: r.sentAt ?? new Date().toISOString() });
      setSendVia(null);
      toast.success(fr ? 'Lien envoyé' : 'Link sent', r.to ?? sendTo.trim());
    } catch (e) {
      const code = e instanceof APIError ? e.code : null;
      if (code === 'VALIDATION' || code === 'CONFLICT') {
        toast.error(fr ? 'Lien non envoyé' : 'Couldn’t send the link', describeError(e).message);
        return;
      }
      // Foundry couldn't send it. No hand-off to Mail or Messages: staff try the other channel, or the QR.
      toast.error(
        fr ? 'Lien non envoyé' : 'Couldn’t send the link',
        code === 'SHOPIFY_WRITE_BLOCKED' ? checkoutError(e)
          : channel === 'sms'
          ? (fr ? 'Les textos ne sont pas configurés pour cette boutique. Envoyez-le par courriel, ou faites scanner le code.' : 'Texting isn’t set up for this store. Email it instead, or have them scan the code.')
          : (fr ? 'Le courriel n’est pas parti. Réessayez, ou faites scanner le code.' : 'The email didn’t go out. Try again, or have them scan the code.'),
      );
    }
  };

  const recordSquare = async () => {
    const cents = Math.round((parseFloat(squareAmount.replace(',', '.')) || 0) * 100);
    if (cents <= 0) return;
    try {
      // Square pays the same Foundry order (and voids its link); make the order first if there's none.
      const target = checkout && !stale ? checkout : await createCheckout();
      const r = await square.mutateAsync({ clientId: client.id, orderId: target.orderId, amountCents: cents, reference: squareRef });
      setCheckout({ ...target, totalCents: r.totalCents ?? cents, paidAt: new Date().toISOString(), paidBy: 'square' });
      setMode('cart');
      toast.success(fr ? 'Paiement Square enregistré' : 'Square payment recorded', money(cents));
    } catch (e) {
      toast.error(fr ? 'Paiement non enregistré' : 'Couldn’t record the payment', checkoutError(e));
    }
  };

  const insuranceRow = (
    <ListRow
      title={fr ? 'Assurance (facultatif)' : 'Insurance (optional)'}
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
        primary={{ label: fr ? 'Enregistrer le paiement' : 'Record payment', onPress: recordSquare, disabled: cents <= 0 || !payable, loading: square.isPending || create.isPending }}>
        <View className="gap-[16px]">
          <TextField label={fr ? 'Montant ($)' : 'Amount ($)'} hint={`${fr ? 'Panier, avant taxes' : 'Cart, before tax'}: ${money(total)}. ${fr ? 'Entrez le montant encaissé, taxes incluses.' : 'Enter what Square charged, tax included.'}`} value={squareAmount} onChangeText={setSquareAmount}
            keyboardType="decimal-pad" placeholder={(total / 100).toFixed(2)} />
          <TextField label={fr ? 'No de reçu Square' : 'Square receipt #'} value={squareRef} onChangeText={setSquareRef} autoCapitalize="characters" autoCorrect={false} />
        </View>
      </Sheet>
    );
  }

  // ── Link on screen ────────────────────────────────────────────────────
  if (checkout && !stale) {
    const last = sent ?? (status.data?.lastSentAt && status.data.lastSentChannel ? { channel: status.data.lastSentChannel, to: '', at: status.data.lastSentAt } : null);
    const sentLine = last ? sentLabel(last, fr) : null;
    return (
      <Sheet visible={visible} onClose={onClose} wide title={fr ? 'Payer sur leur téléphone' : 'Pay on their phone'}
        subtitle={fr ? 'Ils scannent le code avec l’appareil photo et paient avec Apple Pay ou une carte.' : 'They scan with the camera and pay with Apple Pay or any card.'}
        secondary={{ label: fr ? 'Payé sur Square' : 'Paid on Square', onPress: () => { setSquareAmount((checkout.totalCents / 100).toFixed(2)); setMode('square'); } }}
        primary={sendVia
          ? { label: fr ? 'Envoyer' : 'Send', onPress: sendLink, disabled: !validSendTarget(sendVia, sendTo), loading: send.isPending }
          : { label: fr ? 'Envoyer par courriel' : 'Email the link', onPress: () => openSend('email') }}>
        {/* Narrow iPads: the code on top, the rest under it; side by side there is no room to read. */}
        <View className={narrow ? 'gap-[24px] items-center' : 'flex-row gap-[32px] items-start'}>
          <View className="p-[12px] bg-bg-page border border-border rounded-lg">
            <QrCode value={checkout.invoiceUrl} size={narrow ? 240 : 300} accessibilityLabel={fr ? 'Code QR du lien de paiement' : 'Payment link QR code'} />
          </View>
          <View className={narrow ? 'self-stretch gap-[16px]' : 'flex-1 gap-[16px]'}>
            <KeyValue mono rows={[
              ...(checkout.orderNumber ? [{ label: fr ? 'Commande' : 'Order', value: checkout.orderNumber }] : []),
              { label: fr ? 'Sous-total (taxes au paiement)' : 'Subtotal (tax added at payment)', value: <Text className="text-heading-lg text-text-primary" style={{ fontVariant: ['tabular-nums'] }}>{money(checkout.totalCents)}</Text> },
            ]} />
            <View className="flex-row items-center gap-[10px]">
              {status.isError ? <Badge tone="warning" dot>{fr ? 'Statut indisponible, on réessaie' : 'Can’t check status, retrying'}</Badge>
                : <><ActivityIndicator color={kitColors.iconMuted} /><Text className="text-body-md text-text-secondary">{fr ? 'En attente du paiement…' : 'Waiting for payment…'}</Text></>}
            </View>
            <Section title={fr ? 'Ou envoyez-leur le lien' : 'Or send them the link'}>
              <View className="gap-[12px]">
                <View className="flex-row flex-wrap gap-[8px]">
                  <Button label={fr ? 'Courriel' : 'Email'} icon={Mail} size="sm" variant={sendVia === 'email' ? 'primary' : 'secondary'} onPress={() => openSend('email')} />
                  <Button label={fr ? 'Texto' : 'Text'} icon={MessageSquare} size="sm" variant={sendVia === 'sms' ? 'primary' : 'secondary'} onPress={() => openSend('sms')} />
                </View>
                {sendVia ? (
                  <TextField
                    label={sendVia === 'email' ? (fr ? 'Courriel du client' : 'Client’s email') : (fr ? 'Cellulaire du client' : 'Client’s mobile')}
                    hint={fr ? 'Le même lien que le code QR. Corrigez l’adresse au besoin : la fiche ne change pas.' : 'The same link as the QR. Fix the address if needed: their file isn’t changed.'}
                    value={sendTo} onChangeText={setSendTo} autoFocus autoCorrect={false} autoCapitalize="none"
                    keyboardType={sendVia === 'email' ? 'email-address' : 'phone-pad'} returnKeyType="send" onSubmitEditing={sendLink} />
                ) : null}
                {sentLine ? <Badge tone="success" dot>{sentLine}</Badge> : null}
              </View>
            </Section>
            <View className="flex-row">
              <Button label={fr ? 'Annuler le lien' : 'Cancel link'} icon={Trash2} size="sm" variant="danger" loading={cancel.isPending}
                onPress={async () => {
                  await cancel.mutateAsync({ clientId: client.id, orderId: checkout.orderId }).catch(() => undefined);
                  setSent(null); setSendVia(null);
                  setCheckout(null);
                }} />
            </View>
          </View>
        </View>
      </Sheet>
    );
  }

  // ── Nothing to pay for yet ────────────────────────────────────────────
  // Payment is for an order. With none in this visit, say what to do and take them there,
  // instead of a muted pay button beside the insurance row (which read as "insurance required").
  if (!visitOrders.length) {
    const loved = framesTried.some((f) => f.verdict === 'loved' || f.verdict === 'liked');
    const to = loved ? 'quote' : 'frames';
    return (
      <Sheet visible={visible} onClose={onClose} title={fr ? 'Rien à encaisser pour l’instant' : 'Nothing to pay for yet'}
        subtitle={fr ? 'Le paiement se fait sur une commande. Cette visite n’en a pas encore.' : 'Payment is taken on an order. This visit has none yet.'}
        primary={{ label: loved ? (fr ? 'Aller au devis' : 'Go to Quote') : (fr ? 'Choisir une monture' : 'Pick a frame'), onPress: () => { setStep(to); onClose(); } }}>
        <View className="gap-[14px]">
          {[
            fr ? '1. Montures : marquez celle qu’ils prennent « J’adore ».' : '1. Frames: mark the one they’re taking as Love.',
            fr ? '2. Devis : choisissez les verres, puis « Créer et encaisser ».' : '2. Quote: choose the lenses, then “Create order and pay”.',
            fr ? '3. Le code QR pour payer s’affiche. L’assurance n’est pas requise.' : '3. The QR to pay comes up. Insurance is not needed.',
          ].map((line, i) => (
            <Text key={line} className={`text-body-md ${(loved ? i === 1 : i === 0) ? 'text-text-primary' : 'text-text-tertiary'}`}>{line}</Text>
          ))}
        </View>
      </Sheet>
    );
  }

  // ── Cart ──────────────────────────────────────────────────────────────
  return (
    <Sheet visible={visible} onClose={onClose} wide title={fr ? 'Paiement' : 'Checkout'}
      subtitle={visitOrders.length ? (fr ? 'Les commandes de cette visite. Les taxes sont calculées au lien.' : 'Orders from this visit. Tax is added on the payment link.') : (fr ? 'Aucune commande dans cette visite.' : 'No orders in this visit yet.')}
      secondary={{ label: fr ? 'Payé sur Square' : 'Paid on Square', onPress: () => { setSquareAmount((quote / 100).toFixed(2)); setMode('square'); }, disabled: !payable }}
      primary={{ label: stale ? (fr ? 'Nouveau lien' : 'Make a new link') : (fr ? 'Code QR pour payer' : 'Show QR to pay'), onPress: makeLink, disabled: !payable, loading: create.isPending || cancel.isPending }}>
      <View className="gap-[20px]">
        {noVariant.length ? (
          <Badge tone="warning" dot>
            {fr ? `Sans variante, pas au paiement : ${noVariant.map((o) => o.productName).join(', ')}. Recommandez depuis Montures.` : `No variant, left out of checkout: ${noVariant.map((o) => o.productName).join(', ')}. Reorder from Frames.`}
          </Badge>
        ) : null}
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
