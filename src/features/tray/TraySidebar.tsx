/**
 * The visit's tray as a right-hand sidebar (owner, Dec 6): a slim tab on the right edge of every screen while a
 * visit is open (visit steps, a frame's page, the catalogue). Tapping it slides the tray in over the page.
 *
 * Each frame is one quiet row: photo, name, price, and the reaction as three icons. Tapping a row opens its card,
 * which has one primary action (lenses), the colours as dots, and a short list: order now, the other version,
 * similar frames (a browsable sheet), photo, remove. "Show the client" (the presentation) lives at the top of the tray.
 *
 * Lenses, Order and Photo need the visit screen (its configurator and camera): the sidebar leaves an intent in
 * `useTrayPanel`, opens the visit, and the visit screen acts on it (session.tsx).
 */
import { useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native';
import { useRouter, usePathname } from 'expo-router';
import { create } from 'zustand';
import Animated, { FadeIn, FadeOut, SlideInRight, SlideOutRight } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Camera, Check, ChevronRight, Heart, HelpCircle, Plus, Presentation, ShoppingBag, Trash2, X, Glasses, Sun } from 'lucide-react-native';
import { useSessionStore, type FrameTried } from '@/src/features/session/useSessionStore';
import { useProducts } from '@/src/api/useProducts';
import { useClient } from '@/src/api/useClients';
import { productKey, type Product } from '@/src/api/products.types';
import { useAuthContext } from '@/src/features/auth/AuthProvider';
import { isDraftClient } from '@/src/features/clients/QuickClientSheet';
import { PresentationView, SecondPairPrompt } from '@/src/features/visit/VisitExtras';
import { FramePhoto } from '@/src/ui/FramePhoto';
import { FrameSwatch } from '@/src/ui/ColourSiblings';
import { GlassPane, glass, frame as frameTokens, motion } from '@/src/ui/glass';
import { Button, Sheet, kitColors } from '@/src/ui/kit';
import { toast } from '@/src/ui/useToastStore';
import { useLangStore } from '@/src/i18n';
import { FrameKindBadge, kindLabel, similarFrames, trayFrameFrom, useTrayFamily } from './TrayFrameTools';

type Verdict = 'loved' | 'unsure' | 'rejected';
export type TrayIntent = { kind: 'lenses' | 'order' | 'photo'; frameId: string };

interface TrayPanelState {
  open: boolean;
  /** The frame whose card is open. */
  focusId: string | null;
  /** What the visit screen should do next (it clears it). */
  intent: TrayIntent | null;
  show: (focusId?: string | null) => void;
  hide: () => void;
  setFocus: (id: string | null) => void;
  setIntent: (i: TrayIntent | null) => void;
}

export const useTrayPanel = create<TrayPanelState>((set) => ({
  open: false,
  focusId: null,
  intent: null,
  show: (focusId) => set((s) => ({ open: true, focusId: focusId === undefined ? s.focusId : focusId })),
  hide: () => set({ open: false }),
  setFocus: (focusId) => set({ focusId }),
  setIntent: (intent) => set({ intent }),
}));

const titleOf = (p: Product) => (typeof p.title === 'string' ? p.title : p.title?.en ?? p.title?.fr ?? '');
const isLoved = (f: FrameTried) => f.verdict === 'loved' || f.verdict === 'liked';
const isOrderable = (f: FrameTried) => isLoved(f) || f.verdict === 'unsure';
const PANEL_W = 400;

/** Love / Maybe / No as three quiet icons (the card spells them out). */
function VerdictIcons({ frame, fr }: { frame: FrameTried; fr: boolean }) {
  const updateFrameVerdict = useSessionStore((s) => s.updateFrameVerdict);
  const current = frame.verdict === 'liked' ? 'loved' : frame.verdict;
  const items: Array<{ key: Verdict; Icon: typeof Heart; label: string }> = [
    { key: 'loved', Icon: Heart, label: fr ? 'Coup de cœur' : 'Love' },
    { key: 'unsure', Icon: HelpCircle, label: fr ? 'Peut-être' : 'Maybe' },
    { key: 'rejected', Icon: X, label: fr ? 'Non' : 'No' },
  ];
  return (
    <View className="flex-row" accessibilityRole="radiogroup" accessibilityLabel={`${fr ? 'Réaction à' : 'Reaction to'} ${frame.productName}`}>
      {items.map(({ key, Icon, label }) => {
        const on = current === key;
        return (
          <Pressable key={key} onPress={() => updateFrameVerdict(frame.id, on ? undefined : key)} hitSlop={4}
            accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={label}
            className={`w-[40px] h-[40px] rounded-full items-center justify-center ${on ? 'bg-accent' : 'active:bg-bg-subtle'}`}>
            <Icon size={18} color={on ? kitColors.inverse : kitColors.iconMuted} fill={on && key === 'loved' ? kitColors.inverse : 'none'} />
          </Pressable>
        );
      })}
    </View>
  );
}

