/**
 * The app's ground (Phase R1): pale colour pools that drift very slowly behind the white
 * page cards. Painted once, a little larger than the screen, and only moved (transform on
 * its own layer), so it costs nothing per frame. Still under Reduce Motion.
 */
import { useEffect } from 'react';
import { Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming, cancelAnimation } from 'react-native-reanimated';
import { backdrop, motion } from './tokens';
import { useGlassPrefs } from './useGlassPrefs';
import { useAppSide } from '@/src/features/floor/useAppSide';

const OVERSCAN = 0.2;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const noise = require('../../../assets/noise.png');

export function Backdrop() {
  const { width, height } = useWindowDimensions();
  const { reduceMotion } = useGlassPrefs();
  const t = useSharedValue(0);
  const ground = backdrop[useAppSide((st) => st.side)];

  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(t);
      t.value = 0.5;
      return;
    }
    t.value = withRepeat(withTiming(1, { duration: motion.driftMs, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(t);
  }, [reduceMotion, t]);

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: (t.value - 0.5) * 0.14 * width },
      { translateY: (t.value - 0.5) * 0.1 * height },
      { rotate: `${(t.value - 0.5) * 10}deg` },
    ],
  }));

  const w = width * (1 + OVERSCAN * 2);
  const h = height * (1 + OVERSCAN * 2);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { left: -width * OVERSCAN, top: -height * OVERSCAN, width: w, height: h }, style]}>
      <Svg width={w} height={h}>
        <Defs>
          <LinearGradient id="bd-base" x1="0.4" y1="0" x2="0.6" y2="1">
            <Stop offset="0" stopColor={ground.base[0]} />
            <Stop offset="0.4" stopColor={ground.base[1]} />
            <Stop offset="1" stopColor={ground.base[2]} />
          </LinearGradient>
          {ground.pools.map((p, i) => (
            <RadialGradient key={i} id={`bd-pool-${i}`} cx={p.cx} cy={p.cy} rx={p.rx} ry={p.ry} fx={p.cx} fy={p.cy} gradientUnits="objectBoundingBox">
              <Stop offset="0" stopColor={p.color} stopOpacity={p.opacity} />
              <Stop offset="0.72" stopColor={p.color} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        <Rect x={0} y={0} width={w} height={h} fill="url(#bd-base)" />
        {ground.pools.map((_, i) => <Rect key={i} x={0} y={0} width={w} height={h} fill={`url(#bd-pool-${i})`} />)}
      </Svg>
    </Animated.View>
    {/* Grain sits still over the drifting light, like film. */}
    {ground.grain > 0 ? <Image source={noise} resizeMode="repeat" style={[StyleSheet.absoluteFill, { width, height, opacity: ground.grain }]} /> : null}
    </View>
  );
}
