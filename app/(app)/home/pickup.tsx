import { useMemo, useState } from 'react';
import { View, Text, TextInput, ScrollView, Pressable, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { ArrowLeft, Search, X, Glasses } from 'lucide-react-native';
import { useOrders } from '@/src/api/useRxPipeline';
import { useProducts } from '@/src/api/useProducts';
import { formatMoney, type OrderItem } from '@/src/api/ordersMapping';
import { frameForOrder, searchPickups } from '@/src/features/orders/pickup';
import { OrderDetailSheet } from '@/src/features/orders/OrderDetailSheet';
import { usePrivacyStore } from '@/src/features/privacy/PrivacyModeProvider';
import { sizedImage } from '@/src/ui/imageUrl';
import { kitColors } from '@/src/ui/kit';
import { GlassPane, PressCard, Rise } from '@/src/ui/glass';
import { useKeyboard } from '@/src/ui/layout';
import { useT } from '@/src/i18n';

/**
 * A pickup (floor side, doc 11): what is ready to hand over, shown as the frames
 * themselves. Search by the person's name or the frame; a card opens the order to
 * check it and hand it over.
 */
export default function PickupScreen() {
  const tr = useT();
  const router = useRouter();
  const keyboard = useKeyboard();
  const { width, height } = useWindowDimensions();
  const staff = usePrivacyStore((s) => s.mode) === 'staff';
  const { data: orders, isLoading } = useOrders();
  const { data: catalogue } = useProducts({ limit: 300, offset: 0 });
  const [text, setText] = useState('');
  const [open, setOpen] = useState<OrderItem | null>(null);

  const ready = useMemo(() => (orders ?? []).filter((o) => o.stage === 'ready_for_pickup'), [orders]);
  const shown = useMemo(() => searchPickups(ready, text), [ready, text]);
  const products = catalogue?.data ?? [];
  const cols = width >= 900 ? 3 : 2;
  const gap = 20;
  const pad = 44;
  const cardW = Math.floor((Math.min(width, 1200) - pad * 2 - gap * (cols - 1)) / cols);

  return (
    <View className="flex-1 bg-bg-page">
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false}
        contentContainerStyle={{ alignItems: 'center', paddingHorizontal: pad, paddingTop: keyboard.visible ? 40 : Math.round(height * 0.07), paddingBottom: keyboard.visible ? keyboard.height + 24 : 180, gap: 28 }}>
        <Rise order={0} className="items-center gap-[12px]">
          <Pressable onPress={() => router.back()} accessibilityRole="button" accessibilityLabel={tr('pickup.back')} hitSlop={12} className="flex-row items-center gap-[8px] min-h-[44px]">
            <ArrowLeft size={18} color={kitColors.icon} strokeWidth={1.6} />
            <Text className="text-body-md text-text-secondary">{tr('pickup.back')}</Text>
          </Pressable>
          <Text className="text-display-xl text-text-primary text-center" style={{ fontWeight: '300' }}>
            {tr('pickup.askLead')} <Text style={{ fontWeight: '500' }}>{tr('pickup.askFact')}</Text>
          </Text>
          <Text className="text-body-lg text-text-secondary text-center">
            {ready.length ? tr(ready.length === 1 ? 'pickup.readyOne' : 'pickup.readyMany', { count: ready.length }) : isLoading ? tr('find.searching') : tr('floor.mPickupNone')}
          </Text>
        </Rise>

        <Rise order={1} style={{ width: '100%', maxWidth: 680 }}>
          <GlassPane radius={36} frost className="flex-row items-center gap-[14px] pl-[28px] pr-[14px] h-[72px]">
            <Search size={22} color={kitColors.icon} strokeWidth={1.6} />
            <TextInput value={text} onChangeText={setText} placeholder={tr('pickup.placeholder')} placeholderTextColor={kitColors.textTertiary}
              className="text-text-primary" style={{ flex: 1, fontSize: 18, paddingVertical: 0, height: '100%' }} autoCapitalize="words" autoCorrect={false} returnKeyType="search" accessibilityLabel={tr('pickup.placeholder')} />
            {text ? (
              <Pressable onPress={() => setText('')} accessibilityRole="button" accessibilityLabel={tr('find.clear')} hitSlop={8} className="w-[44px] h-[44px] rounded-full items-center justify-center bg-bg-elevated">
                <X size={18} color={kitColors.icon} strokeWidth={1.75} />
              </Pressable>
            ) : null}
          </GlassPane>
        </Rise>

        {text && !shown.length ? <Text className="text-body-lg text-text-secondary text-center">{tr('pickup.none', { q: text.trim() })}</Text> : null}

        <View className="flex-row flex-wrap justify-center" style={{ gap, width: '100%', maxWidth: 1200 - pad * 2 }}>
          {shown.map((o, i) => {
            const frame = frameForOrder(products, o.frameSku, o.frameColour);
            const image = frame?.images?.[0];
            const [frameName, ...lens] = o.description.split(' · ');
            return (
              <Rise key={o.id} order={Math.min(i + 2, 8)} style={{ width: cardW }}>
                <PressCard onPress={() => setOpen(o)} accessibilityLabel={`${o.clientName}, ${o.description}`}>
                  <GlassPane radius={32} frost className="p-[16px] gap-[16px]">
                    <View className="rounded-[20px] overflow-hidden bg-bg-surface items-center justify-center" style={{ width: cardW - 32, height: Math.round((cardW - 32) * 0.72) }}>
                      {image ? <Image source={{ uri: sizedImage(image.url, 800) }} contentFit="cover" transition={150} style={{ width: '100%', height: '100%' }} accessibilityIgnoresInvertColors />
                        : <Glasses size={40} color={kitColors.iconMuted} strokeWidth={1.2} />}
                    </View>
                    <View className="px-[8px] pb-[8px] gap-[4px]">
                      <Text className="text-display-md text-text-primary" style={{ fontWeight: '300' }} numberOfLines={1}>{o.clientName}</Text>
                      <Text className="text-body-lg text-text-primary" numberOfLines={1}>{frameName}</Text>
                      <Text className="text-body-sm text-text-secondary" numberOfLines={1}>
                        {[lens.join(' · ') || null, tr(o.daysInStage === 0 ? 'pickup.readyToday' : o.daysInStage === 1 ? 'pickup.readyDay' : 'pickup.readyDays', { count: o.daysInStage }), staff && o.balanceCents > 0 ? tr('pickup.balance', { amount: formatMoney(o.balanceCents) }) : null].filter(Boolean).join(' · ')}
                      </Text>
                    </View>
                  </GlassPane>
                </PressCard>
              </Rise>
            );
          })}
        </View>
      </ScrollView>
      {open ? <OrderDetailSheet order={open} onClose={() => setOpen(null)} /> : null}
    </View>
  );
}
