/**
 * Visit additions from the gap checklist (Visit, tray and products):
 * - StyleFinderSheet: guided questions → frame suggestions.
 * - PresentationView: polished client-facing "Your selection" screen + share.
 * - ContactCaptureSheet: "Send you your choices" with a no-marketing promise.
 * - SecondPairPrompt: once more than one frame is in the tray (the tray itself is TraySidebar).
 */
import { Backdrop, glass, frame as frameTokens } from '@/src/ui/glass';
import { useLayout } from '@/src/ui/layout';
import { useMemo, useState } from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { Modal } from '@/src/ui/Modal';
import { Image } from 'expo-image';
import { sizedImage } from '@/src/ui/imageUrl';
import { Sparkles, X, Share2, ShieldCheck } from 'lucide-react-native';
import { Button, Sheet, TextField, kitColors } from '@/src/ui/kit';
import { toast } from '@/src/ui/useToastStore';
import { useLangStore, useT } from '@/src/i18n';
import { StepThrough, quizLabels, type QuizAnswers, type QuizStep } from '@/src/features/quiz';
import { useClient, useUpdateClient } from '@/src/api/useClients';
import { useSessionStore, type FrameTried } from '@/src/features/session/useSessionStore';
import { DRAFT_TAG, isDraftClient } from '@/src/features/clients/QuickClientSheet';
import { MessageSheet } from '@/src/features/messages/MessageSheet';
import { joinFrames } from '@/src/features/messages/templates';
import { STYLE_QUESTIONS, namedPicks, type StyleAnswers } from './styleFinder';

const isLoved = (f: FrameTried) => f.verdict === 'loved' || f.verdict === 'liked';

/**
 * The second pair, with its free upgrade: offered as soon as the tray holds more than one frame they haven't said
 * no to (owner notes, Dec 6: "not only when loved"). Loved frames are named first.
 */
export function SecondPairPrompt() {
  const fr = useLangStore((s) => s.uiLang) === 'fr';
  // Select the stable array, filter outside: a selector returning a new array re-renders forever.
  const frames = useSessionStore((s) => s.framesTried);
  const live = useMemo(() => {
    const kept = frames.filter((f) => f.verdict !== 'rejected');
    return [...kept.filter(isLoved), ...kept.filter((f) => !isLoved(f))];
  }, [frames]);
  if (live.length < 2) return null;
  const [a, b] = [live[0]!.productName, live[1]!.productName];
  const more = live.length - 2;
  return (
    <View className="flex-row items-start gap-[12px] rounded-lg border border-info-ring bg-info-soft px-[16px] py-[12px]">
      <Sparkles size={18} color={kitColors.icon} />
      <View className="flex-1">
        <Text className="text-body-md font-medium text-text-primary">{fr ? 'Proposez la deuxième paire' : 'Offer the second pair'}</Text>
        <Text className="text-body-sm text-text-secondary">
          {fr ? `${a} et ${b}${more ? ` (+${more})` : ''}. Pourquoi choisir? La mise à niveau des verres est offerte sur la deuxième paire.`
            : `${a} and ${b}${more ? ` (+${more})` : ''}. Why choose? The lens upgrade on the second pair is free.`}
        </Text>
      </View>
    </View>
  );
}

// ─── Style finder ────────────────────────────────────────────────────────────

export function StyleFinderSheet({ visible, onClose, initial, onApply }: {
  visible: boolean; onClose: () => void; initial: StyleAnswers; onApply: (a: StyleAnswers) => void;
}) {
  const lang = useLangStore((s) => s.uiLang);
  const tr = useT();
  // One question a screen (doc 11). The store's named picks show as a line once the answers add up.
  const steps: QuizStep[] = STYLE_QUESTIONS.map((q) => ({
    key: q.key, question: q.label[lang], options: q.options.map((o) => ({ key: o.key as string, label: o.label[lang] })),
  }));
  return (
    <StepThrough visible={visible} onClose={onClose} title={tr('quiz.styleTitle')} steps={steps}
      initial={initial as QuizAnswers}
      doneLabel={tr('quiz.styleDone')}
      note={(a) => namedPicks(a as StyleAnswers).map((p) => p.why[lang]).join('  ·  ') || null}
      onDone={(a) => { onApply(a as StyleAnswers); onClose(); }}
      onExit={(a) => { onApply(a as StyleAnswers); onClose(); }}
      labels={quizLabels(tr)} />
  );
}

// ─── Client-facing presentation ──────────────────────────────────────────────

