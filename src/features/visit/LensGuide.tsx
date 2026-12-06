/**
 * Lens guide (owner notes, Dec 6): something to turn towards the client while choosing lenses. Four tabs, each a
 * picture first and a line to say out loud: how thick the lens edge gets in each material for their prescription,
 * what tints look like (sun vs light indoor tint, polarized vs not), how a progressive lens is laid out, and what
 * blue light and anti-reflective do. Opened from the Quote step and from the lens picker.
 */
import { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { Sheet, kitColors } from '@/src/ui/kit';
import { useLangStore } from '@/src/i18n';
import { edgeThickness, LENS_INDICES } from './lensMath';

type Tab = 'thickness' | 'tints' | 'progressive' | 'coatings';

// Lens tint swatches. They stand for lens colours, not interface colours, so they live here and not in the theme.
const TINT = {
  clear: '#E9EEF2',
  grey: '#3C4148',
  brown: '#5A4334',
  green: '#3D4A3C',
  road: '#6B7380',
  sky: '#AFC6DC',
  glare: '#FFFFFF',
  lens: '#CFE3F2',
};

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }} hitSlop={6}
      className={`px-[14px] min-h-[36px] rounded-full items-center justify-center ${on ? 'bg-accent' : 'border border-border'}`}>
      <Text className={`text-body-sm font-medium ${on ? 'text-accent-text' : 'text-text-primary'}`}>{label}</Text>
    </Pressable>
  );
}

/** A lens seen from above: thin in the middle, thicker towards the edge for a minus prescription. */
function LensProfile({ power, index, scale }: { power: number; index: number; scale: number }) {
  const bars = 21;
  return (
    <View className="flex-row items-center justify-center" style={{ height: Math.max(edgeThickness(power, 1.5, 0), edgeThickness(power, 1.5, 1)) * scale + 4 }}>
      {Array.from({ length: bars }, (_, i) => {
        const x = (i - (bars - 1) / 2) / ((bars - 1) / 2);
        const mm = edgeThickness(power, index, Math.abs(x));
        return <View key={i} style={{ width: 12, height: Math.max(2, mm * scale), backgroundColor: TINT.lens, marginHorizontal: 0.5, borderRadius: 1 }} />;
      })}
    </View>
  );
}

function Thickness({ fr, sph }: { fr: boolean; sph?: number | null }) {
  const options = [-2, -4, -6, -8, 3];
  const start = sph != null && Number.isFinite(sph) ? Math.max(-10, Math.min(6, Math.round(sph))) : -4;
  const [power, setPower] = useState(start === 0 ? -2 : start);
  const powers = options.includes(power) ? options : [...options, power].sort((a, b) => a - b);
  const scale = 12;
  return (
    <View className="gap-[16px]">
      <Text className="text-body-md text-text-secondary">
        {fr ? 'Le même verre dans chaque matière, vu du dessus. Plus l’indice est haut, plus le bord est fin et léger.'
          : 'The same lens in each material, seen from above. The higher the index, the thinner and lighter the edge.'}
      </Text>
      <View className="flex-row flex-wrap gap-[8px]">
        {powers.map((p) => <Chip key={p} label={`${p > 0 ? '+' : ''}${p.toFixed(2)}`} on={p === power} onPress={() => setPower(p)} />)}
      </View>
      {sph != null ? <Text className="text-body-sm text-text-tertiary">{fr ? `Leur ordonnance : ${sph > 0 ? '+' : ''}${sph.toFixed(2)}` : `Their prescription: ${sph > 0 ? '+' : ''}${sph.toFixed(2)}`}</Text> : null}
      <View className="gap-[14px]">
        {LENS_INDICES.map((l) => {
          const edge = edgeThickness(power, l.index, 1);
          const centre = edgeThickness(power, l.index, 0);
          return (
            <View key={l.index} className="flex-row items-center gap-[16px]">
              <View className="w-[120px]">
                <Text className="text-body-md text-text-primary">{l.label[fr ? 'fr' : 'en']}</Text>
                <Text className="text-body-sm text-text-tertiary" style={{ fontVariant: ['tabular-nums'] }}>{l.index.toFixed(2)}</Text>
              </View>
              <View className="flex-1"><LensProfile power={power} index={l.index} scale={scale} /></View>
              <Text className="w-[96px] text-body-sm text-text-secondary text-right" style={{ fontVariant: ['tabular-nums'] }}>
                {power < 0 ? (fr ? `bord ${edge.toFixed(1)} mm` : `edge ${edge.toFixed(1)} mm`) : (fr ? `centre ${centre.toFixed(1)} mm` : `centre ${centre.toFixed(1)} mm`)}
              </Text>
            </View>
          );
        })}
      </View>
      <Text className="text-body-sm text-text-tertiary">
        {fr ? 'Approximation pour un verre de 50 mm. Au-delà de ±4, proposez au moins 1.61; au-delà de ±6, 1.67 ou 1.74.'
          : 'Approximate, for a 50 mm lens. Past ±4, suggest 1.61 at least; past ±6, 1.67 or 1.74.'}
      </Text>
    </View>
  );
}

