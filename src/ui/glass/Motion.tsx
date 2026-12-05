/**
 * Motion for the glass look (Phase R9): content rises into place once, and pressable
 * cards give a little under the finger. Quiet by design; off under Reduce Motion
 * (Reanimated's layout animations follow the system setting via ReduceMotion.System).
 */
import { useEffect, type ReactNode } from 'react';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, FadeInDown, ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useIsFocused } from 'expo-router';
import { motion } from './tokens';
import { liquidGlass } from './GlassPane';

const glide = Easing.bezier(...motion.glide);

/**
 * Fades and rises 12 pt into place on mount; `order` staggers siblings. On iOS 26 it only rises:
 * the system's glass does not draw inside a view whose opacity is animating.
 */
export function Rise({ children, order = 0, style, className }: { children: ReactNode; order?: number; style?: StyleProp<ViewStyle>; className?: string }) {
  return (
    <Animated.View
      className={className}
      style={style}
      entering={FadeInDown.withInitialValues(liquidGlass ? { opacity: 1, transform: [{ translateY: 12 }] } : { transform: [{ translateY: 12 }] })
        .delay(order * motion.staggerMs)
        .duration(motion.riseMs)
        .easing(glide)
        .reduceMotion(ReduceMotion.System)}
    >
      {children}
    </Animated.View>
  );
}

/**
 * A whole page of a tab: the ground behind it never changes, so the page itself does the
 * moving. Each time the tab comes forward its content rises 18 pt into place; as it leaves it
 * lifts away. The navigator cross-fades the two. Still under Reduce Motion.
 */
export function SceneRise({ children }: { children: ReactNode }) {
  const focused = useIsFocused();
  const y = useSharedValue(18);
  useEffect(() => {
    y.value = focused
      ? withTiming(0, { duration: motion.riseMs, easing: glide, reduceMotion: ReduceMotion.System })
      : withTiming(-14, { duration: motion.screenMs, easing: glide, reduceMotion: ReduceMotion.System }, (done) => { if (done) y.value = 18; });
  }, [focused, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return <Animated.View style={[{ flex: 1 }, style]}>{children}</Animated.View>;
}

/** A card that sinks slightly (scale 0.98) while pressed, on a soft spring. */
export function PressCard({ children, onPress, style, className, accessibilityLabel }: {
  children: ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  className?: string;
  accessibilityLabel?: string;
}) {
  const s = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  const spring = { damping: 18, stiffness: 260, reduceMotion: ReduceMotion.System };
  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => { s.value = withSpring(0.98, spring); }}
      onPressOut={() => { s.value = withSpring(1, spring); }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      className={className}
    >
      <Animated.View style={[anim, style]}>{children}</Animated.View>
    </Pressable>
  );
}
