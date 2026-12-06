import { useState, useEffect, useRef, useMemo, type ReactNode } from 'react';
import { ScrollView, View, Text, Pressable, useWindowDimensions } from 'react-native';
import { frame, pageEdge } from '@/src/ui/glass';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Camera, Check, ChevronLeft, Glasses, Heart, Plus } from 'lucide-react-native';
import { useProduct } from '@/src/api/useProducts';
import { useSuggestions } from '@/src/api/useSuggestions';
import { useCreateProductInteraction } from '@/src/api/useProductInteractions';
import { useProductEnhancement } from '@/src/api/useProductEnhancement';
import { useAddToWishlist } from '@/src/api/useClients';
import { usePromotion, promotionApplies } from '@/src/api/usePromotion';
import { pickFrameVariant, hasRealOptions, eyewearType, parseFrameTitle, groupByFamily } from '@/src/features/products/families';
import { frameSizes } from '@/src/features/products/sizing';
import { frameSpecs, frameCallouts, lowStockCount, metaValue } from '@/src/features/products/specs';
import { useRelatedProducts } from '@/src/api/useRelatedProducts';
import { useFamilyStock } from '@/src/api/useFamilyStock';
import { stockLine } from '@/src/api/familyStock';
import { useProducts } from '@/src/api/useProducts';
import { relatedGroups, type RelatedInput } from '@/src/features/products/related';
import { PhotoPager } from '@/src/features/products/FrameViews';
import { FramePhoto, FRAME_PHOTO_RATIO } from '@/src/ui/FramePhoto';
import { usePrivacyStore } from '@/src/features/privacy/PrivacyModeProvider';
import { useSessionStore } from '@/src/features/session/useSessionStore';
import { LoadingState } from '@/src/ui/LoadingState';
import { ErrorState } from '@/src/ui/ErrorState';
import { EmptyState } from '@/src/ui/EmptyState';
import { ColourSiblings } from '@/src/ui/ColourSiblings';
import { formatPrice, productTitle } from '@/src/ui/ProductCard';
import { Badge, Button, ChoiceChips, KeyValue, Section, kitColors } from '@/src/ui/kit';
import { ConfiguratorSheet } from '@/src/features/configurator/ConfiguratorSheet';
import { OrderSummarySheet } from '@/src/features/configurator/OrderSummarySheet';
import { toast } from '@/src/ui/useToastStore';
import { useT } from '@/src/i18n';
import { GuestTrayButton } from '@/src/features/tray/GuestTray';
import { useGuestTrayStore } from '@/src/features/tray/useGuestTrayStore';
import type { CartResult, ConfiguratorPriceSummary } from '@/src/api/configurator.types';
import { productKey, type ProductVariant } from '@/src/api/products.types';

const colourOf = (v: ProductVariant) => v.selectedOptions.find((o) => /^colou?r$/i.test(o.name))?.value ?? v.title ?? 'Default';
const text = (v: unknown) => (typeof v === 'string' ? v : (v as Record<string, string> | null)?.en ?? (v as Record<string, string> | null)?.fr ?? '');

/** A text metafield's value ("custom.composition": { value }). */
const metaText = (mf: Record<string, unknown> | undefined, key: string) => {
  const v = mf?.[`custom.${key}`] ?? mf?.[key];
  const value = v && typeof v === 'object' && 'value' in (v as object) ? (v as { value: unknown }).value : v;
  return typeof value === 'string' ? value.trim() : '';
};

interface Detail { key: string; weight: number; node: ReactNode }
const GAP = 24;

/** Cards dealt into `n` columns, each to the shortest so far, keeping their order within a column. Pure. */
export function inColumns<T extends { weight: number }>(items: T[], n: number): T[][] {
  const cols: T[][] = Array.from({ length: n }, () => []);
  const heights = Array.from({ length: n }, () => 0);
  for (const it of items) {
    const i = heights.indexOf(Math.min(...heights));
    cols[i]!.push(it);
    heights[i]! += it.weight;
  }
  return cols.filter((c) => c.length > 0);
}

