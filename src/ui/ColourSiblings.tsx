import { useMemo } from 'react';
import { View, Text, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { sizedImage } from '@/src/ui/imageUrl';
import { FilterChips } from '@/src/ui/kit/FilterChips';
import { useProductFamily } from '@/src/api/useProductFamily';
import type { ProductSibling } from '@/src/api/families.types';
import { colourFromName } from '@/src/features/products/colourNames';
import { useFamilyStock } from '@/src/api/useFamilyStock';
import type { FrameStock } from '@/src/api/familyStock';
import { kitColors } from '@/src/ui/kit/colors';

interface ColourSiblingsProps {
  productId: string;
  currentHandle?: string;
  /** The frame's own type, used until the family loads. */
  type?: 'optical' | 'sun' | null;
}

// --- Swatch ---

/** The colour as lunettiq.com paints it: its swatch image, two tones split down the middle, or one colour. */
export function FrameSwatch({ sibling, size = 18 }: { sibling: Pick<ProductSibling, 'colourHex' | 'colourHex2' | 'swatchImage'>; size?: number }) {
  const style = { width: size, height: size, borderRadius: size / 2 };
  if (sibling.swatchImage) {
    return <Image source={{ uri: sizedImage(sibling.swatchImage, size * 3) }} style={style} contentFit="cover" accessibilityIgnoresInvertColors />;
  }
  if (!sibling.colourHex) return null;
  // Swatch colours are product data (the frame's acetate), not UI colours.
  return (
    <View className="overflow-hidden border border-border flex-row" style={style}>
      <View style={{ flex: 1, backgroundColor: sibling.colourHex }} />
      {sibling.colourHex2 ? <View style={{ flex: 1, backgroundColor: sibling.colourHex2 }} /> : null}
    </View>
  );
}

// --- Colour dot ---

const titleCase = (v: string) => v.charAt(0).toUpperCase() + v.slice(1).toLowerCase();

/**
 * One colour of the family as a dot: the store's swatch, else the colour its name stands for,
 * else (a name that says nothing) the middle of the frame's own photo. The current colour has a ring.
 */
/** Words for a colour's stock, for its label and the screen reader. */
export function stockWords(s: FrameStock | undefined, fr = false): string | null {
  if (!s) return null;
  if (s.state === 'here') return fr ? `${s.here} ici` : `${s.here} here`;
  if (s.state === 'elsewhere') return fr ? `à ${s.elsewhere[0]!.name}` : `at ${s.elsewhere[0]!.name}`;
  return fr ? 'aucune en magasin' : 'none in any store';
}

/** A small mark on a colour: filled green in this store, amber in another, a hollow ring in none. */
export function StockMark({ stock, size = 12 }: { stock: FrameStock | undefined; size?: number }) {
  if (!stock) return null;
  const fill = stock.state === 'here' ? kitColors.success : stock.state === 'elsewhere' ? kitColors.warning : 'transparent';
  return (
    <View pointerEvents="none" style={{ position: 'absolute', right: 2, bottom: 2, width: size, height: size, borderRadius: size / 2, backgroundColor: fill, borderWidth: 2, borderColor: stock.state === 'none' ? kitColors.textTertiary : kitColors.inverse }} />
  );
}

function ColourDot({ sibling, isCurrent, onPress, stock }: { sibling: ProductSibling; isCurrent: boolean; onPress: () => void; stock?: FrameStock }) {
  const name = titleCase(sibling.colour ?? sibling.title);
  const words = stockWords(stock);
  const named = sibling.swatchImage || sibling.colourHex ? null : colourFromName(sibling.colour);
  const size = 34;
  return (
    <Pressable onPress={onPress} hitSlop={4} accessibilityRole="button" accessibilityLabel={`${name}${isCurrent ? ', current' : ''}${words ? `, ${words}` : ''}`} accessibilityState={{ selected: isCurrent }}>
      {({ pressed }) => (
        <View className={`w-[46px] h-[46px] rounded-full items-center justify-center border-2 ${isCurrent ? 'border-accent' : 'border-transparent'}`} style={{ opacity: pressed ? 0.7 : 1 }}>
          {sibling.swatchImage || sibling.colourHex ? <FrameSwatch sibling={sibling} size={size} />
            : named ? <FrameSwatch sibling={{ colourHex: named.hex, colourHex2: named.hex2 }} size={size} />
            : sibling.image ? <Image source={{ uri: sizedImage(sibling.image, 128) }} style={{ width: size, height: size, borderRadius: size / 2 }} contentFit="cover" accessibilityIgnoresInvertColors />
            : <View className="bg-bg-elevated items-center justify-center" style={{ width: size, height: size, borderRadius: size / 2 }}><Text className="text-body-sm text-text-secondary">{name.charAt(0)}</Text></View>}
          <StockMark stock={stock} />
        </View>
      )}
    </Pressable>
  );
}

/**
 * Family switcher for product detail (PRD-02).
 * Shows: Optical/Sun toggle (when both exist) → colour dots.
 * Mirrors Foundry's LunettiqFamilySwitcher pattern.
 */
type Kind = 'optical' | 'sun';
const kindOf = (s: Pick<ProductSibling, 'type'>): Kind => (s.type === 'sun' ? 'sun' : 'optical');
const colourKey = (s: Pick<ProductSibling, 'colour' | 'handle'>) => (s.colour ?? s.handle).trim().toLowerCase();

/**
 * What the switcher shows for the frame on screen. The active type is always the
 * current frame's (it used to be state set once, before the family had loaded, so
 * it stuck on Optical). Colours are matched without case ("GREEN" / "Green").
 * Pure, tested.
 */
export function familyView(siblings: ProductSibling[], current: { handle?: string; shopifyId: string }, fallbackType: Kind | null = null) {
  const currentSibling = siblings.find((s) => s.handle === current.handle || s.shopifyId === current.shopifyId);
  const activeType: Kind = currentSibling ? kindOf(currentSibling) : fallbackType ?? 'optical';
  const types = new Set(siblings.map(kindOf));
  const byOrder = (a: ProductSibling, b: ProductSibling) => a.sortOrder - b.sortOrder;
  const colours = siblings.filter((s) => kindOf(s) === activeType).sort(byOrder);
  /** Where a tap on Optical / Sun goes: the same colour in that type, else its first colour; null when already there. */
  const targetFor = (type: Kind): ProductSibling | null => {
    if (type === activeType) return null;
    const ofType = siblings.filter((s) => kindOf(s) === type).sort(byOrder);
    const sameColour = currentSibling ? ofType.find((s) => colourKey(s) === colourKey(currentSibling)) : undefined;
    return sameColour ?? ofType[0] ?? null;
  };
  return { currentSibling, activeType, colours, hasBothTypes: types.has('optical') && types.has('sun'), targetFor };
}

export function ColourSiblings({ productId, currentHandle, type }: ColourSiblingsProps) {
  const router = useRouter();
  const { data: family } = useProductFamily(productId);
  const stockOf = useFamilyStock(productId).of;
  const view = useMemo(
    () => familyView(family?.siblings ?? [], { handle: currentHandle, shopifyId: productId }, type ?? null),
    [family?.siblings, currentHandle, productId, type],
  );
  const { currentSibling, activeType, hasBothTypes } = view;
  const filteredSiblings = view.colours;

  if (!family?.siblings?.length || (family.siblings.length <= 1 && !hasBothTypes)) return null;

  const handleSiblingPress = (sibling: ProductSibling) => {
    if (sibling.handle === currentHandle || sibling.shopifyId === productId) return;
    // Replace (not push) so back button returns to product list, not previous sibling
    router.replace(`/products/${sibling.shopifyId}`);
  };

  const handleTypeSwitch = (next: Kind) => {
    const target = view.targetFor(next);
    // Replace so Back returns to the list, not the other type.
    if (target) router.replace(`/products/${target.shopifyId}`);
  };

  return (
    <View className="gap-[12px]">
      {/* Optical / Sun toggle */}
      {hasBothTypes && (
        <View className="flex-row">
          <FilterChips<Kind>
            value={activeType}
            onChange={handleTypeSwitch}
            options={[{ key: 'optical', label: 'Optical' }, { key: 'sun', label: 'Sun' }]}
          />
        </View>
      )}

      {/* Colours: one dot each, the current one ringed and named (the hero photo already shows the frame). */}
      {filteredSiblings.length >= 1 && (
        <View className="gap-[6px]">
          <Text className="text-body-sm text-text-tertiary">
            Colour <Text className="text-text-primary font-medium">{currentSibling?.colour ? titleCase(currentSibling.colour) : ''}</Text>
            {filteredSiblings.length > 1 ? ` · ${filteredSiblings.length} colours` : ''}
          </Text>
          <View className="flex-row flex-wrap gap-[4px] -ml-[6px]">
            {filteredSiblings.map((sibling) => (
              <ColourDot
                key={sibling.shopifyId}
                sibling={sibling}
                isCurrent={sibling.handle === currentHandle || sibling.shopifyId === productId}
                onPress={() => handleSiblingPress(sibling)}
                stock={stockOf({ handle: sibling.handle })}
              />
            ))}
          </View>
        </View>
      )}
    </View>
  );
}