export function PresentationView({ visible, onClose, clientFirstName, clientId }: { visible: boolean; onClose: () => void; clientFirstName?: string | null; clientId?: string }) {
  const lang = useLangStore((s) => s.clientLang);
  const fr = lang === 'fr';
  const frames = useSessionStore((s) => s.framesTried);
  const shown = frames.filter(isLoved).length ? frames.filter(isLoved) : frames;
  // Send, not share: the store emails or texts their selection (no copy into Mail or Messages).
  const { data: client } = useClient(clientId ?? '');
  const [sending, setSending] = useState(false);
  const share = () => setSending(true);
  // Over the page, not instead of it: a full-screen modal removes the page under it, and the
  // empty (white) window shows through while this fades out.
  return (
    <Modal visible={visible} animationType="fade" transparent statusBarTranslucent onRequestClose={onClose}>
      {/* A full-screen modal is its own window: it brings its own backdrop. */}
      <View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: glass.solid }} />
      <Backdrop />
      <View className="flex-1 bg-bg-page">
        <View className="flex-row items-center px-[40px] pt-[40px] pb-[16px]">
          <View className="flex-1">
            <Text className="text-caption-sm uppercase text-text-tertiary tracking-widest">Lunettiq</Text>
            <Text className="text-display-lg text-text-primary mt-[4px]">
              {clientFirstName ? (fr ? `La sélection de ${clientFirstName}` : `${clientFirstName}’s selection`) : (fr ? 'Votre sélection' : 'Your selection')}
            </Text>
          </View>
          {shown.length && clientId ? <Button label={fr ? 'M’envoyer ma sélection' : 'Send me my selection'} icon={Share2} variant="ghost" onPress={share} /> : null}
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={fr ? 'Fermer' : 'Close'} className="w-[52px] h-[52px] items-center justify-center">
            <X size={26} color={kitColors.icon} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 40, paddingBottom: 60, flexDirection: 'row', flexWrap: 'wrap', gap: 24 }}>
          {shown.length === 0 ? (
            <Text className="text-body-lg text-text-tertiary">{fr ? 'Les montures essayées apparaîtront ici.' : 'The frames you try will appear here.'}</Text>
          ) : shown.map((f) => (
            <View key={f.id} style={{ width: shown.length === 1 ? '100%' : '48%' }} className="gap-[12px]">
              <View className="aspect-[4/3] rounded-xl overflow-hidden" style={{ backgroundColor: frameTokens.photo }}>
                {f.imageUrl ? <Image source={{ uri: sizedImage(f.imageUrl, 750) }} accessibilityLabel={f.productName} style={{ width: '100%', height: '100%' }} contentFit="cover" transition={200} /> : null}
              </View>
              <Text className="text-heading-xl text-text-primary text-center">{f.productName}</Text>
            </View>
          ))}
        </ScrollView>
      </View>
      {sending && clientId ? (
        <MessageSheet visible onClose={() => setSending(false)}
          recipient={{ clientId, firstName: client?.firstName, phone: client?.phone, email: client?.email, language: lang }}
          templates={['visit_choices']}
          vars={{ frames: joinFrames(shown.map((f) => f.productName), lang) }} />
      ) : null}
    </Modal>
  );
}

// ─── Contact capture ─────────────────────────────────────────────────────────

/**
 * "Can we send you your choices?" — the contact step framed as a service, with a
 * no-marketing promise. Turns a guest profile into a real one, then opens the
 * message with their loved frames.
 */
export function ContactCaptureSheet({ visible, onClose, clientId }: { visible: boolean; onClose: () => void; clientId: string }) {
  const lang = useLangStore((s) => s.clientLang);
  const fr = lang === 'fr';
  const { data: client } = useClient(clientId);
  const update = useUpdateClient();
  const draft = isDraftClient(client);
  const frames = useSessionStore((s) => s.framesTried);
  const loved = frames.filter(isLoved);
  const [firstName, setFirstName] = useState(draft ? '' : client?.firstName ?? '');
  const [lastName, setLastName] = useState(draft ? '' : client?.lastName ?? '');
  const [phone, setPhone] = useState(client?.phone ?? '');
  const [email, setEmail] = useState(client?.email ?? '');
  const [compose, setCompose] = useState(false);
  const ok = (phone.replace(/\D/g, '').length >= 10 || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) && (!draft || firstName.trim());

  const save = async () => {
    const data: Record<string, unknown> = { phone: phone.trim() || null, email: email.trim() || null };
    if (firstName.trim()) data.firstName = firstName.trim();
    if (lastName.trim() || draft) data.lastName = lastName.trim() || (draft ? '-' : undefined);
    if (draft) data.tags = (client?.tags ?? []).filter((t) => t !== DRAFT_TAG);
    try {
      await update.mutateAsync({ id: clientId, data });
      setCompose(true);
    } catch {
      toast.error(fr ? 'Coordonnées non enregistrées' : 'Couldn’t save the details');
    }
  };

  if (compose) {
    return (
      <MessageSheet visible onClose={() => { setCompose(false); onClose(); }}
        recipient={{ clientId, firstName: firstName || client?.firstName, phone, email, language: lang }}
        templates={['visit_choices']}
        vars={{ frames: joinFrames((loved.length ? loved : frames).map((f) => f.productName), lang) }} />
    );
  }

  return (
    <Sheet visible={visible} onClose={onClose}
      title={fr ? 'On vous envoie votre sélection?' : 'Shall we send you your choices?'}
      subtitle={fr ? 'Vos montures préférées, pour y repenser à la maison.' : 'Your favourite frames, to think them over at home.'}
      secondary={{ label: fr ? 'Pas maintenant' : 'Not now', onPress: onClose }}
      primary={{ label: fr ? 'Envoyer ma sélection' : 'Send my choices', onPress: save, disabled: !ok, loading: update.isPending }}>
      <View className="gap-[16px]">
        <View className="flex-row gap-[12px]">
          <TextField className="flex-1" label={fr ? 'Prénom' : 'First name'} required={draft} value={firstName} onChangeText={setFirstName} autoCapitalize="words" />
          <TextField className="flex-1" label={fr ? 'Nom' : 'Last name'} value={lastName} onChangeText={setLastName} autoCapitalize="words" />
        </View>
        <View className="flex-row gap-[12px]">
          <TextField className="flex-1" label={fr ? 'Cellulaire' : 'Mobile'} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
          <TextField className="flex-1" label={fr ? 'ou courriel' : 'or email'} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} />
        </View>
        <View className="flex-row items-start gap-[10px] rounded-lg bg-bg-subtle px-[16px] py-[12px]">
          <ShieldCheck size={18} color={kitColors.icon} />
          <Text className="flex-1 text-body-sm text-text-secondary">
            {fr ? 'Seulement votre sélection. Aucune infolettre, aucune publicité, sauf si vous le demandez.'
              : 'Just your choices. No newsletters, no marketing, unless you ask for it.'}
          </Text>
        </View>
      </View>
    </Sheet>
  );
}
