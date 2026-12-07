import { View, Text, FlatList, TextInput, useWindowDimensions, RefreshControl } from 'react-native';
import { useState, useEffect, useMemo, useCallback } from 'react';
import { GlassPane } from '@/src/ui/glass';
import { useRouter } from 'expo-router';
import { ScanLine, Search, SlidersHorizontal } from 'lucide-react-native';
import { useProducts } from '@/src/api/useProducts';
import { useSuggestions } from '@/src/api/useSuggestions';
import { useFilters } from '@/src/api/useFilters';
import { useSessionStore } from '@/src/features/session/useSessionStore';
import { ProductCard, gridColumns } from '@/src/ui/ProductCard';
import { FilterSheet } from '@/src/ui/FilterSheet';
import { LoadingState } from '@/src/ui/LoadingState';
import { ErrorState } from '@/src/ui/ErrorState';
import { EmptyState } from '@/src/ui/EmptyState';
import { Badge, Button, FilterChips, PageHeader, kitColors } from '@/src/ui/kit';
import { productKey, type ProductListParams } from '@/src/api/products.types';
import { groupByFamily, eyewearType, type EyewearType, type FrameFamily } from '@/src/features/products/families';
import { usePromotion, promotionApplies } from '@/src/api/usePromotion';
import { searchProducts } from '@/src/features/products/search';
import { metaValue } from '@/src/features/products/specs';
import { isUnhelpfulGroup } from '@/src/features/products/frameRows';
import { FrameRows, FrameFlip } from '@/src/features/products/FrameViews';
import { useLangStore } from '@/src/i18n';
import { GuestTrayButton } from '@/src/features/tray/GuestTray';


type Kind = 'all' | EyewearType;
/** How the catalogue is laid out: the grid, rows by a filter group (shape, colour…), or one at a time. */
type Layout = 'grid' | 'flip' | `by:${string}`;
// The whole catalogue in one page (158 frames on the demo store): families need every colour to group.
const PAGE = 300;

const familyLine = (f: FrameFamily) => {
  const colours = f.colours.length > 1 ? `${f.colours.length} colours` : f.colours[0] ? f.colours[0].charAt(0) + f.colours[0].slice(1).toLowerCase() : null;
  const kinds = f.types.length === 2 ? 'Optical & sun' : f.types[0] === 'sun' ? 'Sun' : f.types[0] === 'optical' ? 'Optical' : null;
  return [colours, kinds].filter(Boolean).join(' · ');
};

