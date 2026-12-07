/**
 * Visit spine UI (V2 1.1): the step rail and the non-Frames steps. The Frames step is the
 * existing catalogue + tray in the visit screen. Every step reuses an existing sheet, so
 * this adds structure, not new data paths.
 */
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { View, Text, Pressable, ScrollView, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, ChevronRight, Lightbulb, Sparkles } from 'lucide-react-native';
import { useClientEnrichment } from '@/src/api/useClients';
import { usePrescriptions } from '@/src/api/usePrescriptions';
import { useMultiPairQuestionnaire } from '@/src/api/useMultiPair';
import { useSessionStore, type FrameTried } from '@/src/features/session/useSessionStore';
import { ContactEditSheet } from '@/src/features/client-profile/ContactEditSheet';
import { FitProfileEditSheet } from '@/src/features/client-profile/FitProfileEditSheet';
import { LifestyleQuestionnaireSheet, useLifestyleQuiz } from '@/src/features/client-profile/LifestyleQuestionnaireSheet';
import { answerLabel } from '@/src/features/quiz';
import { GlassPane, PressCard, glass, pageEdge } from '@/src/ui/glass';
import { Badge, Button, ChoiceChips, ListRow, Section, TextField, VerdictPicker, formatDate, formatDollars, formatPhone, kitColors } from '@/src/ui/kit';
import { useT, type TKey } from '@/src/i18n';
import type { Client, ClientProfile } from '@/src/api/clients.types';
import { VISIT_STEPS, VISIT_PURPOSES, isSunPath, nextStep, prevStep, stepDone, type StepFacts, type VisitStep } from './steps';
import { RxCaptureSheet } from '@/src/features/rx/RxCaptureSheet';
import { MeasurementsSheet } from '@/src/features/client-profile/MeasurementsSheet';
import { measurementWarnings, readMeasurements, summarize } from '@/src/features/client-profile/measurements';
import { ContactCaptureSheet } from './VisitExtras';
import { HandoffSheet } from '@/src/features/client-profile/ClientFileSheets';
import { handoffLine, readHandoff } from '@/src/features/client-profile/clientFile';
import { useLangStore } from '@/src/i18n';
import { CheckoutSheet } from '@/src/features/checkout/CheckoutSheet';
import { InsuranceFormSheet } from '@/src/features/client-profile/InsuranceFormSheet';
import { useClientInsurance } from '@/src/api/useInsurance';
import { cartQuoteCents } from '@/src/api/useCheckout';
import { useSuggestions } from '@/src/api/useSuggestions';
import { useProducts } from '@/src/api/useProducts';
import { productKey } from '@/src/api/products.types';
import { trayFrameFrom } from '@/src/features/tray/TrayFrameTools';
import { useTrayPanel } from '@/src/features/tray/TraySidebar';
import { FramePhoto } from '@/src/ui/FramePhoto';
import { toast } from '@/src/ui/useToastStore';
import { frame as frameTokens } from '@/src/ui/glass';
import { visitAdvice, type Lifestyle } from './advice';

