/**
 * What staff can do with a frame already in the visit tray (owner, Dec 6):
 * - change its lenses (the quote's lens choice, kept for the order);
 * - put the sunglasses / optical version in its place, or add it beside it;
 * - take it out of the tray (a "No" keeps it, as a reaction worth knowing);
 * - in the review: its other colours (tap adds the colour, hold swaps to it) and similar frames.
 */
import { useMemo } from 'react';
import { View, Text, Pressable, ScrollView } from 'react-native';
import { Image } from 'expo-image';
import { Glasses, Plus, Sun, Trash2 } from 'lucide-react-native';
import { useProductFamily } from '@/src/api/useProductFamily';
import type { ProductSibling } from '@/src/api/families.types';
import { productKey, type Product } from '@/src/api/products.types';
import { familyView } from '@/src/ui/ColourSiblings';
import { FrameSwatch, stockWords } from '@/src/ui/ColourSiblings';
import { useFamilyStock } from '@/src/api/useFamilyStock';
import { sizedImage } from '@/src/ui/imageUrl';
import { frame as frameTokens } from '@/src/ui/glass';
import { Badge, Button, kitColors } from '@/src/ui/kit';
import { toast } from '@/src/ui/useToastStore';
import { useSessionStore, type FrameTried } from '@/src/features/session/useSessionStore';
import { listedFrameVariantId } from '@/src/features/products/frameVariant';

export type FrameKind = 'optical' | 'sun';

const titleOf = (p: Product) => (typeof p.title === 'string' ? p.title : p.title?.en ?? p.title?.fr ?? '');
const titleCase = (v: string) => v.charAt(0).toUpperCase() + v.slice(1).toLowerCase();

/** A tray entry for a catalogue frame. */
export function trayFrameFrom(product: Product): FrameTried {
  return {
    id: `${productKey(product)}-${Date.now()}`,
    productId: productKey(product),
    productName: titleOf(product),
    // The variant Shopify sells the frame as: without it the order can't go on a payment link.
    variantId: listedFrameVariantId(product),
    imageUrl: product.images[0]?.url,
    verdict: undefined,
    notes: '',
    photoIds: [],
    triedAt: Date.now(),
  };
}

/** Sunglasses or optical, from the frame's family, else its product type. */
export function kindOfProduct(product: Product | undefined, sibling?: ProductSibling): FrameKind | null {
  if (sibling?.type === 'sun' || sibling?.type === 'optical') return sibling.type;
  const t = `${product?.productType ?? ''} ${product?.eyewearType ?? ''}`.toLowerCase();
  if (/sun|solaire/.test(t)) return 'sun';
  if (/optic|optique/.test(t)) return 'optical';
  return null;
}

export function kindLabel(kind: FrameKind | null, fr: boolean): string | null {
  if (kind === 'sun') return fr ? 'Solaires' : 'Sunglasses';
  if (kind === 'optical') return fr ? 'Optique' : 'Optical';
  return null;
}

/** The frame's family, as the tray uses it: its kind, its colours in that kind, the other version. */
export function useTrayFamily(frame: FrameTried, products: Product[]) {
  const { data: family } = useProductFamily(frame.productId);
  return useMemo(() => {
    const product = products.find((p) => productKey(p) === frame.productId);
    const siblings = family?.siblings ?? [];
    const view = familyView(siblings, { shopifyId: frame.productId, handle: product?.handle });
    const kind = siblings.length ? view.activeType : kindOfProduct(product);
    const otherKind: FrameKind = kind === 'sun' ? 'optical' : 'sun';
    const other = view.hasBothTypes ? view.targetFor(otherKind) : null;
    const productOf = (s: ProductSibling) => products.find((p) => productKey(p) === s.shopifyId || p.handle === s.handle);
    return { product, kind, other, otherKind, otherProduct: other ? productOf(other) : undefined, colours: view.colours, current: view.currentSibling, productOf };
  }, [family, products, frame.productId]);
}

