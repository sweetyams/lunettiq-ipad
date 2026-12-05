import { View, Text, ScrollView, Pressable, useWindowDimensions } from 'react-native';
import { useState } from 'react';
import { Image } from 'expo-image';
import { sizedImage } from '@/src/ui/imageUrl';
import { X } from 'lucide-react-native';
import { Modal } from '@/src/ui/Modal';
import { Wordmark } from '@/src/ui/Wordmark';
import { Button, ChoiceChips, VerdictPicker, kitColors } from '@/src/ui/kit';
import { frame as frameTokens } from '@/src/ui/glass';
import { useLangStore, useT, type Lang } from '@/src/i18n';
import { useFittingStore } from './useFittingStore';
import { useSessionStore } from '../session/useSessionStore';
import { useHandedMode } from './useHandedMode';
import { HandedTimeout } from './HandedTimeout';
import type { SessionPhoto } from './fitting.types';

/**
 * Handed to client — the client holds the iPad and reacts to the frames they
 * tried (and any fitting photos). Client-facing: Lunettiq brand, large type,
 * no staff data. Staff take it back with a double-tap on the top bar (PIN).
 */
export function HandedToClientView() {
  const { activeClientName, framesTried, updateFrameVerdict } = useSessionStore();
  const { photos } = useFittingStore();
  const { timedOut, exitGesture, reclaim, handleClientVerdict } = useHandedMode();
  const [enlarged, setEnlarged] = useState<SessionPhoto | null>(null);
  /** The client says they are done: thank them and ask for the iPad back. */
  const [done, setDone] = useState(false);
  const { width } = useWindowDimensions();
  const tr = useT('client');
  const clientLang = useLangStore((st) => st.clientLang);
  const setClientLang = useLangStore((st) => st.setClientLang);
  const verdictLabels = { loved: tr('handed.love'), unsure: tr('handed.maybe'), rejected: tr('handed.no') };

  if (timedOut || done) return <HandedTimeout onReclaim={reclaim} />;

  const firstName = activeClientName?.split(' ')[0];
  const clientPhotos = photos.filter((p) => p.clientVisible);
  const cols = width > 1100 ? 3 : 2;
  const gap = width < 900 ? 16 : 24;
  const cardWidth = Math.floor((Math.min(width, 1280) - 64 - (cols - 1) * gap) / cols);
  const narrow = cardWidth < 360;
  const loved = framesTried.filter((f) => f.verdict === 'loved' || f.verdict === 'liked').length;

  return (
    <View className="flex-1 bg-bg-page">
      <Pressable
        onPress={exitGesture}
        className="min-h-[44px] items-center justify-center border-b border-border"
        accessibilityRole="button"
        accessibilityLabel={tr('handed.staffBarA11y')}
      >
        <Text className="text-body-sm text-text-dim">{tr('handed.staffBar')}</Text>
      </Pressable>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 32, paddingTop: 32, paddingBottom: 64, alignItems: 'center' }}>
        <Wordmark size="md" />
        <View className="mt-[20px]">
          <ChoiceChips options={[{ key: 'en', label: 'English' }, { key: 'fr', label: 'Français' }]} value={clientLang} onChange={(l: Lang | null) => l && setClientLang(l)} />
        </View>
        <Text className="text-display-lg text-text-primary text-center mt-[24px]">
          {firstName ? tr('handed.titleNamed', { name: firstName }) : tr('handed.title')}
        </Text>
        <Text className="text-body-lg text-text-tertiary text-center mt-[8px]">
          {loved ? `${tr('handed.lovedSoFar', { count: loved })} ` : ''}{tr('handed.reassure')}
        </Text>

        {framesTried.length === 0 && clientPhotos.length === 0 ? (
          <Text className="text-body-lg text-text-tertiary text-center mt-[48px]">{tr('handed.nothing')}</Text>
        ) : null}

        <View className="flex-row flex-wrap mt-[32px] justify-center" style={{ maxWidth: 1280, gap }}>
          {framesTried.map((f) => (
            <View key={f.id} style={{ width: cardWidth }} className="border border-border rounded-lg overflow-hidden bg-bg-page">
              <View className="w-full" style={{ aspectRatio: 4 / 3, backgroundColor: frameTokens.photo }}>
                {f.imageUrl ? <Image source={{ uri: sizedImage(f.imageUrl, 750) }} contentFit="cover" style={{ width: '100%', height: '100%' }} accessibilityLabel={f.productName} /> : null}
              </View>
              <View className="gap-[14px] border-t border-border" style={{ padding: narrow ? 14 : 20 }}>
                <Text className="text-heading-lg text-text-primary" numberOfLines={1}>{f.productName}</Text>
                <VerdictPicker size={narrow ? 'md' : 'lg'} labels={verdictLabels} value={f.verdict} onChange={(v) => updateFrameVerdict(f.id, v)} label={f.productName} />
              </View>
            </View>
          ))}
          {clientPhotos.map((p) => (
            <View key={p.id} style={{ width: cardWidth }} className="border border-border rounded-lg overflow-hidden bg-bg-page">
              <Pressable onPress={() => setEnlarged(p)} accessibilityRole="imagebutton" accessibilityLabel={`Enlarge photo${p.productName ? ` of ${p.productName}` : ''}`}>
                <Image source={{ uri: p.thumbnailUri || p.localUri }} contentFit="cover" style={{ width: '100%', aspectRatio: 4 / 3 }} />
              </Pressable>
              <View className="gap-[14px] border-t border-border" style={{ padding: narrow ? 14 : 20 }}>
                <Text className="text-heading-lg text-text-primary" numberOfLines={1}>{p.productName ?? tr('handed.yourPhoto')}</Text>
                <VerdictPicker size={narrow ? 'md' : 'lg'} labels={verdictLabels} value={p.verdict} onChange={(v) => v && handleClientVerdict(p.id, v)} label={p.productName ?? 'photo'} />
              </View>
            </View>
          ))}
        </View>
        <View className="mt-[40px]">
          <Button label={tr('handed.done')} variant="primary" size="lg" onPress={() => setDone(true)} />
        </View>
      </ScrollView>

      <Modal visible={!!enlarged} transparent animationType="fade" onRequestClose={() => setEnlarged(null)}>
        <View className="flex-1 bg-bg-page items-center justify-center">
          {enlarged ? <Image source={{ uri: enlarged.localUri }} contentFit="contain" style={{ width: '100%', height: '100%' }} /> : null}
          <Pressable onPress={() => setEnlarged(null)} className="absolute top-[32px] right-[32px] w-[56px] h-[56px] rounded-full border border-border bg-bg-page items-center justify-center" accessibilityRole="button" accessibilityLabel={tr('handed.closePhoto')}>
            <X size={24} color={kitColors.text} />
          </Pressable>
        </View>
      </Modal>
    </View>
  );
}
