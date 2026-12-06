/**
 * A quiz as a full-screen walk-through (doc 11): one question at a time on the floor's
 * ground, answers as cards. A chosen card turns solid white with ink text.
 * A single answer moves on by itself; a step that takes several waits for Next. Every
 * question can be skipped, and Back keeps what was answered.
 */
import { useEffect, useRef, useState } from 'react';
import { View, Text, Pressable, ScrollView, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInLeft, FadeInRight, FadeOutLeft, FadeOutRight, ReduceMotion } from 'react-native-reanimated';
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react-native';
import { Modal } from '@/src/ui/Modal';
import { Backdrop, GlassPane, PressCard, glass, motion, liquidGlass } from '@/src/ui/glass';
import { kitColors } from '@/src/ui/kit';
import { answeredCount, choose, columnsFor, firstOpen, isAnswered, isChosen, type QuizAnswers, type QuizStep } from './steps';

const ADVANCE_MS = 320;

export function StepThrough({ visible, onClose, title, steps, initial, startAt, edit, onDone, onExit, doneLabel, busy, note, labels }: {
  visible: boolean;
  onClose: () => void;
  /** Small caption above the question ("Find their style"). */
  title: string;
  steps: QuizStep[];
  initial?: QuizAnswers;
  /** Open on this step (fixing one answer from a review) instead of the first open one. */
  startAt?: number;
  /** Fixing answers: no moving on by itself, and the foot button saves from any step. */
  edit?: boolean;
  onDone: (answers: QuizAnswers) => void;
  /** Closed before the end with answers given: keep them (a half-done questionnaire is still worth saving). */
  onExit?: (answers: QuizAnswers) => void;
  doneLabel: string;
  busy?: boolean;
  /** A line shown under the answers when they add up to something ("Funky + oversized: June"). */
  note?: (answers: QuizAnswers) => string | null;
  labels: { back: string; next: string; skip: string; close: string; of: (i: number, n: number) => string; several: string };
}) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [answers, setAnswers] = useState<QuizAnswers>(initial ?? {});
  const [index, setIndex] = useState(() => (startAt != null ? Math.max(0, Math.min(steps.length - 1, startAt)) : firstOpen(initial ?? {}, steps)));
  const [forward, setForward] = useState(true);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const step = steps[index];
  if (!step) return null;
  const last = index === steps.length - 1;
  const go = (to: number) => {
    if (timer.current) clearTimeout(timer.current);
    setForward(to > index);
    setIndex(Math.max(0, Math.min(steps.length - 1, to)));
  };
  const finish = last || !!edit;
  const close = () => {
    const changed = JSON.stringify(answers) !== JSON.stringify(initial ?? {});
    if (onExit && changed && answeredCount(answers, steps) > 0) onExit(answers);
    else onClose();
  };
  const next = () => (finish ? onDone(answers) : go(index + 1));
  const pick = (option: string) => {
    const updated = choose(answers, step, option);
    setAnswers(updated);
    // One answer is the whole step: let the card light, then move on.
    if (!edit && !step.multiple && isAnswered(updated, step) && !last) {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => go(index + 1), ADVANCE_MS);
    }
  };

  const wide = width > height;
  const cols = columnsFor(step.options.length, wide);
  // Narrow iPads (mini, 11-inch portrait): less margin, shorter cards, so five answers fit a page.
  const narrow = width < 900;
  const pad = narrow ? 24 : 44;
  const gap = narrow ? 12 : 16;
  const inner = Math.min(width - pad * 2, 1040);
  const cardW = Math.floor((inner - gap * (cols - 1)) / cols);
  const cardH = step.options.length <= 4 ? (wide ? 260 : narrow ? 180 : 220) : narrow ? 132 : 150;
  const line = note?.(answers) ?? null;
  // On iOS 26 a step slides in without fading (the system's glass does not draw inside a view
  // whose opacity is animating) and the old step simply goes.
  const from: { transform: [{ translateX: number }] } = { transform: [{ translateX: forward ? 25 : -25 }] };
  const enter = (forward ? FadeInRight : FadeInLeft).withInitialValues(liquidGlass ? { opacity: 1, ...from } : from).duration(motion.riseMs).reduceMotion(ReduceMotion.System);
  const exit = liquidGlass ? undefined : (forward ? FadeOutLeft : FadeOutRight).duration(160).reduceMotion(ReduceMotion.System);

  // Over the page, not instead of it: a full-screen modal removes the page under it, and the
  // empty (white) window shows through while this fades out.
  return (
    <Modal visible={visible} animationType={liquidGlass ? 'none' : 'fade'} transparent statusBarTranslucent onRequestClose={close}>
      <View className="flex-1" style={{ backgroundColor: glass.solid }}>
        <Backdrop />
        <View className="flex-1" style={{ paddingTop: Math.max(insets.top, 12) + 12, paddingBottom: Math.max(insets.bottom, 12) + 16, paddingHorizontal: pad }}>
          {/* Top: close, where we are, skip. */}
          <View className="flex-row items-center gap-[20px] h-[56px]">
            <Pressable onPress={close} accessibilityRole="button" accessibilityLabel={labels.close} hitSlop={8}>
              <GlassPane radius={28} frost flat className="w-[56px] h-[56px] items-center justify-center">
                <X size={22} color={kitColors.text} strokeWidth={1.5} />
              </GlassPane>
            </Pressable>
            <View className="flex-1 flex-row items-center gap-[6px]" accessibilityRole="progressbar" accessibilityLabel={labels.of(index + 1, steps.length)}>
              {steps.map((s, i) => (
                <Pressable key={s.key} onPress={() => go(i)} hitSlop={12} className="flex-1 h-[44px] justify-center" accessibilityLabel={s.question}>
                  <View className="h-[3px] rounded-full" style={{ backgroundColor: i === index ? kitColors.text : isAnswered(answers, s) ? glass.frostRim : glass.row }} />
                </Pressable>
              ))}
            </View>
            {/* Skip only where there is a next question to skip to. */}
            <Pressable onPress={() => go(index + 1)} disabled={last || isAnswered(answers, step)} accessibilityRole="button" accessibilityLabel={labels.skip} hitSlop={8} className="h-[56px] px-[8px] justify-center">
              <Text className="text-body-lg text-text-secondary">{last || isAnswered(answers, step) ? '' : labels.skip}</Text>
            </Pressable>
          </View>

          <Animated.View key={step.key} entering={enter} exiting={exit} className="flex-1">
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingVertical: narrow ? 20 : 32, gap: narrow ? 28 : 40 }}>
              <View className="items-center gap-[14px]" style={{ maxWidth: 820 }}>
                <Text className="text-body-md text-text-secondary">{title} · {labels.of(index + 1, steps.length)}</Text>
                <Text className="text-display-xxl text-text-primary text-center" style={{ fontWeight: '300' }}>{step.question}</Text>
                {step.hint || step.multiple ? <Text className="text-body-lg text-text-secondary text-center">{step.hint ?? labels.several}</Text> : null}
              </View>

              <View className="flex-row flex-wrap justify-center" style={{ width: inner, gap }} accessibilityRole={step.multiple ? undefined : 'radiogroup'}>
                {step.options.map((o, i) => {
                  const on = isChosen(answers, step, o.key);
                  return (
                    <PressCard key={o.key} onPress={() => pick(o.key)} accessibilityLabel={`${o.label}${on ? ', ✓' : ''}`} style={{ width: cardW }}>
                      {(() => {
                        const body = (
                          <>
                            <View className="flex-row items-start justify-between">
                              <Text className={`text-body-md ${on ? 'text-accent-text' : 'text-text-secondary'}`} style={{ fontVariant: ['tabular-nums'], opacity: on ? 0.55 : 1 }}>{String(i + 1).padStart(2, '0')}</Text>
                              <View className={`w-[32px] h-[32px] rounded-full items-center justify-center ${on ? '' : 'border border-border-strong'}`} style={on ? { backgroundColor: kitColors.inverse } : undefined}>
                                {on ? <Check size={18} color={kitColors.text} strokeWidth={2.5} /> : null}
                              </View>
                            </View>
                            <View className="gap-[4px]">
                              <Text className={`${cardH > 160 ? 'text-display-md' : 'text-heading-lg'} ${on ? 'text-accent-text' : 'text-text-primary'}`} style={{ fontWeight: on ? '500' : '400' }} numberOfLines={2}>{o.label}</Text>
                              {o.sub ? <Text className={`text-body-md ${on ? 'text-accent-text' : 'text-text-secondary'}`} style={{ opacity: on ? 0.6 : 1 }} numberOfLines={2}>{o.sub}</Text> : null}
                            </View>
                          </>
                        );
                        // Chosen: a solid white card with ink text. No light, no gradient.
                        return on
                          ? <View className="bg-accent justify-between" style={{ height: cardH, borderRadius: narrow ? 26 : 32, padding: narrow ? 18 : 24 }}>{body}</View>
                          : <GlassPane radius={narrow ? 26 : 32} frost flat className="justify-between" style={{ height: cardH, padding: narrow ? 18 : 24 }}>{body}</GlassPane>;
                      })()}
                    </PressCard>
                  );
                })}
              </View>

              {line ? (
                <GlassPane radius={24} frost flat className="px-[22px] py-[14px]">
                  <Text className="text-body-lg text-text-primary text-center">{line}</Text>
                </GlassPane>
              ) : null}
            </ScrollView>
          </Animated.View>

          {/* Foot: back, how much is answered, next. */}
          <View className="flex-row items-center h-[64px]">
            <View className="flex-1 items-start">
              {index > 0 ? (
                <Pressable onPress={() => go(index - 1)} accessibilityRole="button" accessibilityLabel={labels.back} hitSlop={8} className="flex-row items-center gap-[10px] h-[56px] pr-[16px]">
                  <ArrowLeft size={20} color={kitColors.text} strokeWidth={1.5} />
                  <Text className="text-body-lg text-text-primary">{labels.back}</Text>
                </Pressable>
              ) : null}
            </View>
            <PressCard onPress={busy ? undefined : next} accessibilityLabel={finish ? doneLabel : labels.next}>
              <View className={`flex-row items-center gap-[14px] h-[64px] rounded-full bg-accent pl-[30px] pr-[8px] ${busy || (finish && answeredCount(answers, steps) === 0) ? 'opacity-40' : ''}`}>
                <Text className="text-body-xl text-accent-text" style={{ fontWeight: '500' }}>{finish ? doneLabel : labels.next}</Text>
                <View className="w-[48px] h-[48px] rounded-full items-center justify-center" style={{ backgroundColor: kitColors.inverse }}>
                  {finish ? <Check size={20} color={kitColors.text} strokeWidth={2} /> : <ArrowRight size={20} color={kitColors.text} strokeWidth={1.75} />}
                </View>
              </View>
            </PressCard>
          </View>
        </View>
      </View>
    </Modal>
  );
}