/** A road at midday through a lens: regular sun lenses darken the glare, polarized ones take it away. */
function GlareScene({ polarized, label }: { polarized: boolean; label: string }) {
  return (
    <View className="flex-1 gap-[8px]">
      <View className="rounded-lg overflow-hidden" style={{ height: 130 }}>
        <View style={{ flex: 1, backgroundColor: TINT.sky }} />
        <View style={{ flex: 1, backgroundColor: TINT.road }}>
          <View style={{ position: 'absolute', left: '15%', right: '15%', top: 14, height: 18, borderRadius: 9, backgroundColor: TINT.glare, opacity: polarized ? 0.05 : 0.85 }} />
          <View style={{ position: 'absolute', left: '30%', right: '30%', top: 38, height: 8, borderRadius: 4, backgroundColor: TINT.glare, opacity: polarized ? 0.03 : 0.6 }} />
        </View>
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: TINT.grey, opacity: 0.55 }} />
      </View>
      <Text className="text-body-sm text-text-secondary text-center">{label}</Text>
    </View>
  );
}

function Swatch({ color, opacity, label, sub }: { color: string; opacity: number; label: string; sub: string }) {
  return (
    <View className="flex-1 gap-[6px] items-center">
      <View className="w-full rounded-full overflow-hidden" style={{ height: 64, backgroundColor: TINT.clear }}>
        <View style={{ flex: 1, backgroundColor: color, opacity }} />
      </View>
      <Text className="text-body-sm text-text-primary">{label}</Text>
      <Text className="text-body-sm text-text-tertiary text-center">{sub}</Text>
    </View>
  );
}

