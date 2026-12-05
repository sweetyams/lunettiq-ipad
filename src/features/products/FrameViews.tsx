/**
 * Other ways to look at the catalogue (doc 11), beside the grid:
 *  - FrameRows: one row per shape / colour / material, each scrolling left to right.
 *  - FrameFlip: one frame at a time, large, flipped through left to right.
 * Both take the same filtered families as the grid.
 */
import { useMemo, useState } from 'react';
import { View, Text, FlatList, ScrollView, Pressable, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { ArrowUpRight } from 'lucide-react-native';
import { sizedImage } from '@/src/ui/imageUrl';
import { ProductCard, formatPrice } from '@/src/ui/ProductCard';
import { GlassPane, frame } from '@/src/ui/glass';
import { kitColors } from '@/src/ui/kit';
import { usePrivacyStore } from '@/src/features/privacy/PrivacyModeProvider';
import { useLangStore } from '@/src/i18n';
import type { FiltersResponse, FilterGroup } from '@/src/api/filters.types';
import { rowsByColour, rowsByGroup, rowsByMeta } from './frameRows';
import { parseFrameTitle, type FrameFamily } from './families';
import type { Product } from '@/src/api/products.types';

export function FrameRows({ families, group, meta, filterData, subtitle, onOpen, topInset = 0 }: {
  /** Space kept clear at the top for a bar floating over the list. */
  topInset?: number;
  families: FrameFamily[]; group?: FilterGroup;
  /** No filter group for it: rows from this product metafield instead (e.g. `frame_shape`). */
  meta?: string; filterData?: FiltersResponse; subtitle: (f: FrameFamily) => string; onOpen: (f: FrameFamily, member?: Product) => void;
}) {
  const lang = useLangStore((st) => st.uiLang);
  const rows = useMemo(() => (group && filterData ? rowsByGroup(families, group, filterData.products, lang) : meta ? rowsByMeta(families, meta) : rowsByColour(families)), [families, group, meta, filterData, lang]);
  // A colour row shows each frame in that colour, and says which under its name.
  const colourRows = !meta && (!group || /colou?r|couleur/i.test(group.code));
  const line = (f: FrameFamily, shown: Product) => {
    const t = typeof shown.title === 'string' ? shown.title : shown.title?.en ?? shown.title?.fr ?? '';
    const c = colourRows ? parseFrameTitle(t).colour : null;
    return c ? c.charAt(0).toUpperCase() + c.slice(1).toLowerCase() : subtitle(f);
  };
  return (
    <ScrollView className="flex-1" contentContainerStyle={{ paddingTop: topInset + 20, paddingBottom: 160, gap: 36 }} showsVerticalScrollIndicator={false} keyboardDismissMode="on-drag">
      {rows.map((row) => (
        <View key={row.key} className="gap-[14px]">
          <View className="flex-row items-baseline gap-[10px] px-[44px]">
            {row.swatch ? <View className="w-[12px] h-[12px] rounded-full" style={{ backgroundColor: row.swatch }} /> : null}
            <Text className="text-display-md text-text-primary" style={{ fontWeight: '300' }}>{row.label}</Text>
            <Text className="text-body-md text-text-dim" style={{ fontVariant: ['tabular-nums'] }}>{row.families.length}</Text>
          </View>
          <FlatList
            horizontal
            data={row.families}
            keyExtractor={(f) => f.key}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 44, gap: 20 }}
            initialNumToRender={5}
            renderItem={({ item }) => (
              <View style={{ width: 232 }}>
                <ProductCard product={row.show?.[item.key] ?? item.lead} name={item.name} subtitle={line(item, row.show?.[item.key] ?? item.lead)} priceFrom={item.priceMin} stockStatus={(row.show?.[item.key] ?? item.lead).viewHints?.stockBucket ?? item.stockBucket} onPress={() => onOpen(item, row.show?.[item.key])} />
              </View>
            )}
          />
        </View>
      ))}
    </ScrollView>
  );
}

/** A frame's photos for the one-at-a-time view: its own, then its other colours. */
export function flipPhotos(f: FrameFamily, max = 8): string[] {
  const urls: string[] = [];
  const add = (u?: string | null) => { if (u && !urls.includes(u)) urls.push(u); };
  for (const im of f.lead.images) add(im.url);
  for (const m of f.members) if (m !== f.lead) add(m.images[0]?.url);
  return urls.slice(0, max);
}

