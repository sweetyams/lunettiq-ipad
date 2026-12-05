/**
 * GlassPane: the one glass surface of the app. Every floating thing (tab bar, cards, chips,
 * sheets) is this component, so the material is decided in one place.
 *
 * Two materials, chosen at run time:
 *
 * 1. iOS 26 and later: Apple's own Liquid Glass (UIGlassEffect, through expo-glass-effect).
 *    The system does the optics: it bends what is behind the pane along its edges (lensing),
 *    puts a moving highlight on the rim that follows the light and the device, and adapts its
 *    tint to the content under it. None of that is drawn here.
 * 2. Before iOS 26, and anywhere the API is missing: a blur with a tint and a lit rim. This is
 *    an imitation; it cannot bend the background (React Native has no backdrop displacement
 *    without a shader library), so it stays quiet rather than pretend.
 *
 * Reduce Transparency turns either into a solid pane with a hairline.
 */
import type { ReactNode } from 'react';
import { Platform, View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import { glass } from './tokens';
import { useGlassPrefs } from './useGlassPrefs';

/** True when the system's Liquid Glass can be used (iOS 26+, built with the iOS 26 SDK). */
export const liquidGlass: boolean = (() => {
  if (Platform.OS !== 'ios') return false;
  try { return isLiquidGlassAvailable() && isGlassEffectAPIAvailable(); } catch { return false; }
})();

interface Props {
  children?: ReactNode;
  radius?: number;
  /** For surfaces that carry text and forms (sheets): darker, so the page behind never competes. */
  strong?: boolean;
  /** Clear glass for cards over the floor's ground: lets the colour through. */
  frost?: boolean;
  /** Drop the shadow (e.g. nested panes). */
  flat?: boolean;
  /** The pane itself is touched (tab bar, buttons): on iOS 26 it flexes and lights under the finger. */
  interactive?: boolean;
  style?: StyleProp<ViewStyle>;
  className?: string;
}

export function GlassPane({ children, radius = 28, strong, frost, flat, interactive, style, className }: Props) {
  const { reduceTransparency } = useGlassPrefs();
  const outer: ViewStyle = { borderRadius: radius, ...(flat ? {} : glass.shadow) };

  if (reduceTransparency) {
    return (
      <View className={className} style={[outer, { backgroundColor: glass.solid, borderWidth: StyleSheet.hairlineWidth, borderColor: glass.hairline }, style]}>
        {children}
      </View>
    );
  }

  if (liquidGlass) {
    // The system material. `clear` shows more of what is behind (cards on the ground);
    // `regular` is the standard pane; sheets add a dark tint so forms stay readable.
    const material = (
      <GlassView
        pointerEvents={interactive ? 'auto' : 'none'}
        glassEffectStyle={frost ? 'clear' : 'regular'}
        tintColor={strong ? glass.liquidStrong : frost ? glass.liquidFrost : glass.liquidSmoke}
        colorScheme="dark"
        isInteractive={!!interactive}
        style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
      />
    );
    return (
      <View className={className} style={[outer, style]}>
        {material}
        {children}
      </View>
    );
  }

  return (
    <View className={className} style={[outer, style]}>
      <View style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]} pointerEvents="none">
        <BlurView intensity={frost ? 70 : glass.blur} tint={frost ? glass.frostTint : glass.tint} style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: strong ? glass.fillStrong : frost ? glass.frost : glass.fill }]} />
        {/* The rim: brighter along the top, where the light lands. */}
        <View style={[StyleSheet.absoluteFill, { borderRadius: radius, borderWidth: 1, borderColor: frost ? glass.frostRim : glass.rim, borderTopColor: glass.rimTop }]} />
      </View>
      {children}
    </View>
  );
}