/** Frames — the catalogue, for stock checks and browsing outside (or during) a visit. */
export default function FramesScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  // Square cards, Foundry-style: 3 across in portrait, 4 in landscape (tab bar floats at the bottom).
  const numColumns = gridColumns(width - 48);
  const { activeClientId, activeClientName, mode } = useSessionStore();
  const inVisit = mode !== 'idle' && !!activeClientId;

  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  // Every frame is the same price, so there is no price sort: best matches first in a visit, newest otherwise.
  const sort = inVisit ? 'best-match' : 'newest';
  const [stock, setStock] = useState<string[]>([]);
  const [facets, setFacets] = useState<Record<string, string[]>>({});
  const [showFilters, setShowFilters] = useState(false);
  const [kind, setKind] = useState<Kind>('all');
  const [view, setView] = useState<Layout>('grid');
  const lang = useLangStore((st) => st.uiLang);
  const { data: promo } = usePromotion();
  const [limit, setLimit] = useState(PAGE);
  // Height of the floating bar over the list; the lists start below it and scroll under it.
  const [barH, setBarH] = useState(148);

  useEffect(() => {
    const t = setTimeout(() => { setDebounced(query.trim()); setLimit(PAGE); }, 250);
    return () => clearTimeout(t);
  }, [query]);

  // Search and stock run on the device: Foundry's storefront products endpoint ignores `q` and
  // `stock` (every search returned the whole catalogue), and the whole catalogue is loaded anyway.
  const params: ProductListParams = useMemo(() => ({ limit, offset: 0 }), [limit]);
  const { data, isLoading, error, refetch, isRefetching } = useProducts(params);
  const { data: rawFilters } = useFilters();
  // Material is left out: almost every frame is acetate, so it filters nothing (Dec 6).
  const filterData = useMemo(() => (rawFilters ? { ...rawFilters, groups: rawFilters.groups.filter((g) => !isUnhelpfulGroup(g)) } : undefined), [rawFilters]);
  const { data: suggestions } = useSuggestions(inVisit ? activeClientId : null, { limit: 50 });

  const scores = useMemo(() => new Map((suggestions ?? []).map((s) => [s.productId, s])), [suggestions]);

  const products = useMemo(() => {
    let list = data?.data ?? [];
    // Multi-stock selections and facets are filtered here (the API takes one stock value).
    if (stock.length) list = list.filter((p) => stock.includes(p.viewHints?.stockBucket ?? 'in'));
    if (kind !== 'all') list = list.filter((p) => eyewearType(p) === kind);
    const active = Object.entries(facets).filter(([, v]) => v.length);
    if (active.length && filterData?.products) {
      list = list.filter((p) => {
        const map = filterData.products[productKey(p)];
        return !!map && active.every(([g, vals]) => vals.some((v) => (map[g] ?? []).includes(v)));
      });
    }
    // A search ranks by how well each frame matches.
    const searched = debounced ? searchProducts(list, debounced) : list;
    const sorted = [...searched];
    if (sort === 'best-match' && !debounced) sorted.sort((a, b) => (scores.get(productKey(b))?.score ?? 0) - (scores.get(productKey(a))?.score ?? 0));
    return sorted;
  }, [data, stock, facets, filterData, sort, scores, kind, debounced]);

  // One card per family (AURA: green and tortoise, optical and sun), as on lunettiq.com.
  const families = useMemo(() => groupByFamily(products, kind === 'all' ? null : kind), [products, kind]);

  // Rows can be organised by any filter group that sorts frames into a handful of values.
  const groupable = useMemo(() => (filterData?.groups ?? []).filter((g) => g.displayType !== 'range' && g.values.length > 1).slice(0, 4), [filterData]);
  // Shape and colour come first: they are how people choose. From the store's filters when it
  // has them, else from the frames themselves (the shape metafield, the colour in the name).
  const layouts = useMemo(() => {
    const label = (g: (typeof groupable)[number]) => `By ${(g.label?.[lang] ?? g.label?.en ?? g.code).toLowerCase()}`;
    const shape = groupable.find((g) => /shape|forme/i.test(g.code));
    const colour = groupable.find((g) => /colou?r|couleur/i.test(g.code));
    const hasShape = !!shape || products.some((p) => metaValue(p.metafields as Record<string, unknown> | undefined, 'frame_shape'));
    return [
      { key: 'grid' as Layout, label: 'Grid' },
      ...(hasShape ? [{ key: (shape ? `by:${shape.code}` : 'by:~shape') as Layout, label: 'By shape' }] : []),
      { key: (colour ? `by:${colour.code}` : 'by:~colour') as Layout, label: 'By colour' },
      ...groupable.filter((g) => g !== shape && g !== colour).map((g) => ({ key: `by:${g.code}` as Layout, label: label(g) })),
      { key: 'flip' as Layout, label: 'One at a time' },
    ];
  }, [groupable, products, lang]);
  const rowGroup = view.startsWith('by:') ? groupable.find((g) => `by:${g.code}` === view) : undefined;
  const open = useCallback((f: FrameFamily, member?: Parameters<typeof productKey>[0]) => router.push(`/products/${productKey(member ?? f.lead)}`), [router]);

  const total = data?.meta?.total ?? products.length;
  const activeFilters = stock.length + Object.values(facets).reduce((n, v) => n + v.length, 0);
  const flip = view === 'flip';
  // What is narrowing the list while the search and type chips are out of sight.
  const narrowed = activeFilters + (kind !== 'all' ? 1 : 0) + (debounced ? 1 : 0);
  const clear = useCallback(() => { setQuery(''); setStock([]); setFacets({}); setKind('all'); }, []);

  const toggleFacet = useCallback((group: string, value: string) => {
    setFacets((f) => {
      const cur = f[group] ?? [];
      return { ...f, [group]: cur.includes(value) ? cur.filter((v) => v !== value) : [...cur, value] };
    });
  }, []);

  const renderItem = useCallback(({ item }: { item: FrameFamily }) => {
    // Best fit across the family's colours.
    const s = item.members.map((m) => scores.get(productKey(m))).filter(Boolean).sort((a, b) => (b!.score ?? 0) - (a!.score ?? 0))[0];
    return (
      <View style={{ width: `${100 / numColumns}%` }} className="p-[12px]">
        <ProductCard
          product={item.lead}
          name={item.name}
          subtitle={familyLine(item)}
          priceFrom={item.priceMin}
          stockStatus={item.stockBucket}
          onPress={() => router.push(`/products/${productKey(item.lead)}`)}
          fitScore={inVisit ? s?.score ?? null : null}
          fitReasons={s?.matchReasons}
        />
      </View>
    );
  }, [scores, numColumns, router, inVisit]);

  const viewChips = <FilterChips<Layout> value={view} onChange={setView} options={layouts} />;

  return (
    <View className="flex-1 bg-bg-page">
      <PageHeader
        title={inVisit ? `Frames for ${activeClientName?.split(' ')[0] ?? 'the client'}` : 'Frames'}
        subtitle={`${families.length} ${families.length === 1 ? 'frame' : 'frames'} · ${products.length} ${products.length === 1 ? 'colourway' : 'colourways'}${inVisit && !debounced ? ' · best matches first' : ''}`}
        meta={inVisit ? <Badge tone="success" dot>Visit open</Badge> : undefined}
        actions={<>{inVisit ? null : <GuestTrayButton />}<Button label="Scan" icon={ScanLine} onPress={() => router.push('/products/scanner')} /></>}
      />
      {/* Frames scroll under a floating glass bar (search, filters, views) rather than being cut off at its edge. */}
      <View className="flex-1">
        {/* The list starts below the bar's rounded corners, so nothing shows in them. */}
        <View className="flex-1" style={{ marginTop: 32 }}>
        {isLoading && !data ? <LoadingState /> : error && !data ? <ErrorState error={error} onRetry={refetch} /> : families.length === 0 ? (
          <EmptyState message={debounced || activeFilters || kind !== 'all' ? 'No frames match. Try fewer filters.' : 'No frames in the catalogue yet.'} actionLabel={debounced || activeFilters || kind !== 'all' ? 'Clear search and filters' : undefined} onAction={debounced || activeFilters || kind !== 'all' ? clear : undefined} />
        ) : view.startsWith('by:') ? (
          <FrameRows topInset={barH - 32} families={families} group={rowGroup} meta={view === 'by:~shape' ? 'frame_shape' : undefined} filterData={filterData} subtitle={familyLine} onOpen={open} />
        ) : view === 'flip' ? (
          <FrameFlip topInset={barH - 32} families={families} subtitle={familyLine} onOpen={open} />
        ) : (
          <FlatList
            key={`grid-${numColumns}`}
            data={families}
            keyExtractor={(f) => f.key}
            numColumns={numColumns}
            renderItem={renderItem}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={{ paddingHorizontal: 24, paddingTop: barH - 20, paddingBottom: 140 }}
            scrollIndicatorInsets={{ top: barH - 32 }}
            refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} />}
            onEndReached={() => { if ((data?.data?.length ?? 0) < total) setLimit((l) => l + PAGE); }}
            onEndReachedThreshold={0.6}
            ListFooterComponent={(data?.data?.length ?? 0) < total ? <Text className="text-body-sm text-text-tertiary text-center py-[16px]">Loading more…</Text> : null}
          />
        )}
        </View>
        <View pointerEvents="box-none" style={{ position: 'absolute', top: 0, left: 24, right: 24 }}>
          {/* Frames (white studio photos) scroll under this bar: clear glass turns white over them and the labels vanish, so it is the dark pane. */}
          <GlassPane radius={32} strong className="p-[12px] gap-[12px]">
            <View onLayout={(e) => setBarH(Math.ceil(e.nativeEvent.layout.height) + 24)} className="gap-[12px]">
            {/* One at a time: the photo is the point, so the bar shrinks to its row of views. */}
            {flip ? null : <View className="flex-row items-center gap-[12px]">
              <View className="flex-1 flex-row items-center gap-[10px] bg-bg-elevated rounded-full px-[18px] min-h-[48px]">
                <Search size={18} color={kitColors.iconMuted} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search by name, shape or colour"
                  placeholderTextColor={kitColors.iconMuted}
                  className="flex-1 text-body-md text-text-primary"
                  autoCapitalize="none"
                  autoCorrect={false}
                  accessibilityLabel="Search frames"
                />
              </View>
              <Button label={activeFilters ? `Filters · ${activeFilters}` : 'Filters'} icon={SlidersHorizontal} variant={activeFilters ? 'primary' : 'secondary'} onPress={() => setShowFilters(true)} />
            </View>}
            <View className={`flex-row items-center ${flip ? 'gap-[12px]' : 'gap-[16px] flex-wrap'}`}>
              {flip ? null : <FilterChips<Kind>
                value={kind}
                onChange={setKind}
                options={[{ key: 'all', label: 'All' }, { key: 'optical', label: 'Optical' }, { key: 'sun', label: 'Sun' }]}
              />}
              {flip ? <View className="flex-1">{viewChips}</View> : viewChips}
              {flip ? <Button size="sm" label={narrowed ? `Filters · ${narrowed}` : 'Filters'} icon={SlidersHorizontal} variant={narrowed ? 'primary' : 'ghost'} onPress={() => setShowFilters(true)} /> : null}
            </View>

            {promotionApplies(promo, undefined) && promo?.messages?.banner?.en ? (
              <View className="px-[16px] py-[10px] rounded-md border border-border bg-bg-subtle">
                <Text className="text-body-sm text-text-primary">{promo.messages.banner.en}</Text>
              </View>
            ) : null}
            </View>
          </GlassPane>
        </View>
      </View>

      <FilterSheet
        visible={showFilters}
        onClose={() => setShowFilters(false)}
        filterData={filterData}
        selectedFacets={facets}
        selectedStock={stock}
        onFacetToggle={toggleFacet}
        onStockToggle={(v) => setStock((s) => (s.includes(v) ? s.filter((x) => x !== v) : [...s, v]))}
        onClear={() => { setStock([]); setFacets({}); }}
        activeCount={activeFilters}
      />
    </View>
  );
}