function Tints({ fr }: { fr: boolean }) {
  return (
    <View className="gap-[20px]">
      <View className="gap-[10px]">
        <Text className="text-body-md text-text-primary">{fr ? 'Polarisé ou non' : 'Polarized or not'}</Text>
        <View className="flex-row gap-[16px]">
          <GlareScene polarized={false} label={fr ? 'Teinte solaire : plus sombre, les reflets restent' : 'Sun tint: darker, the glare stays'} />
          <GlareScene polarized label={fr ? 'Polarisé : les reflets de la route et de l’eau disparaissent' : 'Polarized: glare off the road and water is gone'} />
        </View>
        <Text className="text-body-sm text-text-tertiary">
          {fr ? 'Idéal pour conduire, l’eau et la neige. Les écrans de voiture ou de téléphone peuvent paraître plus sombres sous certains angles.'
            : 'Best for driving, water and snow. Some car and phone screens can look darker at an angle.'}
        </Text>
      </View>
      <View className="gap-[10px]">
        <Text className="text-body-md text-text-primary">{fr ? 'Intensité' : 'How dark'}</Text>
        <View className="flex-row gap-[12px]">
          <Swatch color={TINT.clear} opacity={1} label={fr ? 'Clair' : 'Clear'} sub={fr ? 'Tous les jours' : 'Everyday'} />
          <Swatch color={TINT.grey} opacity={0.18} label={fr ? 'Teinte légère' : 'Light tint'} sub={fr ? 'Intérieur, mode, écrans' : 'Indoors, style, screens'} />
          <Swatch color={TINT.grey} opacity={0.5} label={fr ? 'Moyenne' : 'Medium'} sub={fr ? 'Ville, temps couvert' : 'City, overcast'} />
          <Swatch color={TINT.grey} opacity={0.85} label={fr ? 'Solaire' : 'Sun'} sub={fr ? 'Plein soleil' : 'Full sun'} />
        </View>
      </View>
      <View className="gap-[10px]">
        <Text className="text-body-md text-text-primary">{fr ? 'Couleur' : 'Colour'}</Text>
        <View className="flex-row gap-[12px]">
          <Swatch color={TINT.grey} opacity={0.8} label={fr ? 'Gris' : 'Grey'} sub={fr ? 'Couleurs fidèles' : 'True colours'} />
          <Swatch color={TINT.brown} opacity={0.8} label={fr ? 'Brun' : 'Brown'} sub={fr ? 'Plus de contraste' : 'More contrast'} />
          <Swatch color={TINT.green} opacity={0.8} label={fr ? 'Vert' : 'Green'} sub={fr ? 'Entre les deux' : 'In between'} />
        </View>
      </View>
    </View>
  );
}

function Progressive({ fr }: { fr: boolean }) {
  // A lens shape with its three zones: distance on top, a narrow corridor, reading at the bottom; blur on the sides.
  const zone = (flex: number, label: string, sub: string) => (
    <View style={{ flex, justifyContent: 'center' }} className="items-center rounded-md border border-border">
      <Text className="text-body-md text-text-primary">{label}</Text>
      <Text className="text-body-sm text-text-tertiary">{sub}</Text>
    </View>
  );
  return (
    <View className="gap-[16px]">
      <Text className="text-body-md text-text-secondary">
        {fr ? 'Un seul verre pour voir de loin, à l’écran et de près. On regarde par le haut pour le loin, on baisse les yeux pour lire.'
          : 'One lens for far, screen and near. Look through the top for distance, drop the eyes to read.'}
      </Text>
      <View className="flex-row gap-[24px] items-center">
        {/* Grey is the soft, blurry side area; the light shapes are the clear zones. */}
        <View className="rounded-[60px] overflow-hidden p-[10px] gap-[6px]" style={{ width: 260, height: 220, backgroundColor: TINT.road }}>
          <View style={{ flex: 1.3, backgroundColor: TINT.lens }} className="items-center justify-center rounded-t-[50px] rounded-b-[16px]"><Text className="text-body-md" style={{ color: kitColors.inverse }}>{fr ? 'Loin' : 'Distance'}</Text></View>
          <View style={{ flex: 0.8, marginHorizontal: 78, backgroundColor: TINT.lens }} className="items-center justify-center rounded-md"><Text className="text-body-sm" style={{ color: kitColors.inverse }}>{fr ? 'Écran' : 'Screen'}</Text></View>
          <View style={{ flex: 0.9, marginHorizontal: 50, backgroundColor: TINT.lens }} className="items-center justify-center rounded-t-[16px] rounded-b-[40px]"><Text className="text-body-sm" style={{ color: kitColors.inverse }}>{fr ? 'Près' : 'Near'}</Text></View>
        </View>
        <View className="flex-1 gap-[10px]">
          {zone(1, fr ? 'Côtés flous' : 'Soft sides', fr ? 'Tournez la tête plutôt que les yeux.' : 'Turn the head, not just the eyes.')}
          {zone(1, fr ? 'Adaptation' : 'Getting used to them', fr ? 'Quelques jours à deux semaines.' : 'A few days to two weeks.')}
          {zone(1, fr ? 'Premium' : 'Premium', fr ? 'Couloir plus large, moins de flou sur les côtés.' : 'Wider corridor, less blur at the sides.')}
        </View>
      </View>
      <Text className="text-body-sm text-text-tertiary">
        {fr ? 'La hauteur (CO) se mesure dans la monture choisie : sans elle, le verre progressif ne peut pas être centré.'
          : 'The height (OC) is measured in the chosen frame: without it the progressive cannot be centred.'}
      </Text>
    </View>
  );
}

