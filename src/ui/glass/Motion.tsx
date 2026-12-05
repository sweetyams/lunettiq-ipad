/**
 * Motion for the glass look (Phase R9): content rises into place once, and pressable
 * cards give a little under the finger. Quiet by design; off under Reduce Motion
 * (Reanimated's layout animations follow the system setting via ReduceMotion.System).
 */
import type { ReactNode } from 'react';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, FadeInDown, ReduceMotion, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { motion } from './tokens';

const glide = Easing.bezier(...motion.glide);

/** Fades and rises 12 pt into place on mount; `order` staggers siblings. */
export function Rise({ children, order = 0, style, className }: { children: ReactNode; order?: number; style?: StyleProp<ViewStyle>; className?: string }) {
  return (
    <Animated.View
      className={className}
      style={style}
      entering={FadeInDown.withInitialValues({ transform: [{ translateY: 12 }] })
        .delay(order * motion.staggerMs)
        .duration(motion.riseMs)
        .easing(glide)
        .reduceMotion(ReduceMotion.System)}
    >
      {children}
    </Animated.View>
  );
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