/** Frame page: the photo (swiped through) beside the summary, details in columns, similar frames in rows; visit actions when a visit is open. */
export default function ProductDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const staff = usePrivacyStore((s) => s.mode) === 'staff';
  const { activeClientId, activeClientName, sessionId, mode, framesTried, addFrameTried } = useSessionStore();
  const inVisit = mode !== 'idle' && !!activeClientId;
  const tr = useT();
  const guestFrames = useGuestTrayStore((g) => g.frames);

  const { data: product, isLoading, error, refetch } = useProduct(id ?? '');
  const { data: suggestions } = useSuggestions(inVisit ? activeClientId : null, { limit: 50 });
  const { data: enhancement } = useProductEnhancement(product?.shopifyId ?? null);
  const logInteraction = useCreateProductInteraction();
  const familyStock = useFamilyStock(product?.shopifyId);
  const addToWishlist = useAddToWishlist();

  const [variantId, setVariantId] = useState<string | null>(null);
  const [ordering, setOrdering] = useState<{ cart?: CartResult; price?: ConfiguratorPriceSummary } | null>(null);
  const { data: promo } = usePromotion();
  const [saved, setSaved] = useState(false);
  const logged = useRef<string | null>(null);

  useEffect(() => { setVariantId(null); setSaved(false); }, [id]);

  // One "viewed" per product per visit.
  useEffect(() => {
    if (!product || !inVisit || logged.current === product.shopifyId) return;
    logged.current = product.shopifyId;
    logInteraction.mutate({ clientId: activeClientId!, productId: productKey(product), type: 'viewed', sessionId });
  }, [product, inVisit, activeClientId, sessionId, logInteraction]);

  // Lunettiq's variants are legacy lens options (BLACK FADE, POLARIZED…): never shown. Only real colour/size options are.
  const realOptions = useMemo(() => hasRealOptions(product?.variants ?? []), [product?.variants]);
  const colourVariants = useMemo(() => {
    const seen = new Set<string>();
    return (product?.variants ?? []).filter((v) => {
      const c = colourOf(v).toLowerCase();
      if (seen.has(c)) return false;
      seen.add(c);
      return true;
    });
  }, [product?.variants]);

  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  if (!product) return <EmptyState message="Frame not found" />;

  const title = productTitle(product);
  const variant = (realOptions ? product.variants?.find((v) => v.shopifyId === variantId) : undefined) ?? pickFrameVariant(product.variants);
  const key = productKey(product);
  const inTray = framesTried.some((f) => f.productId === key);
  const inGuestTray = guestFrames.some((f) => f.productId === key);
  const fit = inVisit ? suggestions?.find((s) => s.productId === key || s.productId === product.id) : undefined;
  const dims = frameSizes(product.metafields as Record<string, unknown> | undefined);
  const composition = metaText(product.metafields as Record<string, unknown> | undefined, 'composition')
    .split(/\r?\n/).map((l) => l.replace(/^[*\-•]\s*/, '').trim()).filter(Boolean);
  const onPromo = promotionApplies(promo, product.shopifyId);
  const lensesDone = !(inVisit && staff);
  const mf = product.metafields as Record<string, unknown> | undefined;
  const description = text(product.description) || text((product as { descriptions?: unknown }).descriptions);
  const specs = frameSpecs(mf);
  const kind = product.eyewearType === 'sun' || product.eyewearType === 'optical' ? product.eyewearType : eyewearType(product);
  const callouts = frameCallouts(kind);
  const productBadge = metaValue(mf, 'theme.badge');
  // Foundry's online count where it decides (sellableQuantity), else the store's on-hand.
  const units = variant?.sellableQuantity ?? variant?.inventoryQuantity;
  const fewLeft = variant?.availableForSale ? lowStockCount(units) : null;
  // Each store's count when Foundry links the frame to a stock item (P1), else the storefront's guess.
  const stores = familyStock.of({ handle: product.handle, id: product.id });
  const stock = stores ? null : variant ? (!variant.availableForSale ? 'out' : (units ?? 99) <= 3 ? 'low' : 'in') : product.viewHints?.stockBucket;
  const images = product.images.length ? product.images : variant?.imageUrl ? [{ url: variant.imageUrl, alt: title }] : [];
  const addToTray = () => {
    if (inTray) return;
    addFrameTried({
      id: `${key}-${Date.now()}`, productId: key, productName: title, variantId: variant?.shopifyId,
      imageUrl: images[0]?.url, verdict: undefined, notes: '', photoIds: [], triedAt: Date.now(),
    });
    toast.success('Added to the tray', `${title} · ${activeClientName ?? 'visit'}`);
  };

  // A photo of the client wearing this frame: it joins the tray, then the camera opens filed under it.
  const takePhoto = () => {
    if (!activeClientId) return;
    if (!inTray) addToTray();
    router.push({ pathname: '/clients/[id]/fitting', params: { id: activeClientId, productId: key, productName: title } });
  };

  // No visit open: the frame goes in the guest tray, to be given to a client later.
  const addToGuestTray = () => {
    const added = useGuestTrayStore.getState().add({
      id: `${key}-${Date.now()}`, productId: key, productName: title, variantId: variant?.shopifyId,
      imageUrl: images[0]?.url, verdict: undefined, notes: '', photoIds: [], triedAt: Date.now(),
    });
    if (added) toast.success(tr('tray.added'), tr('tray.addedBody', { name: title }));
  };

  const save = async () => {
    if (!activeClientId || !variant) return;
    try {
      await addToWishlist.mutateAsync({ clientId: activeClientId, variantId: variant.shopifyId });
      setSaved(true);
      toast.success('Saved to their wishlist', title);
    } catch {
      toast.error('Couldn’t save to the wishlist', 'Check the connection and try again.');
    }
  };

  // A narrow iPad (mini, 11-inch upright) cannot fit four full labels beside Back: the last one ran off the screen.
  const tight = width < 900;
  // The photo is 4 wide by 5 tall and is shown whole: as tall as the screen allows beside the summary, never wider than about half the page.
  const edge = pageEdge(width);
  const contentW = width - edge * 2;
  const landscape = width > height;
  const photoH = Math.round(Math.max(320, Math.min(height - (landscape ? 200 : 440), (contentW * (landscape ? 0.46 : 0.54)) / FRAME_PHOTO_RATIO)));
  const photoW = Math.round(photoH * FRAME_PHOTO_RATIO);
  // The buy-box lines sit in the summary beside the photo (there is room under the colours); on a very narrow column, among the cards below.
  const roomy = contentW - photoW - GAP >= 260;
  // In landscape the summary column is wide: the size card sits beside the name and colours, not below the fold.
  const sizeBeside = contentW - photoW - GAP >= 540 && dims.length > 0;
  const name = parseFrameTitle(title);
  const calloutLines = (
    <View className="gap-[8px]">
      {callouts.map((line) => (
        <View key={line} className="flex-row items-center gap-[10px]">
          <Check size={16} color={kitColors.textTertiary} />
          <Text className="text-body-md text-text-secondary flex-1">{line}</Text>
        </View>
      ))}
    </View>
  );
  // Each card with a rough height (rows, or lines of text), so the columns come out even.
  const lines = (t: string) => 3 + Math.ceil(t.length / 60);
  const details = ([
    dims.length && !sizeBeside ? { key: 'size', weight: 2 + dims.length, node: <Section title="Size"><KeyValue mono dense rows={dims} /></Section> } : null,
    specs.length ? { key: 'specs', weight: 2 + specs.length, node: <Section title="Specs"><KeyValue dense rows={specs} /></Section> } : null,
    roomy ? null : { key: 'included', weight: 2 + callouts.length, node: <Section title="Included">{calloutLines}</Section> },
    onPromo && promo?.messages?.banner?.en ? { key: 'promo', weight: lines(promo.messages.banner.en), node: <Section title={promo.title?.en ?? 'Promotion'}><Text className="text-body-md text-text-primary">{promo.messages.banner.en}</Text></Section> } : null,
    staff && (stores || (variant && (variant.sku || variant.inventoryQuantity != null))) ? {
      key: 'stock', weight: 3 + (stores ? 1 + stores.elsewhere.length : 1), node: (
        <Section title="Stock">
          <KeyValue mono rows={stores ? [
            { label: 'This store', value: String(stores.here) },
            ...stores.elsewhere.map((s) => ({ label: s.name, value: String(s.available) })),
            { label: 'SKU', value: variant?.sku ?? null },
          ] : [
            { label: 'SKU', value: variant?.sku ?? null },
            { label: 'On hand', value: variant?.inventoryQuantity != null ? String(variant.inventoryQuantity) : null },
          ]} />
        </Section>
      ),
    } : null,
    enhancement?.fittingGuidance?.en ? { key: 'fitting', weight: lines(enhancement.fittingGuidance.en), node: <Section title="Fitting guidance"><Text className="text-body-md text-text-primary">{enhancement.fittingGuidance.en}</Text></Section> } : null,
    description ? { key: 'about', weight: lines(description), node: <Section title="About"><Text className="text-body-md text-text-primary">{description}</Text></Section> } : null,
    composition.length ? {
      key: 'details', weight: 2 + composition.length, node: (
        <Section title="Details">
          <View className="gap-[4px]">{composition.map((line) => <Text key={line} className="text-body-md text-text-secondary">· {line}</Text>)}</View>
        </Section>
      ),
    } : null,
    enhancement?.story?.en ? { key: 'story', weight: lines(enhancement.story.en), node: <Section title="Story"><Text className="text-body-md text-text-secondary">{enhancement.story.en}</Text></Section> } : null,
  ] as (Detail | null)[]).filter((d): d is Detail => d !== null);
  return (
    <View className="flex-1 bg-bg-page">
      <View className="flex-row items-center gap-[12px] py-[12px] border-b border-border" style={{ paddingHorizontal: edge }}>
        {/* "Frames" goes to the list (it's underneath in the stack), not to whatever screen opened this one. */}
        <Pressable onPress={() => router.navigate('/products')} className="flex-row items-center gap-[4px] min-h-[44px] -ml-[6px]" accessibilityRole="button" accessibilityLabel="Back to Frames">
          <ChevronLeft size={20} color={kitColors.textTertiary} />
          <Text className="text-body-md text-text-tertiary">Frames</Text>
        </Pressable>
        <View className="flex-1" />
        {inVisit ? (
          <>
            {staff ? (
              <Button label={saved ? 'Saved' : tight ? 'Save' : 'Save to wishlist'} icon={Heart} variant="ghost" onPress={save} disabled={saved || !variant} loading={addToWishlist.isPending} />
            ) : null}
            <Button label="Photo" icon={Camera} onPress={takePhoto} />
            <Button label={tight ? 'Lenses' : 'Choose lenses'} accessibilityLabel="Choose lenses" icon={Glasses} onPress={() => setOrdering({})} />
            <Button label={inTray ? 'In the tray' : 'Add to tray'} icon={Plus} variant="primary" onPress={addToTray} disabled={inTray} />
          </>
        ) : (
          <>
            <GuestTrayButton />
            <Button label="Choose lenses" icon={Glasses} onPress={() => setOrdering({})} />
            <Button label={inGuestTray ? tr('tray.inTray') : tr('tray.add')} icon={Plus} variant="primary" onPress={addToGuestTray} disabled={inGuestTray} />
          </>
        )}
      </View>

      {/* One page that scrolls: the photo beside the frame's name, colours and price, then its details in columns, then similar frames. */}
      <ScrollView className="flex-1" contentContainerStyle={{ paddingTop: 20, paddingBottom: 140, gap: 24 }} showsVerticalScrollIndicator={false}>
        <View className="flex-row" style={{ paddingHorizontal: edge, gap: GAP }}>
          <View className="rounded-[28px] overflow-hidden" style={{ width: photoW, height: photoH, backgroundColor: frame.photo }}>
            {images.length ? (
              <PhotoPager key={key} urls={images.map((im) => im.url)} width={photoW} height={photoH} label={title} />
            ) : (
              <View className="flex-1 items-center justify-center"><Text className="text-body-md text-text-dim">No photo</Text></View>
            )}
          </View>

          <View className="flex-1 flex-row items-start" style={{ minHeight: photoH, gap: GAP }}>
          <View className="flex-1 gap-[18px]">
            <View className="gap-[6px]">
              <Text className="text-display-lg text-text-primary" numberOfLines={2} adjustsFontSizeToFit>{name.family}</Text>
              <View className="flex-row items-center gap-[10px] flex-wrap">
                {staff && formatPrice(variant?.price ?? product.priceMin) ? (
                  <Text className="text-heading-lg text-text-primary" style={{ fontVariant: ['tabular-nums'] }}>{formatPrice(variant?.price ?? product.priceMin)}</Text>
                ) : null}
                {staff && variant?.compareAtPrice ? <Text className="text-body-md text-text-tertiary line-through">{formatPrice(variant.compareAtPrice)}</Text> : null}
                {stores ? (
                  stores.state === 'here' ? <Badge tone={stores.here <= 1 ? 'warning' : 'success'} dot>{stores.here <= 1 ? 'Last one here' : 'In stock here'}</Badge>
                    : stores.state === 'elsewhere' ? <Badge tone="warning">{`At ${stores.elsewhere[0]!.name}`}</Badge>
                    : <Badge tone="danger">Out of stock</Badge>
                ) : null}
                {stock === 'out' ? <Badge tone="danger">Out of stock</Badge> : stock === 'low' ? <Badge tone="warning">Low stock</Badge> : stock === 'in' ? <Badge tone="success" dot>In stock</Badge> : null}
                {inTray ? <Badge tone="info">In the tray</Badge> : null}
                {onPromo && promo?.messages?.badge?.en ? <Badge tone="info">{promo.messages.badge.en}</Badge> : null}
                {productBadge ? <Badge>{productBadge}</Badge> : null}
                {fewLeft && !stores ? <Badge tone="warning">{`Only ${fewLeft} left`}</Badge> : null}
              </View>
              {staff && stores ? <Text className="text-body-sm text-text-secondary" style={{ fontVariant: ['tabular-nums'] }}>{stockLine(stores)}</Text> : null}
            </View>

            {fit && fit.score >= 3 ? (
              <View className="gap-[6px]">
                <View className="flex-row"><Badge tone="success" dot>{fit.score >= 5 ? 'Good fit for this client' : 'Close fit for this client'}</Badge></View>
                {fit.matchReasons?.length ? <Text className="text-body-sm text-text-secondary">{fit.matchReasons.join(' · ')}</Text> : null}
              </View>
            ) : null}

            {product.shopifyId ? <ColourSiblings productId={product.shopifyId} currentHandle={product.handle} type={kind} /> : null}

            {realOptions && colourVariants.length > 1 ? (
              <View className="gap-[8px]">
                <Text className="text-body-sm text-text-tertiary">
                  {colourVariants.some((v) => v.selectedOptions.some((o) => /^colou?r$/i.test(o.name))) ? 'Colour' : 'Version'}
                </Text>
                <ChoiceChips
                  options={colourVariants.map((v) => ({ key: v.shopifyId, label: `${colourOf(v).charAt(0)}${colourOf(v).slice(1).toLowerCase()}${v.availableForSale ? '' : ' · out of stock'}` }))}
                  value={variant?.shopifyId ?? null}
                  onChange={(k: string | null) => k && setVariantId(k)}
                />
              </View>
            ) : null}

            {roomy ? <View className="pt-[6px]">{calloutLines}</View> : null}
          </View>
          {sizeBeside ? <View className="flex-1"><Section title="Size"><KeyValue mono dense rows={dims} /></Section></View> : null}
          </View>
        </View>

        <View className="flex-row items-start" style={{ paddingHorizontal: edge, gap: GAP }}>
          {inColumns(details, contentW >= 1000 ? 3 : 2).map((col, i) => (
            <View key={i} className="flex-1 gap-[20px]">{col.map((d) => <View key={d.key}>{d.node}</View>)}</View>
          ))}
        </View>

        <RelatedFrames handle={product.handle} current={{ family: name.family, colour: name.colour, shape: metaValue(mf, 'frame_shape'), material: metaValue(mf, 'frame_material'), type: kind }} staff={staff} edge={edge} onOpen={(to) => router.push(`/products/${to}`)} />
      </ScrollView>

      {ordering && !ordering.cart ? (
        <ConfiguratorSheet
          visible
          productId={product.id ?? product.shopifyId}
          productName={title}
          variantId={variant?.shopifyId}
          basePrice={variant ? Math.round(Number(variant.price) * 100) : 0}
          completeLabel={lensesDone ? 'Done' : 'Continue to order'}
          onClose={() => setOrdering(null)}
          onComplete={(cart, price) => {
            if (!lensesDone) { setOrdering({ cart, price }); return; }
            // Outside a visit it's a price walk-through: no order without a client.
            setOrdering(null);
            toast.success(`With these lenses: ${formatPrice(price.total / 100) ?? ''}`, inVisit ? 'Switch to staff mode to order.' : 'Start a visit to order them for a client.');
          }}
        />
      ) : null}
      {ordering?.cart && ordering.price ? (
        <OrderSummarySheet
          visible
          productId={product.id ?? product.shopifyId}
          productName={title}
          variantId={variant?.shopifyId}
          cartResult={ordering.cart}
          priceSummary={ordering.price}
          clientId={activeClientId ?? undefined}
          sessionId={sessionId ?? undefined}
          onClose={() => setOrdering(null)}
          onOrderCreated={() => { setOrdering(null); toast.success('Order created', 'It’s in Orders.'); }}
        />
      ) : null}
    </View>
  );
}