/** The hero: one frame's photos, swiped left to right. In the one-at-a-time view the swipe carries on to the next frame at the last photo. */
export function PhotoPager({ urls, width, height, onPress, label }: { urls: string[]; width: number; height: number; onPress?: () => void; label: string }) {
  const [at, setAt] = useState(0);
  return (
    <View style={{ width, height, backgroundColor: frame.photo }}>
      <ScrollView
        horizontal
        pagingEnabled
        bounces={false}
        nestedScrollEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={32}
        onScroll={(e) => { const i = Math.round(e.nativeEvent.contentOffset.x / width); if (i !== at) setAt(i); }}
      >
        {(urls.length ? urls : [null]).map((url, i) => (
          <Pressable key={url ?? 'none'} onPress={onPress} accessibilityRole={onPress ? 'button' : 'image'} accessibilityLabel={urls.length > 1 ? `${label}, photo ${i + 1} of ${urls.length}` : label} style={{ width, height }}>
            {/* The studio photo fills the hero edge to edge (it is shot on this same light grey). */}
            {url ? <Image source={{ uri: sizedImage(url, 1400) }} contentFit="cover" transition={150} style={{ width, height }} accessibilityIgnoresInvertColors /> : null}
          </Pressable>
        ))}
      </ScrollView>
      {urls.length > 1 ? (
        <View pointerEvents="none" className="absolute left-0 right-0 bottom-[16px] flex-row justify-center gap-[6px]">
          {urls.map((u, i) => (
            <View key={u} style={{ width: i === at ? 18 : 6, height: 6, borderRadius: 3, backgroundColor: i === at ? frame.dotOn : frame.dotOff }} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function FrameFlip({ families, subtitle, onOpen, topInset = 0 }: { topInset?: number; families: FrameFamily[]; subtitle: (f: FrameFamily) => string; onOpen: (f: FrameFamily) => void }) {
  const { width } = useWindowDimensions();
  const staff = usePrivacyStore((s) => s.mode) === 'staff';
  const [room, setRoom] = useState(0);
  const cardW = Math.min(width - 96, 880);
  const gap = 20;
  // The photo takes what the screen has left after the frame's name and the tab bar.
  const INFO = 132;
  const photoH = Math.round(Math.max(260, Math.min(cardW * 0.82, room - topInset - 20 - INFO - 128)));
  return (
    <View className="flex-1" style={{ paddingTop: topInset + 20 }} onLayout={(e) => setRoom(e.nativeEvent.layout.height)}>
      {room > 0 ? <FlatList
        horizontal
        data={families}
        keyExtractor={(f) => f.key}
        showsHorizontalScrollIndicator={false}
        snapToInterval={cardW + gap}
        decelerationRate="fast"
        contentContainerStyle={{ paddingHorizontal: (width - cardW) / 2, gap }}
        getItemLayout={(_, i) => ({ length: cardW + gap, offset: (cardW + gap) * i, index: i })}
        initialNumToRender={3}
        windowSize={5}
        renderItem={({ item, index: i }) => {
          const price = staff ? formatPrice(item.priceMin) : null;
          const label = [item.name, subtitle(item), price].filter(Boolean).join(', ');
          return (
            <View style={{ width: cardW }}>
              <GlassPane radius={40} frost>
                <View style={{ borderRadius: 40, overflow: 'hidden' }}>
                  <PhotoPager urls={flipPhotos(item)} width={cardW} height={photoH} onPress={() => onOpen(item)} label={label} />
                  <View pointerEvents="none" className="absolute top-[18px] left-[22px]">
                    <Text className="text-body-sm" style={{ color: frame.onPhoto, fontVariant: ['tabular-nums'] }}>{String(i + 1).padStart(2, '0')} / {String(families.length).padStart(2, '0')}</Text>
                  </View>
                  <Pressable onPress={() => onOpen(item)} accessibilityRole="button" accessibilityLabel={label} className="flex-row items-center justify-between gap-[16px] px-[28px]" style={{ height: INFO }}>
                    <View className="flex-1 gap-[4px]">
                      <Text className="text-display-xl text-text-primary" style={{ fontWeight: '300' }} numberOfLines={1} adjustsFontSizeToFit>{item.name}</Text>
                      <Text className="text-body-lg text-text-secondary" numberOfLines={1}>{[subtitle(item), price].filter(Boolean).join(' · ')}</Text>
                    </View>
                    <View className="w-[52px] h-[52px] rounded-full items-center justify-center border border-border-strong">
                      <ArrowUpRight size={22} color={kitColors.text} strokeWidth={1.5} />
                    </View>
                  </Pressable>
                </View>
              </GlassPane>
            </View>
          );
        }}
      /> : null}
    </View>
  );
}