/** The kind as a small badge, so the frame's line says which it is. */
export function FrameKindBadge({ frame, products, fr }: { frame: FrameTried; products: Product[]; fr: boolean }) {
  const { kind } = useTrayFamily(frame, products);
  const label = kindLabel(kind, fr);
  return label ? <Badge tone={kind === 'sun' ? 'warning' : 'neutral'}>{label}</Badge> : null;
}

/**
 * The row of actions under a tray frame: lenses, the other version (switch / add), remove.
 * `colours` adds the colour chips (the review sheet has the room for them).
 */
export function TrayFrameTools({ frame, products, fr, onLenses, colours = false }: {
  frame: FrameTried;
  products: Product[];
  fr: boolean;
  /** Choose or change this frame's lenses. Absent where lenses can't be set. */
  onLenses?: (f: FrameTried) => void;
  colours?: boolean;
}) {
  const { framesTried, addFrameTried, swapFrameTried, removeFrameTried } = useSessionStore();
  const fam = useTrayFamily(frame, products);
  const stockOf = useFamilyStock(colours ? frame.productId : null).of;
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
  const remove = () => {
    removeFrameTried(frame.id);
    toast.info(fr ? 'Retirée du plateau' : 'Taken out of the tray', frame.productName);
  };

  const otherName = fam.otherKind === 'sun' ? (fr ? 'Version solaire' : 'Sunglasses version') : (fr ? 'Version optique' : 'Optical version');
  const OtherIcon = fam.otherKind === 'sun' ? Sun : Glasses;

  return (
    <View className="gap-[10px]">
      {colours && fam.colours.length > 1 ? (
        <View className="gap-[6px]">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, alignItems: 'center' }}>
            {fam.colours.map((c) => {
              const mine = c.shopifyId === frame.productId;
              const p = fam.productOf(c);
              const there = !mine && !!p && inTray(productKey(p));
              const name = titleCase(c.colour ?? c.title);
              const stock = stockOf({ handle: c.handle });
              const words = stockWords(stock, fr);
              return (
                <Pressable key={c.handle} disabled={mine}
                  onPress={() => addAlso(p, name)}
                  onLongPress={() => swapTo(p, name)}
                  delayLongPress={350}
                  accessibilityRole="button"
                  accessibilityLabel={`${name}${words ? `, ${words}` : ''}. ${mine ? 'This frame.' : 'Tap to add to the tray, hold to switch to it.'}`}
                  accessibilityActions={[{ name: 'longpress', label: fr ? 'Changer pour cette couleur' : 'Switch to this colour' }]}
                  onAccessibilityAction={(e) => { if (e.nativeEvent.actionName === 'longpress') swapTo(p, name); }}>
                  {({ pressed }) => (
                    <View className={`flex-row items-center gap-[8px] rounded-full pl-[4px] pr-[12px] py-[4px] border ${mine ? 'border-accent' : pressed ? 'border-border-strong bg-bg-subtle' : 'border-border'}`}>
                      {c.image
                        ? <Image source={{ uri: sizedImage(c.image, 128) }} style={{ width: 40, height: 28, borderRadius: 14, backgroundColor: frameTokens.photo }} contentFit="cover" accessibilityIgnoresInvertColors />
                        : <FrameSwatch sibling={c} size={20} />}
                      <Text className={`text-body-sm ${mine ? 'text-text-primary font-medium' : 'text-text-secondary'}`}>{name}</Text>
                      {words ? <Text className={`text-body-sm ${stock?.state === 'here' ? 'text-success' : stock?.state === 'elsewhere' ? 'text-warning' : 'text-text-dim'}`}>{words}</Text> : null}
                      {mine || there ? null : <Plus size={14} color={kitColors.iconMuted} />}
                    </View>
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
          <Text className="text-body-sm text-text-tertiary">{fr ? 'Toucher : ajouter la couleur · Maintenir : changer pour elle' : 'Tap a colour to add it · hold to switch to it'}</Text>
        </View>
      ) : null}
      <View className="flex-row flex-wrap items-center gap-[8px]">
        {onLenses ? <Button label={fr ? 'Verres' : 'Lenses'} size="sm" variant="secondary" onPress={() => onLenses(frame)} /> : null}
        {fam.other ? (
          <>
            <Button label={otherName} icon={OtherIcon} size="sm" variant="secondary" onPress={() => swapTo(fam.otherProduct, otherName)} />
            <Pressable onPress={() => addAlso(fam.otherProduct, otherName)} accessibilityRole="button" accessibilityLabel={fr ? `Ajouter aussi la ${otherName.toLowerCase()}` : `Also add the ${otherName.toLowerCase()}`} hitSlop={6}
              className="w-[40px] h-[40px] rounded-full border border-border items-center justify-center active:bg-bg-subtle">
              <Plus size={16} color={kitColors.icon} />
            </Pressable>
          </>
        ) : null}
        <View className="flex-1" />
        <Pressable onPress={remove} accessibilityRole="button" accessibilityLabel={fr ? `Retirer ${frame.productName} du plateau` : `Take ${frame.productName} out of the tray`} hitSlop={6}
          className="w-[40px] h-[40px] rounded-full items-center justify-center active:bg-bg-subtle">
          <Trash2 size={18} color={kitColors.iconMuted} />
        </Pressable>
      </View>
    </View>
  );
}

/** Frames like this one that aren't in the tray: same kind first, then same colour, never its own family. */
export function similarFrames(frame: FrameTried, products: Product[], kind: FrameKind | null, take = 4): Product[] {
  const base = (name: string) => name.split('©')[0]!.trim().toLowerCase();
  const colour = (name: string) => (name.split('©')[1] ?? '').trim().toLowerCase();
  const mine = base(frame.productName);
  const myColour = colour(frame.productName);
  const myPrice = Number(products.find((p) => productKey(p) === frame.productId)?.priceMin ?? 0);
  return products
    .filter((p) => base(titleOf(p)) !== mine && p.images.length > 0)
    .map((p) => {
      const t = titleOf(p);
      let score = 0;
      if (kind && kindOfProduct(p) === kind) score += 4;
      if (myColour && colour(t) === myColour) score += 2;
      if (myPrice && Math.abs(Number(p.priceMin ?? 0) - myPrice) <= 25) score += 1;
      return { p, score };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, take)
    .map((r) => r.p);
}

/** "Similar": a short row of frames like this one, a tap puts one in the tray. */
export function SimilarFrames({ frame, products, fr }: { frame: FrameTried; products: Product[]; fr: boolean }) {
  const { framesTried, addFrameTried } = useSessionStore();
  const { kind } = useTrayFamily(frame, products);
  const tray = useMemo(() => new Set(framesTried.map((f) => f.productId)), [framesTried]);
  const list = useMemo(() => similarFrames(frame, products.filter((p) => !tray.has(productKey(p))), kind), [frame, products, tray, kind]);
  if (!list.length) return null;
  return (
    <View className="gap-[6px]">
      <Text className="text-body-sm text-text-tertiary">{fr ? 'Dans le même esprit' : 'Similar'}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
        {list.map((p) => (
          <Pressable key={productKey(p)} onPress={() => { addFrameTried(trayFrameFrom(p)); toast.success(fr ? 'Ajoutée au plateau' : 'Added to the tray', titleOf(p)); }}
            accessibilityRole="button" accessibilityLabel={fr ? `Ajouter ${titleOf(p)} au plateau` : `Add ${titleOf(p)} to the tray`}>
            {({ pressed }) => (
              <View className={`w-[132px] gap-[4px] ${pressed ? 'opacity-70' : ''}`}>
                <View className="w-[132px] h-[88px] rounded-md overflow-hidden" style={{ backgroundColor: frameTokens.photo }}>
                  <Image source={{ uri: sizedImage(p.images[0]!.url, 256) }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
                  <View className="absolute top-[6px] right-[6px] w-[24px] h-[24px] rounded-full bg-bg-page items-center justify-center">
                    <Plus size={14} color={kitColors.icon} />
                  </View>
                </View>
                <Text className="text-body-sm text-text-primary" numberOfLines={1}>{titleOf(p)}</Text>
              </View>
            )}
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

