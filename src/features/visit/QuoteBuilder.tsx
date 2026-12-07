/**
 * Quote step (owner, Dec 5): the whole order in one place. Every loved frame is a line;
 * lenses chosen for one frame can go on all of them, one prescription covers them all, the
 * cost adds up frame by frame, and the last button creates the orders and opens checkout.
 */
import { useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, ScrollView, useWindowDimensions } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { Check } from 'lucide-react-native';
import { useCreateRxOrder } from '@/src/api/useRxPipeline';
import { usePrescriptions } from '@/src/api/usePrescriptions';
import { useClientInsurance } from '@/src/api/useInsurance';
import { configuratorResolveQuery } from '@/src/api/useConfigurator';
import { storeFlowFor } from '@/src/api/storeFlows';
import { productKey, type Product } from '@/src/api/products.types';
import type { Client } from '@/src/api/clients.types';
import { useSessionStore, type FrameTried } from '@/src/features/session/useSessionStore';
import { CheckoutSheet } from '@/src/features/checkout/CheckoutSheet';
import { InsuranceFormSheet } from '@/src/features/client-profile/InsuranceFormSheet';
import { expiryLine, rxStatus } from '@/src/features/client-profile/tabs/rxFormat';
import { Badge, Button, KeyValue, Section, formatDate, formatDollars, kitColors } from '@/src/ui/kit';
import { toast } from '@/src/ui/useToastStore';
import { useLangStore, useT } from '@/src/i18n';
import { flowOf, frameOnly, lensesOn, quoteLines, type LensDraft } from './quote';
import { frameVariantId } from '@/src/features/products/frameVariant';
import { FrameKindBadge } from '@/src/features/tray/TrayFrameTools';
import { Image } from 'expo-image';
import { LensGuideSheet } from './LensGuide';
import { sizedImage } from '@/src/ui/imageUrl';
import { frame as frameTokens } from '@/src/ui/glass';

const money = (cents: number) => formatDollars(cents / 100);
const titleOf = (p: Product) => (typeof p.title === 'string' ? p.title : p.title?.en ?? p.title?.fr ?? '');
const idOf = (p: Product) => p.id ?? p.shopifyId;