function Coatings({ fr }: { fr: boolean }) {
  const row = (title: string, body: string, who: string) => (
    <View className="gap-[4px] py-[12px] border-b border-border">
      <Text className="text-body-lg text-text-primary">{title}</Text>
      <Text className="text-body-md text-text-secondary">{body}</Text>
      <Text className="text-body-sm" style={{ color: kitColors.info }}>{who}</Text>
    </View>
  );
  return (
    <View>
      {row(fr ? 'Lumière bleue' : 'Blue light',
        fr ? 'Filtre une partie de la lumière bleue des écrans; un léger reflet bleuté sur le verre.' : 'Filters some of the blue light from screens; a faint blue sheen on the lens.',
        fr ? 'Pour : plusieurs heures d’écran par jour' : 'For: hours on screens every day')}
      {row(fr ? 'Anti-fatigue' : 'Anti-fatigue',
        fr ? 'Un petit coup de pouce en bas du verre pour la vision de près, qui repose les yeux en fin de journée.' : 'A small boost at the bottom of the lens for close work, easing tired eyes late in the day.',
        fr ? 'Pour : yeux lourds le soir, avant les progressifs' : 'For: tired eyes in the evening, before progressives')}
      {row(fr ? 'Antireflet' : 'Anti-reflective',
        fr ? 'Moins de reflets sur le verre : plus net la nuit, et on voit les yeux sur les photos et en visio.' : 'Fewer reflections on the lens: sharper at night, and their eyes show on photos and calls.',
        fr ? 'Pour : tout le monde, surtout qui conduit le soir' : 'For: everyone, especially night drivers')}
      {row(fr ? 'Photochromique' : 'Light-reactive',
        fr ? 'Clair à l’intérieur, fonce au soleil en une minute environ. Fonce peu derrière un pare-brise.' : 'Clear indoors, darkens in the sun in about a minute. Darkens little behind a windscreen.',
        fr ? 'Pour : souvent dehors, une seule paire' : 'For: outdoors a lot, one pair for everything')}
    </View>
  );
}

export function LensGuideSheet({ visible, onClose, sph, start = 'thickness' }: { visible: boolean; onClose: () => void; sph?: number | null; start?: Tab }) {
  const fr = useLangStore((s) => s.uiLang) === 'fr';
  const [tab, setTab] = useState<Tab>(start);
  const tabs: Array<{ key: Tab; label: string }> = [
    { key: 'thickness', label: fr ? 'Épaisseur' : 'Thickness' },
    { key: 'tints', label: fr ? 'Teintes' : 'Tints' },
    { key: 'progressive', label: fr ? 'Progressifs' : 'Progressives' },
    { key: 'coatings', label: fr ? 'Traitements' : 'Coatings' },
  ];
  return (
    <Sheet visible={visible} onClose={onClose} wide title={fr ? 'Guide des verres' : 'Lens guide'}
      subtitle={fr ? 'À montrer au client pendant le choix des verres.' : 'Show the client while choosing lenses.'}
      secondary={{ label: fr ? 'Fermer' : 'Close', onPress: onClose }}>
      <View className="gap-[20px]">
        <View className="flex-row flex-wrap gap-[8px]">
          {tabs.map((t) => <Chip key={t.key} label={t.label} on={tab === t.key} onPress={() => setTab(t.key)} />)}
        </View>
        {tab === 'thickness' ? <Thickness fr={fr} sph={sph} /> : null}
        {tab === 'tints' ? <Tints fr={fr} /> : null}
        {tab === 'progressive' ? <Progressive fr={fr} /> : null}
        {tab === 'coatings' ? <Coatings fr={fr} /> : null}
      </View>
    </Sheet>
  );
}
