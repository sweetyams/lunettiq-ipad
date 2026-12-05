/**
 * Glass (Phase R2): a frosted, warm-white surface for things that float over content
 * (tab bar, sheets, session bar). No border, one soft shadow. Solid white with a hairline
 * under Reduce Transparency.
 */
import type { ReactNode } from 'react';
import { View, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { glass } from './tokens';
import { useGlassPrefs } from './useGlassPrefs';

interface Props {
  children?: ReactNode;
  radius?: number;
  /** More opaque, for surfaces that carry text and forms (sheets). */
  strong?: boolean;
  /** Lighter frost for cards over the floor's ground. */
  frost?: boolean;
  /** Drop the shadow (e.g. nested panes). */
  flat?: boolean;
  style?: StyleProp<ViewStyle>;
  className?: string;
}

export function GlassPane({ children, radius = 28, strong, frost, flat, style, className }: Props) {
  const { reduceTransparency } = useGlassPrefs();
  const outer: ViewStyle = { borderRadius: radius, ...(flat ? {} : glass.shadow) };
  if (reduceTransparency) {
    return (
      <View className={className} style={[outer, { backgroundColor: glass.solid, borderWidth: StyleSheet.hairlineWidth, borderColor: glass.hairline }, style]}>
        {children}
      </View>
    );
  }
  return (
    <View className={className} style={[outer, style]}>
      <View style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]} pointerEvents="none">
        <BlurView intensity={frost ? 70 : glass.blur} tint={frost ? glass.frostTint : glass.tint} style={StyleSheet.absoluteFill} />
        <View style={[StyleSheet.absoluteFill, { backgroundColor: strong ? glass.fillStrong : frost ? glass.frost : glass.fill }]} />
        {strong ? null : (
          <>
            {/* Light catching the pane from above: a sheen that fades by the middle. */}
            <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
              <Defs>
                <LinearGradient id="glass-sheen" x1="0" y1="0" x2="0.35" y2="1">
                  <Stop offset="0" stopColor={glass.sheen} stopOpacity={frost ? 0.18 : 0.12} />
                  <Stop offset="0.5" stopColor={glass.sheen} stopOpacity={0} />
                </LinearGradient>
              </Defs>
              <Rect x={0} y={0} width="100%" height="100%" fill="url(#glass-sheen)" />
            </Svg>
            {/* The rim: brighter along the top, where the light lands. */}
            <View style={[StyleSheet.absoluteFill, { borderRadius: radius, borderWidth: 1, borderColor: frost ? glass.frostRim : glass.rim, borderTopColor: glass.rimTop }]} />
          </>
        )}
      </View>
      {children}
    </View>
  );
}