export function QuoteBuilder({ client, products, drafts, onDrafts, onConfigure }: {
  client: Client;
  /** The whole catalogue, to find each tray frame's product and price. */
  products: Product[];
  /** Lens choices so far, by tray frame id. Kept by the visit screen so they survive a step change. */
  drafts: Record<string, LensDraft | undefined>;
  onDrafts: (next: Record<string, LensDraft | undefined>) => void;
  /** Open the lens options for one frame. */
  onConfigure: (frame: FrameTried) => void;
}) {
  const tr = useT();
  const fr = useLangStore((s) => s.uiLang) === 'fr';
  const compact = useWindowDimensions().width < 900;
  const qc = useQueryClient();
  const { framesTried, visitOrders, addVisitOrder, sessionId, visitPrescriptionId, checkout } = useSessionStore();
  const createOrder = useCreateRxOrder();
  const { data: prescriptions = [] } = usePrescriptions({ clientId: client.id });
  const { data: insurance } = useClientInsurance(client.id);

  // Ticked or not against the default: a loved frame starts in the order, a maybe starts out.
  const [toggled, setToggled] = useState<Set<string>>(new Set());
  const [rxId, setRxId] = useState<string | null>(visitPrescriptionId);
  const [busy, setBusy] = useState(false);
  const [applying, setApplying] = useState<string | null>(null);
  const [open, setOpen] = useState<null | 'checkout' | 'insurance' | 'guide'>(null);
  // The stronger eye of the chosen (or latest) prescription, so the lens guide opens on their own thickness.
  const guideRx = prescriptions.find((p) => p.id === rxId) ?? prescriptions[0];
  const guideSph = guideRx ? [guideRx.sphereOd, guideRx.sphereOs].filter((n): n is number => typeof n === 'number').sort((a, b) => Math.abs(b) - Math.abs(a))[0] ?? null : null;

  const loved = useMemo(() => framesTried.filter((f) => f.verdict === 'loved' || f.verdict === 'liked' || f.verdict === 'unsure'), [framesTried]);
  const isOut = (f: FrameTried) => (f.verdict === 'unsure') !== toggled.has(f.id);
  const rows = useMemo(() => loved.map((f) => {
    const product = products.find((p) => productKey(p) === f.productId);
    const ordered = product ? visitOrders.find((o) => o.productId === idOf(product)) : undefined;
    return { frame: f, product, ordered, baseCents: product?.priceMin ? Math.round(Number(product.priceMin) * 100) : 0 };
  }), [loved, products, visitOrders]);

  const toOrder = rows.filter((r) => !r.ordered && !isOut(r.frame) && r.product);
  const { lines, subtotalCents } = quoteLines(toOrder.map((r) => ({ id: r.frame.id, name: r.frame.productName, baseCents: r.baseCents })), drafts);
  const orderedCents = visitOrders.reduce((sum, o) => sum + o.quoteCents, 0);
  // An order already made without a variant gets its frame's variant, so it can be paid.
  useEffect(() => {
    for (const o of visitOrders) {
      if (o.variantId) continue;
      const product = products.find((p) => idOf(p) === o.productId);
      if (product) void frameVariantId(qc, product).then((variantId) => { if (variantId) addVisitOrder({ ...o, variantId }); });
    }
  }, [visitOrders, products, addVisitOrder, qc]);
  const paid = !!checkout?.paidAt;

  /** The lenses chosen for one frame, on every other frame that takes the same lens options. */
  const applyToAll = async (fromId: string) => {
    const from = drafts[fromId];
    const flow = flowOf(from);
    if (!from || !flow) return;
    setApplying(fromId);
    const next = { ...drafts };
    let skipped = 0;
    for (const r of toOrder) {
      if (r.frame.id === fromId || !r.product) continue;
      try {
        const resolved = await qc.fetchQuery(configuratorResolveQuery(idOf(r.product)));
        const web = resolved.channels[0]?.flowId;
        // Quotes name the store's copy of a flow; older ones the website flow itself.
        if (web && (web === flow || storeFlowFor(web) === flow)) next[r.frame.id] = lensesOn(r.baseCents, from);
        else skipped += 1;
      } catch {
        skipped += 1;
      }
    }
    onDrafts(next);
    setApplying(null);
    if (skipped) {
      toast.warning(
        fr ? 'Pas sur toutes les montures' : 'Not on every frame',
        fr ? `${skipped} monture(s) ont d’autres options de verres. Réglez-les une à une.` : `${skipped} frame${skipped > 1 ? 's take' : ' takes'} different lens options. Set ${skipped > 1 ? 'those' : 'it'} one by one.`,
      );
    } else {
      toast.success(fr ? 'Verres appliqués à toutes' : 'Lenses on every frame');
    }
  };

  /** Create an order per frame, then open checkout. Frames already ordered are left as they are. */
  const createAndPay = async () => {
    if (busy) return;
    setBusy(true);
    try {
      for (const r of toOrder) {
        const product = r.product!;
        const draft = drafts[r.frame.id] ?? frameOnly(r.baseCents);
        // A frame can reach the tray without its variant; the order needs one to be paid.
        const variantId = r.frame.variantId ?? await frameVariantId(qc, product);
        const order = await createOrder.mutateAsync({
          clientId: client.id, productId: idOf(product), productName: titleOf(product), variantId, sessionId,
          prescriptionId: flowOf(draft) ? rxId : null, notes: '', cart: draft.cart, price: draft.price,
        });
        addVisitOrder({
          rxOrderId: order.id, productId: idOf(product), productName: titleOf(product), variantId,
          attributes: draft.cart.attributes, addonLines: draft.cart.addonLines, configData: draft.cart.configData,
          quoteCents: Math.round(draft.price.total), createdAt: Date.now(),
        });
      }
      setOpen('checkout');
    } catch {
      toast.error(fr ? 'Commande non créée' : 'Couldn’t create the order', fr ? 'Vérifiez la connexion et réessayez. Rien n’est perdu.' : 'Check the connection and try again. Nothing was lost.');
    } finally {
      setBusy(false);
    }
  };

  const rxOptions = [
    { id: null as string | null, title: fr ? 'Sans ordonnance' : 'No prescription', sub: fr ? 'Solaires ou verres plano' : 'Sunglasses or plano lenses', badge: null as null | ReturnType<typeof rxStatus> },
    ...prescriptions.map((rx) => ({
      id: rx.id as string | null,
      title: rx.prescribedAt ? `${fr ? 'Examen' : 'Exam'} ${formatDate(rx.prescribedAt)}` : fr ? 'Ordonnance' : 'Prescription',
      sub: [rx.prescribedBy, rx.clinicName, expiryLine(rx, fr)].filter(Boolean).join(' · ') || (fr ? 'Prescripteur non noté' : 'Prescriber not recorded'),
      badge: rxStatus(rx),
    })),
  ];
  const anyLenses = toOrder.some((r) => flowOf(drafts[r.frame.id]));
  const totalCents = subtotalCents + orderedCents;

  return (
    <ScrollView className="flex-1" contentContainerStyle={{ padding: compact ? 20 : 32, paddingBottom: 48, gap: compact ? 18 : 24 }} keyboardShouldPersistTaps="handled">
      <View className="flex-row items-start gap-[16px]">
        <View className="flex-1 gap-[4px]">
          <Text className="text-display-sm text-text-primary">{tr('visit.quoteTitle')}</Text>
          <Text className="text-body-md text-text-tertiary">{tr('visit.quoteHint')}</Text>
        </View>
        <Button label={fr ? 'Guide des verres' : 'Lens guide'} size="sm" variant="secondary" onPress={() => setOpen('guide')} />
      </View>
      {open === 'guide' ? <LensGuideSheet visible sph={guideSph} onClose={() => setOpen(null)} /> : null}

      {rows.length === 0 ? (
        <Text className="text-body-md text-text-tertiary">{tr('visit.quoteEmpty')}</Text>
      ) : (
        <View className={compact ? 'gap-[18px]' : 'flex-row items-start gap-[24px]'}>
          <View className={compact ? 'gap-[18px]' : 'flex-1 gap-[24px]'}>
            <Section title={fr ? 'Montures' : 'Frames'} count={rows.length} padded={false}>
              {rows.map((r) => {
                const draft = drafts[r.frame.id];
                const out = isOut(r.frame);
                const lensLine = r.ordered
                  ? (fr ? 'Commande créée, au paiement' : 'Order created, in checkout')
                  : !r.product ? (fr ? 'Introuvable au catalogue' : 'Not found in the catalogue')
                  : flowOf(draft) ? (draft!.price.pricingLines.map((l) => l.label).join(', ') || (fr ? 'Verres choisis' : 'Lenses chosen'))
                  : fr ? 'Monture seule pour l’instant' : 'Frame only so far';
                return (
                  <View key={r.frame.id} className="px-[28px] py-[14px] gap-[12px]">
                    <View className="flex-row items-center gap-[14px]">
                      <Pressable
                        onPress={() => setToggled((s) => { const n = new Set(s); if (n.has(r.frame.id)) n.delete(r.frame.id); else n.add(r.frame.id); return n; })}
                        disabled={!!r.ordered || !r.product}
                        accessibilityRole="checkbox" accessibilityState={{ checked: !out, disabled: !!r.ordered }}
                        accessibilityLabel={fr ? `${r.frame.productName} dans la commande` : `${r.frame.productName} in the order`} hitSlop={12}
                      >
                        <View className={`w-[26px] h-[26px] rounded-full items-center justify-center ${out || !r.product ? 'border border-border-strong' : 'bg-accent'}`}>
                          {out || !r.product ? null : <Check size={15} color={kitColors.inverse} strokeWidth={3} />}
                        </View>
                      </Pressable>
                      <View className="w-[72px] h-[50px] rounded-md overflow-hidden" style={{ backgroundColor: frameTokens.photo, opacity: out ? 0.5 : 1 }}>
                        {r.frame.imageUrl ? <Image source={{ uri: sizedImage(r.frame.imageUrl, 256) }} accessibilityIgnoresInvertColors style={{ width: '100%', height: '100%' }} contentFit="cover" /> : null}
                      </View>
                      <View className="flex-1 gap-[2px]">
                        <View className="flex-row items-center gap-[8px] flex-wrap">
                          <Text className={`text-body-lg flex-shrink ${out ? 'text-text-tertiary' : 'text-text-primary'}`} numberOfLines={1}>{r.frame.productName}</Text>
                          <FrameKindBadge frame={r.frame} products={products} fr={fr} />
                          {r.frame.verdict === 'unsure' ? <Badge tone="neutral">{fr ? 'Peut-être' : 'Maybe'}</Badge> : null}
                        </View>
                        <Text className="text-body-sm text-text-secondary" numberOfLines={2}>{lensLine}</Text>
                      </View>
                      {r.ordered ? <Badge tone="success" dot>{money(r.ordered.quoteCents)}</Badge>
                        : <Text className="text-body-lg text-text-primary" style={{ fontVariant: ['tabular-nums'] }}>{money(draft ? r.baseCents + (draft.price.total - draft.price.basePrice) : r.baseCents)}</Text>}
                    </View>
                    {r.ordered || out || !r.product ? null : (
                      <View className="flex-row flex-wrap gap-[8px] pl-[40px]">
                        <Button label={flowOf(draft) ? (fr ? 'Modifier les verres' : 'Change lenses') : (fr ? 'Ajouter des verres' : 'Add lenses')} size="sm" variant={flowOf(draft) ? 'secondary' : 'primary'} onPress={() => onConfigure(r.frame)} />
                        {flowOf(draft) && toOrder.length > 1 ? (
                          <Button label={fr ? 'Appliquer à toutes' : 'Apply to all'} size="sm" loading={applying === r.frame.id} onPress={() => void applyToAll(r.frame.id)} />
                        ) : null}
                        {flowOf(draft) ? <Button label={fr ? 'Retirer' : 'Remove lenses'} size="sm" variant="ghost" onPress={() => onDrafts({ ...drafts, [r.frame.id]: undefined })} /> : null}
                      </View>
                    )}
                  </View>
                );
              })}
            </Section>

            {anyLenses ? (
              <Section title={fr ? 'Ordonnance, pour toutes les montures' : 'Prescription, for every frame'} padded={false}>
                {rxOptions.map((o) => {
                  const on = rxId === o.id;
                  return (
                    <Pressable key={o.id ?? 'none'} onPress={() => setRxId(o.id)} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${o.title}, ${o.sub}`}>
                      {({ pressed }) => (
                        // The radio shows the choice; a grey band across the row read as a stray highlight.
                        <View className={`flex-row items-center gap-[14px] px-[28px] min-h-[64px] py-[10px] ${pressed ? 'bg-bg-subtle' : ''}`}>
                          <View className={`w-[22px] h-[22px] rounded-full items-center justify-center ${on ? 'bg-accent' : 'border border-border-strong'}`}>
                            {on ? <Check size={14} color={kitColors.inverse} strokeWidth={3} /> : null}
                          </View>
                          <View className="flex-1">
                            <Text className="text-body-md font-medium text-text-primary">{o.title}</Text>
                            <Text className="text-body-sm text-text-tertiary">{o.sub}</Text>
                          </View>
                          {o.badge ? <Badge tone={o.badge.tone}>{o.badge.label}</Badge> : null}
                        </View>
                      )}
                    </Pressable>
                  );
                })}
                {prescriptions.length === 0 ? (
                  <Text className="text-body-sm text-text-tertiary px-[28px] pt-[4px] pb-[12px]">{fr ? 'Aucune au dossier. Ajoutez-la à l’étape Dossier.' : 'None on file. Add one at the File step.'}</Text>
                ) : null}
              </Section>
            ) : null}
          </View>

          <View className={compact ? 'gap-[18px]' : 'flex-1 gap-[24px]'}>
            <Section title={fr ? 'Coût de la commande' : 'Order cost'}>
              <View className="gap-[18px]">
                {lines.map((l) => (
                  <View key={l.id} className="gap-[2px]">
                    <Text className="text-body-md font-medium text-text-primary" numberOfLines={1}>{l.name}</Text>
                    <KeyValue mono rows={[
                      { label: fr ? 'Monture' : 'Frame', value: money(l.frameCents) },
                      ...l.lenses.map((x) => ({ label: x.label, value: `+${money(x.cents)}` })),
                    ]} />
                  </View>
                ))}
                {visitOrders.length ? (
                  <KeyValue mono rows={visitOrders.map((o) => ({ label: `${o.productName} · ${fr ? 'déjà commandée' : 'already ordered'}`, value: money(o.quoteCents) }))} />
                ) : null}
                <View className="flex-row items-baseline justify-between pt-[6px]">
                  <Text className="text-body-md text-text-secondary">{fr ? 'Total avant taxes' : 'Total before tax'}</Text>
                  <Text className="text-display-sm text-text-primary" style={{ fontVariant: ['tabular-nums'] }}>{money(totalCents)}</Text>
                </View>
                <Text className="text-body-sm text-text-tertiary">{fr ? 'Les taxes s’ajoutent au paiement.' : 'Tax is added at checkout.'}</Text>
              </View>
            </Section>
            <View className="flex-row flex-wrap gap-[10px]">
              {toOrder.length ? (
                <Button label={fr ? `Créer et encaisser · ${money(totalCents)}` : `Create order and pay · ${money(totalCents)}`} variant="primary" size="lg" loading={busy} onPress={() => void createAndPay()} />
              ) : visitOrders.length ? (
                <Button label={paid ? (fr ? 'Reçu' : 'Receipt') : fr ? 'Encaisser' : 'Take payment'} variant="primary" size="lg" onPress={() => setOpen('checkout')} />
              ) : null}
            </View>
          </View>
        </View>
      )}

      {open === 'checkout' ? (
        <CheckoutSheet visible client={client} insurance={insurance ?? null} onClose={() => setOpen(null)} onInsurance={() => setOpen('insurance')} />
      ) : null}
      {open === 'insurance' ? <InsuranceFormSheet visible clientId={client.id} onClose={() => setOpen('checkout')} /> : null}
    </ScrollView>
  );
}