// The Frames list's own request (same key), so the catalogue is already on the device.
const CATALOGUE = { limit: 300, offset: 0 };

/** Similar frames in rows by what they share: shape, colour, material, size. See relatedGroups. */
function RelatedFrames({ handle, current, staff, edge, onOpen }: { handle: string; current: RelatedInput['current']; staff: boolean; edge: number; onOpen: (to: string) => void }) {
  const { data: related = [] } = useRelatedProducts(handle);
  const { data: catalogue } = useProducts(CATALOGUE);
  const families = useMemo(() => groupByFamily(catalogue?.data ?? []), [catalogue]);
  const groups = useMemo(() => relatedGroups({ related, families, current }), [related, families, current.family, current.colour, current.shape, current.material, current.type]);
  if (!groups.length) return null;
  return (
    <View className="gap-[28px] pt-[8px]">
      {groups.map((g) => (
        <View key={g.key} className="gap-[12px]">
          <View className="flex-row items-baseline gap-[10px]" style={{ paddingHorizontal: edge }}>
            <Text className="text-heading-lg text-text-primary">{g.label}</Text>
            <Text className="text-body-md text-text-dim" style={{ fontVariant: ['tabular-nums'] }}>{g.items.length}</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 14, paddingHorizontal: edge }}>
            {g.items.map((r) => (
              <Pressable key={r.key} onPress={() => onOpen(r.to)} accessibilityRole="button" accessibilityLabel={[r.name, r.note].filter(Boolean).join(', ')} style={{ width: 168 }}>
                {({ pressed }) => (
                  <View style={{ transform: [{ scale: pressed ? 0.98 : 1 }] }}>
                    <View className="rounded-[22px] overflow-hidden" style={{ aspectRatio: FRAME_PHOTO_RATIO, backgroundColor: frame.photo }}>
                      {r.image ? <FramePhoto url={r.image} width={384} /> : null}
                    </View>
                    <View className="px-[4px] pt-[10px] gap-[2px]">
                      <Text className="text-body-md text-text-primary" numberOfLines={1}>{r.name}</Text>
                      <Text className="text-body-sm text-text-tertiary" numberOfLines={1}>
                        {[r.note, staff && r.price ? formatPrice(r.price) : null].filter(Boolean).join(' · ')}
                      </Text>
                    </View>
                  </View>
                )}
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ))}
    </View>
  );
}
