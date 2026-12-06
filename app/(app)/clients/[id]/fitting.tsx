import { View, Text, ScrollView, Pressable } from 'react-native';
import { useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Camera, Check, Smartphone } from 'lucide-react-native';
import { CameraCapturedPicture } from 'expo-camera';
import { useFittingStore } from '@/src/features/fitting/useFittingStore';
import { useSessionStore } from '@/src/features/session/useSessionStore';
import { usePrivacyStore } from '@/src/features/privacy/PrivacyModeProvider';
import { ConsentModal } from '@/src/features/fitting/ConsentModal';
import { ShelfThumbnail } from '@/src/features/fitting/ShelfThumbnail';
import { CompareView } from '@/src/features/fitting/CompareView';
import { FrameDetailPopover } from '@/src/features/fitting/FrameDetailPopover';
import { HandedToClientView } from '@/src/features/fitting/HandedToClientView';
import { CaptureView } from '@/src/camera/CaptureView';
import { Button, elevation, kitColors } from '@/src/ui/kit';
import { toast } from '@/src/ui/useToastStore';
import type { Pose, SessionPhoto } from '@/src/features/fitting/fitting.types';
import { useLangStore } from '@/src/i18n';

const POSES: Pose[] = ['front', 'angle', 'moment'];

export default function FittingScreen() {
  const { id, productId: askedId, productName: askedName } = useLocalSearchParams<{ id: string; productId?: string; productName?: string }>();
  const fr = useLangStore((s) => s.uiLang) === 'fr';
  /** The frame they have on: every photo is filed under it. Comes from where the camera was opened, or picked here. */
  const [wearing, setWearing] = useState<{ id: string; name: string } | null>(askedId ? { id: askedId, name: askedName ?? '' } : null);
  const [pose, setPose] = useState<Pose>('front');
  const router = useRouter();
  const [showCompareView, setShowCompareView] = useState(false);
  const [selectedPhotoForDetail, setSelectedPhotoForDetail] = useState<SessionPhoto | null>(null);
  
  // Stores
  const { activeClientId, activeClientName, sessionId, framesTried, startFitting: startSessionFitting, endFitting: endSessionFitting } = useSessionStore();
  const { handedToClient, handToClient } = usePrivacyStore();
  const {
    isActive,
    consentStatus,
    photos,
    selectedPhotoIds,
    maxPhotos,
    startFitting: startFittingStore,
    endFitting: endFittingStore,
    setConsent,
    resetConsent,
    addPhoto,
    updatePhoto,
    removePhoto,
    setVerdict,
    toggleSelectForCompare,
    clearSelection,
  } = useFittingStore();

  // Verify session is active for this client
  useEffect(() => {
    if (!activeClientId || activeClientId !== id) {
      toast.error('No visit in progress', 'Start a visit with this client first.');
      router.back();
      return;
    }

    // Start fitting mode in both stores
    startFittingStore(sessionId);
    startSessionFitting();

    // Cleanup on unmount — return to session mode
    return () => {
      endFittingStore();
      endSessionFitting();
    };
  }, [activeClientId, id, sessionId, startFittingStore, startSessionFitting, endFittingStore, endSessionFitting, router]);

  const handleCapture = (photo: CameraCapturedPicture) => {
    // Check consent on first capture
    if (photos.length === 0 && consentStatus === 'pending') {
      return; // ConsentModal will handle this
    }

    // Don't capture if consent declined
    if (consentStatus === 'declined') {
      toast.info('No photos this visit', 'They declined photos.');
      return;
    }

    // Check photo limit
    if (photos.length >= maxPhotos) {
      toast.warning('Photo limit reached', `Up to ${maxPhotos} photos per visit. Delete one to take another.`);
      return;
    }

    // Create photo record from captured image
    const sessionPhoto: SessionPhoto = {
      id: `photo_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      localUri: photo.uri,
      thumbnailUri: photo.uri, // TODO: Generate proper thumbnail
      r2Key: null,
      productId: wearing?.id ?? null,
      productName: wearing?.name || null,
      pose,
      verdict: null,
      notes: '',
      clientVisible: true,
      capturedAt: Date.now(),
      uploadStatus: 'pending',
      isShortlisted: false,
    };

    addPhoto(sessionPhoto);
    // Front, then 45°, then free shots: the two angles are what the styled portrait is made from.
    if (pose === 'front') setPose('angle');
    else if (pose === 'angle') setPose('moment');
  };

  const worn = (p: SessionPhoto) => (wearing ? p.productId === wearing.id : !p.productId);
  const has = (k: Pose) => photos.some((p) => p.pose === k && worn(p));
  const poseLabel: Record<Pose, string> = fr ? { front: 'De face', angle: 'À 45°', moment: 'Sur le vif' } : { front: 'Front', angle: '45°', moment: 'The moment' };
  const poseHint: Record<Pose, string> = fr
    ? { front: 'Regard vers l’appareil, visage au centre, lumière égale.', angle: 'Tourner un peu la tête d’un côté, le regard suit.', moment: 'Une photo libre : un sourire, le miroir, la boutique.' }
    : { front: 'Looking at the camera, face centred, even light.', angle: 'Turn the head a little to one side, eyes follow.', moment: 'A free shot: a smile, the mirror, the shop.' };
  const trayFrames = framesTried.filter((f, i, all) => all.findIndex((x) => x.productId === f.productId) === i);

  const handleConsentResponse = (granted: boolean) => {
    setConsent(granted);
    // Camera is now live, user can capture when ready
    if (!granted) {
      toast.info('No photos this visit', 'Keep logging frames and reactions in the visit tray.');
    }
  };

  // Leaving fitting returns to the visit; photos stay with the visit.
  const handleExit = () => {
    clearSelection();
    router.back();
  };

  const handlePhotoPress = (photo: SessionPhoto) => {
    setSelectedPhotoForDetail(photo);
  };

  const selectedPhotos = photos.filter(p => selectedPhotoIds.includes(p.id));
  const showConsentModal = photos.length === 0 && consentStatus === 'pending';

  // Show HANDED mode when device is handed to client
  if (handedToClient) {
    return <HandedToClientView />;
  }

  if (showCompareView && selectedPhotos.length >= 2) {
    return (
      <CompareView
        photos={selectedPhotos}
        onClose={() => {
          setShowCompareView(false);
          clearSelection();
        }}
        onVerdictChange={(photoId, verdict) => updatePhoto(photoId, { verdict })}
      />
    );
  }

  return (
    <View className="flex-1 bg-bg-page">
      <View className="flex-row items-center gap-[12px] px-[32px] py-[14px] border-b border-border">
        <View className="flex-1">
          <Text className="text-heading-lg text-text-primary">Fitting{activeClientName ? ` · ${activeClientName}` : ''}</Text>
          <Text className="text-body-sm text-text-tertiary">
            {consentStatus === 'declined' ? 'No photos this visit' : `${photos.length} of ${maxPhotos} photos`}
          </Text>
        </View>
        {photos.length > 0 ? <Button label="Hand to client" icon={Smartphone} variant="ghost" onPress={handToClient} /> : null}
        <Button label="Back to visit" variant="primary" onPress={handleExit} />
      </View>

      {consentStatus !== 'declined' ? (
        <View className="px-[32px] py-[12px] gap-[10px] border-b border-border">
          <View className="flex-row items-center gap-[8px] flex-wrap">
            {POSES.map((k) => {
              const on = pose === k;
              return (
                <Pressable key={k} onPress={() => setPose(k)} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={poseLabel[k]}
                  className={`flex-row items-center gap-[6px] h-[44px] px-[16px] rounded-full ${on ? 'bg-accent' : 'bg-bg-elevated'}`}>
                  {k !== 'moment' && has(k) ? <Check size={16} color={on ? kitColors.inverse : kitColors.text} strokeWidth={2.5} /> : null}
                  <Text className={`text-body-md ${on ? 'text-accent-text' : 'text-text-primary'}`}>{poseLabel[k]}</Text>
                </Pressable>
              );
            })}
            <Text className="flex-1 text-body-sm text-text-secondary" numberOfLines={2}>{poseHint[pose]}</Text>
          </View>
          {trayFrames.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, alignItems: 'center' }}>
              <Text className="text-body-sm text-text-tertiary">{fr ? 'Porte' : 'Wearing'}</Text>
              {trayFrames.map((f) => {
                const on = wearing?.id === f.productId;
                return (
                  <Pressable key={f.id} onPress={() => { setWearing(on ? null : { id: f.productId, name: f.productName }); setPose('front'); }} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={f.productName}
                    className={`h-[40px] px-[14px] rounded-full justify-center ${on ? 'bg-accent' : 'bg-bg-elevated'}`}>
                    <Text className={`text-body-sm ${on ? 'text-accent-text' : 'text-text-primary'}`} numberOfLines={1}>{f.productName}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          ) : wearing?.name ? <Text className="text-body-sm text-text-tertiary">{fr ? 'Porte' : 'Wearing'} · {wearing.name}</Text> : null}
        </View>
      ) : null}

      <View className="flex-1 bg-chrome-bg">
        {consentStatus === 'declined' ? (
          <View className="flex-1 items-center justify-center bg-bg-page gap-[12px] px-[32px]">
            <Camera size={32} color={kitColors.iconMuted} />
            <Text className="text-heading-lg text-text-primary">No photos this visit</Text>
            <Text className="text-body-md text-text-tertiary text-center max-w-[480px]">They didn’t want photos. Keep adding frames and their reactions in the visit tray.</Text>
            <View className="flex-row gap-[10px]">
              {/* A no isn't final: they can change their mind, and the question is asked again. */}
              <Button label={fr ? 'Ils ont changé d’avis' : 'They changed their mind'} variant="secondary" onPress={resetConsent} />
              <Button label="Back to visit" onPress={handleExit} />
            </View>
          </View>
        ) : (
          <CaptureView
            onCapture={handleCapture}
            maxPhotos={maxPhotos}
            currentCount={photos.length}
            disabled={photos.length >= maxPhotos}
            showMirrorToggle={true}
            onClose={handleExit}
            onError={() => toast.error(fr ? 'Photo non prise' : 'Couldn’t take the photo', fr ? 'Réessayez. Sur un simulateur, il n’y a pas d’appareil photo.' : 'Try again. A simulator has no camera.')}
            bottomInset={photos.length > 0 ? 132 : 0}
          />
        )}

        {photos.length > 0 ? (
          <View className="absolute left-[24px] right-[24px] bottom-[24px] flex-row items-center gap-[12px] bg-bg-page border border-border rounded-lg px-[16px] py-[12px]" style={elevation.float}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, alignItems: 'flex-start' }} className="flex-1">
              {photos.map((photo) => (
                <ShelfThumbnail
                  key={photo.id}
                  photo={photo}
                  isSelected={selectedPhotoIds.includes(photo.id)}
                  onPress={() => handlePhotoPress(photo)}
                  onToggleSelect={() => toggleSelectForCompare(photo.id)}
                />
              ))}
            </ScrollView>
            <View className="items-end gap-[6px]">
              <Button
                label={selectedPhotoIds.length >= 2 ? `Compare ${selectedPhotoIds.length}` : 'Compare'}
                onPress={() => setShowCompareView(true)}
                disabled={selectedPhotoIds.length < 2}
              />
              {selectedPhotoIds.length < 2 ? <Text className="text-body-sm text-text-tertiary">Select 2–4</Text> : null}
            </View>
          </View>
        ) : null}
      </View>

      <ConsentModal
        isVisible={showConsentModal}
        clientName={activeClientName ?? 'Client'}
        onConsent={handleConsentResponse}
      />

      {selectedPhotoForDetail ? (
        <FrameDetailPopover
          photo={photos.find((p) => p.id === selectedPhotoForDetail.id) ?? selectedPhotoForDetail}
          visible
          onClose={() => setSelectedPhotoForDetail(null)}
          onUpdatePhoto={updatePhoto}
          onDelete={removePhoto}
        />
      ) : null}
    </View>
  );
}