function ListLink({ label, detail, icon: Icon, onPress, trailing }: { label: string; detail?: string | null; icon: typeof Heart; onPress: () => void; trailing?: React.ReactNode }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
      className="flex-row items-center gap-[12px] min-h-[48px] px-[4px] active:opacity-60">
      <Icon size={18} color={kitColors.icon} />
      <Text className="flex-1 text-body-md text-text-primary" numberOfLines={1}>{label}</Text>
      {detail ? <Text className="text-body-sm text-text-tertiary" numberOfLines={1}>{detail}</Text> : null}
      {trailing ?? <ChevronRight size={16} color={kitColors.iconMuted} />}
    </Pressable>
  );
}

/** One frame: a quiet row, or its card when open. */
function TrayItem({ frame, products, open, fr, onToggle, onIntent, onSimilar }: {
  frame: FrameTried; products: Product[]; open: boolean; fr: boolean;
  onToggle: () => void; onIntent: (i: TrayIntent) => void; onSimilar: (f: FrameTried) => void;
}) {
  const { framesTried, addFrameTried, swapFrameTried, removeFrameTried } = useSessionStore();
  const fam = useTrayFamily(frame, products);
  const price = fam.product?.priceMin ? `$${Number(fam.product.priceMin).toFixed(0)}` : null;
  const inTray = (key: string) => framesTried.some((f) => f.productId === key);

  const swapTo = (p: Product | undefined, what: string) => {
    if (!p) { toast.info(fr ? 'Pas au catalogue' : 'Not in the catalogue', what); return; }
    const t = trayFrameFrom(p);
    swapFrameTried(frame.id, { productId: t.productId, productName: t.productName, imageUrl: t.imageUrl, variantId: t.variantId });
  };
  const addAlso = (p: Product | undefined, what: string) => {
    if (!p) { toast.info(fr ? 'Pas au catalogue' : 'Not in the catalogue', what); return; }
    if (inTray(productKey(p))) { toast.info(fr ? 'Déjà au plateau' : 'Already in the tray', titleOf(p)); return; }
    addFrameTried(trayFrameFrom(p));
    toast.success(fr ? 'Ajoutée au plateau' : 'Added to the tray', titleOf(p));
  };
  const otherName = fam.otherKind === 'sun' ? (fr ? 'Version solaire' : 'Sunglasses version') : (fr ? 'Version optique' : 'Optical version');

  return (
    <View className={`rounded-xl ${open ? 'bg-bg-subtle' : ''}`}>
      <Pressable onPress={onToggle} accessibilityRole="button" accessibilityState={{ expanded: open }}
        accessibilityLabel={`${frame.productName}${price ? `, ${price}` : ''}`}
        className="flex-row items-center gap-[12px] px-[10px] py-[8px]">
        <View className="w-[72px] h-[48px] rounded-md overflow-hidden" style={{ backgroundColor: frameTokens.photo }}>
          {frame.imageUrl ? <FramePhoto url={frame.imageUrl} width={256} /> : null}
        </View>
        <View className="flex-1">
          <Text className="text-body-md font-medium text-text-primary" numberOfLines={1}>{frame.productName}</Text>
          <Text className="text-body-sm text-text-tertiary" style={{ fontVariant: ['tabular-nums'] }} numberOfLines={1}>
            {[price, frame.suggested && !frame.verdict ? (fr ? 'Choisie pour eux' : 'Picked for them') : null].filter(Boolean).join(' · ')}
          </Text>
        </View>
        {open ? null : <VerdictIcons frame={frame} fr={fr} />}
      </Pressable>

      {open ? (
        <View className="px-[14px] pb-[14px] gap-[12px]">
          <View className="rounded-lg overflow-hidden" style={{ aspectRatio: 16 / 9, backgroundColor: frameTokens.photo }}>
            {frame.imageUrl ? <FramePhoto url={frame.imageUrl} width={750} label={frame.productName} /> : null}
          </View>
          <View className="flex-row items-center gap-[8px]">
            <FrameKindBadge frame={frame} products={products} fr={fr} />
            <View className="flex-1" />
            <VerdictIcons frame={frame} fr={fr} />
          </View>
          {fam.colours.length > 1 ? (
            <View className="gap-[4px]">
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, alignItems: 'center' }}>
                {fam.colours.map((c) => {
                  const mine = c.shopifyId === frame.productId;
                  const p = fam.productOf(c);
                  const name = c.colour ?? c.title;
                  return (
                    <Pressable key={c.handle} disabled={mine} onPress={() => addAlso(p, name)} onLongPress={() => swapTo(p, name)} delayLongPress={350}
                      accessibilityRole="button" accessibilityLabel={mine ? `${name}, ${fr ? 'cette monture' : 'this frame'}` : `${name}. ${fr ? 'Toucher pour ajouter, maintenir pour changer.' : 'Tap to add, hold to switch.'}`}
                      className={`rounded-full p-[3px] border-2 ${mine ? 'border-accent' : 'border-transparent'}`}>
                      <FrameSwatch sibling={c} size={26} />
                    </Pressable>
                  );
                })}
              </ScrollView>
              <Text className="text-caption-sm text-text-tertiary">{fr ? 'Toucher : ajouter · Maintenir : changer' : 'Tap a colour to add it · hold to switch'}</Text>
            </View>
          ) : null}
          <Button label={fr ? 'Choisir les verres' : 'Choose lenses'} variant="primary" onPress={() => onIntent({ kind: 'lenses', frameId: frame.id })} />
          <View>
            {isOrderable(frame) ? <ListLink label={fr ? 'Commander maintenant' : 'Order now'} icon={ShoppingBag} onPress={() => onIntent({ kind: 'order', frameId: frame.id })} /> : null}
            {fam.other ? (
              <ListLink label={otherName} icon={fam.otherKind === 'sun' ? Sun : Glasses} onPress={() => swapTo(fam.otherProduct, otherName)}
                trailing={
                  <Pressable onPress={() => addAlso(fam.otherProduct, otherName)} hitSlop={8} accessibilityRole="button"
                    accessibilityLabel={fr ? `Ajouter aussi la ${otherName.toLowerCase()}` : `Also add the ${otherName.toLowerCase()}`}
                    className="flex-row items-center gap-[4px] rounded-full border border-border px-[10px] min-h-[32px]">
                    <Plus size={14} color={kitColors.icon} />
                    <Text className="text-body-sm text-text-primary">{fr ? 'Ajouter' : 'Add'}</Text>
                  </Pressable>
                } />
            ) : null}
            <ListLink label={fr ? 'Montures semblables' : 'Similar frames'} detail={kindLabel(fam.kind, fr)} icon={Glasses} onPress={() => onSimilar(frame)} />
            <ListLink label={fr ? 'Photo d’essayage' : 'Fitting photo'} icon={Camera} onPress={() => onIntent({ kind: 'photo', frameId: frame.id })} />
            <ListLink label={fr ? 'Retirer du plateau' : 'Take out of the tray'} icon={Trash2} trailing={<View />}
              onPress={() => { removeFrameTried(frame.id); toast.info(fr ? 'Retirée du plateau' : 'Taken out of the tray', frame.productName); }} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** Similar frames, to browse: a grid, a tap puts one in the tray (or takes it back out). */
export function SimilarSheet({ frame, products, onClose }: { frame: FrameTried; products: Product[]; onClose: () => void }) {
  const fr = useLangStore((s) => s.uiLang) === 'fr';
  const { framesTried, addFrameTried, removeFrameTried } = useSessionStore();
  const { kind } = useTrayFamily(frame, products);
  const list = useMemo(() => similarFrames(frame, products, kind, 24), [frame, products, kind]);
  const trayEntry = (p: Product) => framesTried.find((f) => f.productId === productKey(p));
  return (
    <Sheet visible onClose={onClose} fill
      title={fr ? `Dans l’esprit de ${frame.productName}` : `Like ${frame.productName}`}
      subtitle={fr ? 'Même genre d’abord, puis même couleur et prix voisin. Toucher pour ajouter au plateau.' : 'Same kind first, then same colour and a similar price. Tap to add to the tray.'}
      secondary={{ label: fr ? 'Terminé' : 'Done', onPress: onClose }}>
      {list.length === 0 ? (
        <Text className="text-body-md text-text-tertiary py-[24px]">{fr ? 'Rien de semblable au catalogue.' : 'Nothing similar in the catalogue.'}</Text>
      ) : (
        <View className="flex-row flex-wrap" style={{ gap: 16 }}>
          {list.map((p) => {
            const entry = trayEntry(p);
            return (
              <Pressable key={productKey(p)} style={{ width: '31%' }}
                onPress={() => {
                  if (entry) { removeFrameTried(entry.id); return; }
                  addFrameTried(trayFrameFrom(p));
                  toast.success(fr ? 'Ajoutée au plateau' : 'Added to the tray', titleOf(p));
                }}
                accessibilityRole="button" accessibilityState={{ selected: !!entry }}
                accessibilityLabel={entry ? `${titleOf(p)}, ${fr ? 'au plateau. Toucher pour retirer.' : 'in the tray. Tap to take out.'}` : `${fr ? 'Ajouter' : 'Add'} ${titleOf(p)}`}>
                {({ pressed }) => (
                  <View className={`gap-[6px] ${pressed ? 'opacity-70' : ''}`}>
                    <View className="rounded-lg overflow-hidden" style={{ aspectRatio: 4 / 3, backgroundColor: frameTokens.photo }}>
                      {p.images[0] ? <FramePhoto url={p.images[0].url} width={500} /> : null}
                      <View className={`absolute top-[8px] right-[8px] w-[32px] h-[32px] rounded-full items-center justify-center ${entry ? 'bg-accent' : ''}`}
                        style={entry ? undefined : { backgroundColor: frameTokens.onPhoto }}>
                        {entry ? <Check size={16} color={kitColors.inverse} strokeWidth={2.5} /> : <Plus size={16} color={kitColors.icon} />}
                      </View>
                    </View>
                    <Text className="text-body-md text-text-primary" numberOfLines={1}>{titleOf(p)}</Text>
                    {p.priceMin ? <Text className="text-body-sm text-text-tertiary">${Number(p.priceMin).toFixed(0)}</Text> : null}
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      )}
    </Sheet>
  );
}

/** The edge tab and the sliding tray, mounted once in the app layout. */
export function TraySidebar() {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const fr = useLangStore((s) => s.uiLang) === 'fr';
  const { isLocked } = useAuthContext();
  const { mode, activeClientId, framesTried, setStep } = useSessionStore();
  const { open, focusId, show, hide, setFocus, setIntent } = useTrayPanel();
  const { data: productsResponse } = useProducts({ limit: 300, offset: 0 });
  const products = productsResponse?.data ?? [];
  const { data: client } = useClient(activeClientId ?? '');
  const [similarFor, setSimilarFor] = useState<FrameTried | null>(null);
  const [presenting, setPresenting] = useState(false);

  const inVisit = mode !== 'idle' && !!activeClientId;
  const hidden = !inVisit || mode === 'fitting' || isLocked;
  // Locked, or the visit ended: nothing of the tray stays on screen.
  useEffect(() => {
    if (hidden) { hide(); setSimilarFor(null); setPresenting(false); }
  }, [hidden, hide]);

  if (hidden) return null;

  const list = framesTried.slice().reverse();
  const loved = framesTried.filter(isLoved).length;
  // Picked for them and not reacted to yet: in the tray, not tried.
  const tried = framesTried.filter((f) => !f.suggested || f.verdict).length;
  const orderable = framesTried.filter(isOrderable).length;
  const sessionPath = `/clients/${activeClientId}/session`;
  const goToVisit = () => { if (!pathname?.includes(sessionPath)) router.push({ pathname: "/clients/[id]/session", params: { id: activeClientId! } }); };
  const act = (i: TrayIntent) => { hide(); setIntent(i); goToVisit(); };

  return (
    <>
      {open ? null : (
        <Pressable onPress={() => show()} accessibilityRole="button"
          accessibilityLabel={fr ? `Plateau, ${framesTried.length} montures. Ouvrir.` : `Tray, ${framesTried.length} frames. Open.`}
          style={{ position: 'absolute', right: 0, top: '36%', zIndex: 40 }}>
          {({ pressed }) => (
            <GlassPane strong radius={22} style={{ borderTopRightRadius: 0, borderBottomRightRadius: 0, opacity: pressed ? 0.8 : 1 }}>
              <View className="items-center gap-[8px] py-[14px] pl-[10px] pr-[8px]" style={{ width: 60 }}>
                <ShoppingBag size={20} color={kitColors.icon} />
                <Text className="text-body-md font-semibold text-text-primary" style={{ fontVariant: ['tabular-nums'] }}>{framesTried.length}</Text>
                {list.slice(0, 3).map((f) => (
                  <View key={f.id} className="w-[40px] h-[28px] rounded-sm overflow-hidden" style={{ backgroundColor: frameTokens.photo }}>
                    {f.imageUrl ? <FramePhoto url={f.imageUrl} width={128} /> : null}
                    {isLoved(f) ? <View className="absolute bottom-[2px] right-[2px]"><Heart size={10} color={kitColors.icon} fill={kitColors.icon} /></View> : null}
                  </View>
                ))}
              </View>
            </GlassPane>
          )}
        </Pressable>
      )}

      {open ? (
        <View style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 50 }} pointerEvents="box-none">
          <Animated.View entering={FadeIn.duration(motion.screenMs)} exiting={FadeOut.duration(motion.screenMs)}
            style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: glass.veil }}>
            <Pressable style={{ flex: 1 }} onPress={hide} accessibilityRole="button" accessibilityLabel={fr ? 'Fermer le plateau' : 'Close the tray'} />
          </Animated.View>
          <Animated.View entering={SlideInRight.duration(motion.glideMs)} exiting={SlideOutRight.duration(motion.screenMs)}
            style={{ position: 'absolute', top: insets.top + 8, right: 8, bottom: insets.bottom + 8, width: PANEL_W }}>
            {/* Solid, not glass: the system glass does not draw inside a sliding view. */}
            <View style={{ flex: 1, overflow: 'hidden', borderRadius: 28, backgroundColor: glass.solid, borderWidth: StyleSheet.hairlineWidth, borderColor: glass.hairline, ...glass.shadow }}>
              <View className="flex-row items-center gap-[10px] px-[20px] pt-[20px] pb-[12px]">
                <View className="flex-1">
                  <Text className="text-heading-lg text-text-primary">{fr ? 'Plateau' : 'Tray'}</Text>
                  <Text className="text-body-sm text-text-tertiary">
                    {fr ? `${tried} essayées · ${loved} coups de cœur` : `${tried} tried · ${loved} loved`}
                  </Text>
                </View>
                <Button label={fr ? 'Montrer' : 'Present'} icon={Presentation} size="sm" variant="secondary" disabled={!framesTried.length}
                  onPress={() => setPresenting(true)} />
                <Pressable onPress={hide} hitSlop={8} accessibilityRole="button" accessibilityLabel={fr ? 'Fermer' : 'Close'}
                  className="w-[40px] h-[40px] rounded-full items-center justify-center active:bg-bg-subtle">
                  <X size={20} color={kitColors.icon} />
                </Pressable>
              </View>
              <ScrollView className="flex-1" contentContainerStyle={{ paddingHorizontal: 10, paddingBottom: 16, gap: 4 }} showsVerticalScrollIndicator={false}>
                <View className="px-[10px] pb-[6px]"><SecondPairPrompt /></View>
                {list.length === 0 ? (
                  <Text className="text-body-md text-text-tertiary px-[10px] py-[24px]">
                    {fr ? 'Ajoutez des montures depuis le catalogue ou la page d’une monture : elles arrivent ici.' : 'Add frames from the catalogue or a frame’s page: they land here.'}
                  </Text>
                ) : list.map((f) => (
                  <TrayItem key={f.id} frame={f} products={products} fr={fr} open={focusId === f.id}
                    onToggle={() => setFocus(focusId === f.id ? null : f.id)} onIntent={act} onSimilar={setSimilarFor} />
                ))}
              </ScrollView>
              {orderable ? (
                <View className="px-[20px] pt-[12px] pb-[20px] border-t border-border">
                  <Button label={fr ? `Devis · ${orderable} à commander` : `Quote · ${orderable} to order`} variant="primary"
                    onPress={() => { hide(); setStep('quote'); goToVisit(); }} />
                </View>
              ) : null}
            </View>
          </Animated.View>
        </View>
      ) : null}

      {similarFor ? <SimilarSheet frame={similarFor} products={products} onClose={() => setSimilarFor(null)} /> : null}
      <PresentationView visible={presenting} onClose={() => setPresenting(false)}
        clientFirstName={client && !isDraftClient(client) ? client.firstName : null}
        clientId={client && !isDraftClient(client) ? client.id : undefined} />
    </>
  );
}