/** What to offer, said plainly (advice.ts): one card per idea, the add-on named. */
function AdviceCards({ items }: { items: ReturnType<typeof visitAdvice> }) {
  const fr = useLangStore((st) => st.uiLang) === 'fr';
  if (!items.length) return null;
  return (
    <View className="gap-[10px]">
      <Text className="text-body-sm font-medium text-text-tertiary uppercase">{fr ? 'À proposer' : 'Worth offering'}</Text>
      {items.map((a) => (
        <View key={a.key} className="flex-row items-start gap-[12px] rounded-lg border border-info-ring bg-info-soft px-[16px] py-[12px]">
          <Lightbulb size={18} color={kitColors.icon} />
          <View className="flex-1 gap-[2px]">
            <View className="flex-row items-center gap-[8px] flex-wrap">
              <Text className="text-body-md font-medium text-text-primary">{a.title}</Text>
              {a.addOn ? <Badge tone="info">{a.addOn}</Badge> : null}
            </View>
            <Text className="text-body-sm text-text-secondary">{a.why}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

/** Visits whose picks already went into the tray, so taking them out sticks. */
const pickedFor = new Set<string>();

/**
 * Frames picked for them (Foundry's suggestions from their profile and answers) go into the tray on their own once
 * the questions are answered (owner notes, Dec 6). They are marked as suggestions and reach Foundry only once tried.
 */
function PickedForThem({ clientId, ready }: { clientId: string; ready: boolean }) {
  const fr = useLangStore((st) => st.uiLang) === 'fr';
  const { sessionId, framesTried, addFrameTried } = useSessionStore();
  const { data: suggestions } = useSuggestions(ready ? clientId : null, { limit: 12 });
  const { data: productsResponse } = useProducts({ limit: 300, offset: 0 });
  const products = useMemo(() => productsResponse?.data ?? [], [productsResponse]);
  const showTray = useTrayPanel((st) => st.show);
  useEffect(() => {
    if (!ready || !sessionId || pickedFor.has(sessionId) || !suggestions?.length || !products.length) return;
    const inTray = new Set(framesTried.map((f) => f.productId));
    const picks = suggestions
      // Foundry names the product by its own id, which the catalogue list doesn't carry: the handle is shared.
      .map((sg) => products.find((p) => (sg.handle && p.handle === sg.handle) || productKey(p) === sg.productId))
      .filter((p): p is NonNullable<typeof p> => !!p && !inTray.has(productKey(p)))
      .slice(0, 3);
    pickedFor.add(sessionId);
    if (!picks.length) return;
    picks.forEach((p, i) => addFrameTried({ ...trayFrameFrom(p), id: `${productKey(p)}-${Date.now()}-${i}`, suggested: true }));
    toast.success(fr ? `${picks.length} montures choisies pour eux` : `${picks.length} frames picked for them`, fr ? 'Elles sont au plateau.' : 'They are in the tray.');
  }, [ready, sessionId, suggestions, products, framesTried, addFrameTried, fr]);
  const picked = framesTried.filter((f) => f.suggested);
  if (!picked.length) return null;
  return (
    <View className="gap-[10px]">
      <View className="flex-row items-center gap-[8px]">
        <Sparkles size={16} color={kitColors.iconMuted} />
        <Text className="flex-1 text-body-sm font-medium text-text-tertiary uppercase">{fr ? 'Choisies pour eux · au plateau' : 'Picked for them · in the tray'}</Text>
        <Button label={fr ? 'Voir le plateau' : 'Open the tray'} size="sm" variant="secondary" onPress={() => showTray()} />
      </View>
      <View className="flex-row gap-[12px]">
        {picked.slice(0, 4).map((f) => (
          <Pressable key={f.id} onPress={() => showTray(f.id)} accessibilityRole="button" accessibilityLabel={f.productName} className="flex-1 gap-[6px] active:opacity-70">
            <View className="rounded-lg overflow-hidden" style={{ aspectRatio: 4 / 3, backgroundColor: frameTokens.photo }}>
              {f.imageUrl ? <FramePhoto url={f.imageUrl} width={400} /> : null}
            </View>
            <Text className="text-body-sm text-text-primary" numberOfLines={1}>{f.productName}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** Facts that mark steps done, from the visit store and the client's file. */
export function useStepFacts(clientId: string, client: Client | undefined): StepFacts {
  const { purposes, framesTried } = useSessionStore();
  const { data: enrichment } = useClientEnrichment(clientId);
  const { data: rx } = usePrescriptions({ clientId });
  const { data: questionnaire } = useMultiPairQuestionnaire(clientId);
  return {
    purposes,
    hasContact: !!(client?.email || client?.phone),
    hasRx: (rx?.length ?? 0) > 0,
    hasFit: !!(enrichment?.frameWidthMm && enrichment?.bridgeWidthMm),
    hasLifestyle: Array.isArray(questionnaire) ? questionnaire.length > 0 : !!questionnaire,
    framesTried: framesTried.length,
    loved: framesTried.filter((f) => f.verdict === 'loved' || f.verdict === 'liked').length,
  };
}

export function VisitStepRail({ facts }: { facts: StepFacts }) {
  const tr = useT();
  const { step, setStep } = useSessionStore();
  // The step numbers sit on the page's left edge, in line with the avatar above and the title below.
  const edge = pageEdge(useWindowDimensions().width);
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-grow-0 border-b border-border"
      contentContainerStyle={{ paddingHorizontal: edge - 9, paddingVertical: 10, gap: 6 }}>
      {VISIT_STEPS.map((s, i) => {
        const active = s === step;
        const done = stepDone(s, facts);
        return (
          <Pressable key={s} onPress={() => setStep(s)} accessibilityRole="tab" accessibilityState={{ selected: active }}
            className={`flex-row items-center gap-[8px] rounded-full pl-[9px] pr-[16px] min-h-[40px] ${active ? 'bg-bg-inverse' : ''}`}>
            <View className={`w-[22px] h-[22px] rounded-full items-center justify-center border ${active ? 'border-text-inverse' : done ? 'bg-success border-success' : 'border-border-strong'}`}>
              {done && !active ? <Check size={13} color={kitColors.inverse} strokeWidth={3} />
                : <Text className={`text-body-sm font-medium ${active ? 'text-text-inverse' : 'text-text-tertiary'}`}>{i + 1}</Text>}
            </View>
            <Text className={`text-body-md font-medium ${active ? 'text-text-inverse' : done ? 'text-text-primary' : 'text-text-secondary'}`}>
              {tr(`visit.steps.${s}` as TKey)}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** Back / Next under each step (Close has End visit instead of Next). */
export function StepFooter({ onEnd }: { onEnd: () => void }) {
  const tr = useT();
  const { step, setStep } = useSessionStore();
  const prev = prevStep(step);
  const next = nextStep(step);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // The floating tab bar sits at the foot, centred, and the iPad's home bar under it. On a
  // wide screen Back and Next flank the tab bar on its own row; on a narrow one there is
  // no room beside it, so they sit just above it. Never under either.
  const barBottom = Math.max(insets.bottom, 12) + (width < 900 ? 10 : 20);
  const BAR_H = width < 900 ? 68 : 76;
  const paddingBottom = width >= 1000 ? barBottom + (BAR_H - 44) / 2 : barBottom + BAR_H + 10;
  return (
    <View className="flex-row items-center gap-[8px] pt-[12px]" style={{ paddingBottom, paddingHorizontal: pageEdge(width) }}>
      {prev ? <Button label={tr('visit.back')} variant="ghost" onPress={() => setStep(prev)} /> : null}
      <View className="flex-1" />
      {next ? <Button label={tr('visit.next', { step: tr(`visit.steps.${next}` as TKey) })} variant="primary" onPress={() => setStep(next)} />
        : <Button label={tr('visit.endVisit')} variant="primary" onPress={onEnd} />}
    </View>
  );
}

function StepPage({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  const compact = useWindowDimensions().width < 900;
  return (
    <ScrollView className="flex-1" contentContainerStyle={{ padding: compact ? 20 : 32, paddingBottom: 48, gap: compact ? 18 : 24 }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <View className="gap-[4px]">
        <Text className="text-display-sm text-text-primary">{title}</Text>
        {hint ? <Text className="text-body-md text-text-tertiary">{hint}</Text> : null}
      </View>
      {children}
    </ScrollView>
  );
}

export function WelcomeStep({ client }: { client: Client }) {
  const tr = useT();
  const { purposes, togglePurpose, sessionNotes, setSessionNotes } = useSessionStore();
  const first = client.firstName || tr('floor.client');
  const fr = useLangStore((st) => st.uiLang) === 'fr';
  // A returning client's saved answers count here too; a new one's arrive at Lifestyle.
  const { answers } = useLifestyleQuiz(client.id);
  const advice = visitAdvice(purposes, answers as Lifestyle, fr);
  return (
    <StepPage title={tr('visit.welcomeTitle', { name: first })} hint={tr('visit.welcomeHint')}>
      <ChoiceChips
        multiple
        options={VISIT_PURPOSES.map((p) => ({ key: p, label: tr(`visit.purposes.${p}` as TKey) }))}
        value={purposes}
        onChange={(next: string[]) => {
          for (const p of VISIT_PURPOSES) if (next.includes(p) !== purposes.includes(p)) togglePurpose(p);
        }}
      />
      <AdviceCards items={advice} />
      <TextField label={tr('visit.notes')} hint={tr('visit.notesHint')} value={sessionNotes} onChangeText={setSessionNotes} placeholder={tr('visit.notesPlaceholder')} multiline />
    </StepPage>
  );
}

type FileSheet = 'contact' | 'rx' | 'rxPhoto' | 'fit' | 'measure' | null;

export function FileStep({ client }: { client: Client }) {
  const tr = useT();
  const [sheet, setSheet] = useState<FileSheet>(null);
  const { data: enrichment } = useClientEnrichment(client.id);
  const { data: rx } = usePrescriptions({ clientId: client.id });
  const latest = rx?.[0];
  const contact = [client.email, formatPhone(client.phone)].filter(Boolean).join(' · ');
  const fit = enrichment?.frameWidthMm && enrichment?.bridgeWidthMm
    ? tr('visit.fitValue', { width: enrichment.frameWidthMm, bridge: enrichment.bridgeWidthMm }) : null;

  const fr = useLangStore((st) => st.uiLang) === 'fr';
  const { purposes } = useSessionStore();
  const sun = isSunPath(purposes);
  const lastReading = readMeasurements((client as ClientProfile).enrichment?.customFields)[0];
  const measured = summarize(lastReading);
  // Uneven or missing PD / heights on the last reading; a missing PD counts once frames are going to be ordered.
  const measureWarnings = measurementWarnings(lastReading?.values ?? {}, fr, !sun && purposes.includes('glasses'));
  const row = (label: string, value: string | null, onPress: () => void, divider: boolean, opts?: { optional?: boolean; extra?: { label: string; onPress: () => void } }) => (
    <ListRow
      divider={divider}
      // Status sits on the left, with the line it belongs to: a green tick when on file, "Missing" under the label when not.
      leading={
        <View className={`w-[28px] h-[28px] rounded-full items-center justify-center ${value ? '' : 'border border-border-strong'}`} style={value ? { backgroundColor: kitColors.success } : undefined}>
          {value ? <Check size={16} color={kitColors.inverse} strokeWidth={2.5} /> : null}
        </View>
      }
      title={label}
      subtitle={value ?? (opts?.optional ? undefined : <Text className="text-body-sm mt-[2px]" style={{ color: kitColors.warning }}>{tr('visit.missing')}</Text>)}
      trailing={
        <View className="flex-row items-center gap-[10px]">
          {opts?.extra ? <Button label={opts.extra.label} size="sm" variant={value ? 'secondary' : 'primary'} onPress={opts.extra.onPress} /> : null}
          <Button label={value ? tr('visit.edit') : tr('visit.add')} size="sm" onPress={onPress} />
        </View>
      }
    />
  );

  return (
    <StepPage title={tr('visit.fileTitle')} hint={tr('visit.fileHint')}>
      <Section padded={false}>
        {row(tr('visit.contact'), contact || null, () => setSheet('contact'), false)}
        {row(tr('visit.prescription'), latest ? (latest.prescribedAt ? tr('visit.rxExam', { date: formatDate(latest.prescribedAt) ?? '' }) : tr('visit.onFile')) : null, () => setSheet('rx'), true,
          { optional: sun, extra: { label: fr ? 'Photo' : 'Photo', onPress: () => setSheet('rxPhoto') } })}
        {row(fr ? 'Mesures (EP, hauteurs, lecture)' : 'Measurements (PD, heights, reading)', measured, () => setSheet('measure'), true, { optional: true })}
        {row(tr('visit.fit'), fit, () => setSheet('fit'), true)}
      </Section>
      {measureWarnings.length ? (
        <View className="gap-[4px]">
          {measureWarnings.map((w) => <Text key={w.text} className="text-body-sm text-warning">{w.text}</Text>)}
        </View>
      ) : null}
      {!latest && !sun ? (
        <Text className="text-body-sm text-text-tertiary">
          {fr ? 'Pas d’ordonnance? Lisez leur paire actuelle au frontofocomètre (Mesures) et commencez une sélection de montures à essayer.'
            : 'No prescription? Read their current pair on the lensometer (Measurements) and start pulling frames to try.'}
        </Text>
      ) : null}
      {sun ? <Text className="text-body-sm text-text-tertiary">{fr ? 'Solaires seulement : l’ordonnance est facultative.' : 'Sunglasses only: a prescription is optional.'}</Text> : null}
      {sheet === 'contact' ? <ContactEditSheet clientId={client.id} client={client} visible onClose={() => setSheet(null)} /> : null}
      {sheet === 'rx' ? <RxCaptureSheet customerId={client.id} visible onClose={() => setSheet(null)} /> : null}
      {sheet === 'fit' ? <FitProfileEditSheet clientId={client.id} visible onClose={() => setSheet(null)} /> : null}
      {sheet === 'rxPhoto' ? (
        <RxCaptureSheet customerId={client.id} visible onClose={() => setSheet(null)}
          visitRxOrderIds={useSessionStore.getState().visitOrders.map((o) => o.rxOrderId)}
          onSaved={(_, prescriptionId) => { if (prescriptionId) useSessionStore.getState().setVisitPrescriptionId(prescriptionId); }} />
      ) : null}
      {sheet === 'measure' ? <MeasurementsSheet clientId={client.id} visible onClose={() => setSheet(null)} /> : null}
    </StepPage>
  );
}

export function LifestyleStep({ client, done }: { client: Client; done: boolean }) {
  const tr = useT();
  // null: closed. -1: the whole walk-through. 0+: one question, to fix it.
  const [at, setAt] = useState<number | null>(null);
  const { steps, answers } = useLifestyleQuiz(client.id);
  const any = steps.some((s) => answerLabel(answers, s));
  const fr = useLangStore((st) => st.uiLang) === 'fr';
  const purposes = useSessionStore((st) => st.purposes);
  const advice = any ? visitAdvice(purposes, answers as Lifestyle, fr) : [];
  return (
    <StepPage title={tr('visit.lifestyleTitle')} hint={any ? tr('visit.lifestyleReview') : tr('visit.lifestyleHint')}>
      {any ? (
        // One quiet list: the question on the left, their answer on the right. Tap a row to fix it.
        <GlassPane radius={28} frost flat className="px-[24px] py-[6px]">
          {steps.map((s, i) => {
            const label = answerLabel(answers, s);
            return (
              <Pressable key={s.key} onPress={() => setAt(i)} accessibilityRole="button" accessibilityLabel={`${s.question} ${label ?? tr('visit.lifestyleOpen')}`}
                className="flex-row items-center gap-[20px] min-h-[60px] py-[12px]" style={i ? { borderTopWidth: 1, borderTopColor: glass.row } : undefined}>
                <Text className="flex-1 text-body-lg text-text-secondary" numberOfLines={2}>{s.question}</Text>
                <Text className={`flex-1 text-body-lg text-right ${label ? 'text-text-primary' : 'text-text-tertiary'}`} style={{ fontWeight: label ? '500' : '400' }} numberOfLines={2}>{label ?? tr('visit.lifestyleOpen')}</Text>
                <ChevronRight size={18} color={kitColors.iconMuted} strokeWidth={1.5} />
              </Pressable>
            );
          })}
        </GlassPane>
      ) : null}
      <View className="flex-row">
        <Button label={any ? tr('visit.lifestyleAgain') : tr('visit.openQuestionnaire')} variant={done || any ? 'secondary' : 'primary'} size="lg" onPress={() => setAt(-1)} />
      </View>
      {/* As soon as the answers are in: what to offer, and frames picked for them already in the tray. */}
      <AdviceCards items={advice} />
      <PickedForThem clientId={client.id} ready={any} />
      {at != null ? <LifestyleQuestionnaireSheet clientId={client.id} visible startAt={at >= 0 ? at : undefined} onClose={() => setAt(null)} /> : null}
    </StepPage>
  );
}

export function CloseStep({ minutes, onEnd, client }: { minutes: number; onEnd: () => void; client?: Client }) {
  const tr = useT();
  const lang = useLangStore((st) => st.uiLang);
  const fr = lang === 'fr';
  const { framesTried, activeClientId, visitOrders, checkout } = useSessionStore();
  const clientId = client?.id ?? activeClientId;
  const [open, setOpen] = useState<null | 'contact' | 'handoff' | 'checkout' | 'insurance'>(null);
  const { data: insurance } = useClientInsurance(clientId);
  const cartCents = checkout?.paidAt ? checkout.totalCents : cartQuoteCents(visitOrders);
  const checkoutLine = checkout?.paidAt
    ? `${fr ? 'Payé' : 'Paid'} · ${formatDollars(cartCents / 100)}${checkout.paidBy === 'square' ? ' · Square' : ''}`
    : visitOrders.length
      ? `${visitOrders.length} ${fr ? (visitOrders.length > 1 ? 'commandes' : 'commande') : visitOrders.length > 1 ? 'orders' : 'order'} · ${formatDollars(cartCents / 100)}${checkout ? (fr ? ' · lien envoyé' : ' · link out') : ''}`
      : fr ? 'Aucune commande dans cette visite.' : 'No orders in this visit.';
  const handoff = handoffLine(readHandoff((client as ClientProfile | undefined)?.enrichment?.customFields), lang);
  const loved = framesTried.filter((f) => f.verdict === 'loved' || f.verdict === 'liked').length;
  return (
    <StepPage title={tr('visit.closeTitle')} hint={tr('visit.closeSummary', { tried: framesTried.length, loved, minutes })}>
      <Section padded={false}>
        <ListRow title={fr ? 'Paiement' : 'Checkout'} subtitle={checkoutLine}
          trailing={
            <View className="flex-row items-center gap-[10px]">
              {checkout?.paidAt ? <Badge tone="success" dot>{fr ? 'Payé' : 'Paid'}</Badge> : null}
              <Button label={checkout?.paidAt ? (fr ? 'Reçu' : 'Receipt') : fr ? 'Encaisser' : 'Take payment'} size="sm"
                variant={visitOrders.length && !checkout?.paidAt ? 'primary' : 'secondary'} onPress={() => setOpen('checkout')} />
            </View>
          } />
      </Section>
      <Section padded={false}>
        <ListRow title={fr ? 'Leur envoyer leur sélection' : 'Send them their choices'} subtitle={fr ? 'Leurs montures aimées, par texto ou courriel. Aucun marketing.' : 'Their loved frames by text or email. No marketing.'}
          trailing={<Button label={fr ? 'Envoyer' : 'Send'} size="sm" onPress={() => setOpen('contact')} />} />
        <ListRow divider title={fr ? 'Pour la suite' : 'Coming back for'} subtitle={handoff ?? (fr ? 'Solaires, 2e paire, voyage… pour qu’un collègue puisse continuer.' : 'Sunglasses, a second pair, travel… so a colleague can pick up.')}
          trailing={<Button label={handoff ? (fr ? 'Modifier' : 'Edit') : (fr ? 'Ajouter' : 'Add')} size="sm" onPress={() => setOpen('handoff')} />} />
      </Section>
      <View className="flex-row">
        <Button label={tr('visit.endVisit')} variant="primary" size="lg" onPress={onEnd} />
      </View>
      {open === 'contact' && clientId ? <ContactCaptureSheet visible clientId={clientId} onClose={() => setOpen(null)} /> : null}
      {open === 'handoff' && clientId ? <HandoffSheet visible clientId={clientId} onClose={() => setOpen(null)} /> : null}
      {open === 'checkout' && client ? (
        <CheckoutSheet visible client={client} insurance={insurance ?? null} onClose={() => setOpen(null)} onInsurance={() => setOpen('insurance')} />
      ) : null}
      {open === 'insurance' && clientId ? <InsuranceFormSheet visible clientId={clientId} onClose={() => setOpen('checkout')} /> : null}
    </StepPage>
  );
}

export type { VisitStep };
