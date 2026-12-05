/**
 * The app's ground: colour pools on a dark base, under fine film grain. Each pool is its own
 * small layer, painted once and stretched, that wanders, breathes and dims on its own slow
 * path, so the light keeps changing and never visibly repeats. Only transforms and opacity
 * move, so nothing is repainted per frame. Still under Reduce Motion.
 */
import { useEffect } from 'react';
import { Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming, cancelAnimation, type SharedValue } from 'react-native-reanimated';
import { backdrop, motion } from './tokens';
import { useGlassPrefs } from './useGlassPrefs';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const noise = require('../../../assets/noise.png');

/** A pool is painted this big and scaled up: a soft gradient loses nothing, and it stays cheap. */
const RASTER = 180;
const TAU = Math.PI * 2;

type Pool = { cx: number; cy: number; rx: number; ry: number; color: string; opacity: number; still?: boolean };

/**
 * How pool i moves: whole turns per loop on each axis (so the loop closes without a jump),
 * where in the turn it starts, and how far it goes as a share of the screen.
 * `roam` pools leave home: they travel around the whole screen, out to its edges (owner, Dec 5).
 * The others sway around where the tokens put them, so the ground keeps its depth.
 */
type Path = { fx: number; fy: number; fs: number; px: number; py: number; ax: number; ay: number; roam?: boolean };
const PATHS: Path[] = [
  // Royal blue: once round the screen, clockwise, along the edges.
  { fx: 1, fy: 1, fs: 3, px: 0.6, py: 0.85, ax: 0.5, ay: 0.48, roam: true },
  { fx: 2, fy: 1, fs: 2, px: 0.4, py: 0.1, ax: 0.16, ay: 0.18 },
  // Lighter blue: round the other way, on the opposite side.
  { fx: -1, fy: 1, fs: 1, px: 0.1, py: 0.35, ax: 0.46, ay: 0.5, roam: true },
  { fx: 1, fy: 3, fs: 2, px: 0.15, py: 0.8, ax: 0.24, ay: 0.1 },
  { fx: 2, fy: 3, fs: 1, px: 0.85, py: 0.35, ax: 0.16, ay: 0.16 },
  // Pale highlight: rides with the royal blue, a little further out, so the light side of the
  // gradient always ends in a lighter edge.
  { fx: 1, fy: 1, fs: 3, px: 0.6, py: 0.85, ax: 0.58, ay: 0.56, roam: true },
];

function PoolLayer({ pool, index, clock, width, height }: { pool: Pool; index: number; clock: SharedValue<number>; width: number; height: number }) {
  const path = PATHS[index % PATHS.length] as Path;
  // Roaming pools swing around the screen's centre; the rest around their own home.
  const homeX = path.roam ? (0.5 - pool.cx) * width : 0;
  const homeY = path.roam ? (0.5 - pool.cy) * height : 0;
  const sx = (pool.rx * 2 * width) / RASTER;
  const sy = (pool.ry * 2 * height) / RASTER;
  const still = !!pool.still;
  const style = useAnimatedStyle(() => {
    const t = still ? 0 : clock.value;
    const breathe = still ? 1 : 1 + 0.14 * Math.sin(TAU * (path.fs * t + path.py));
    return {
      opacity: still ? 1 : 0.82 + 0.18 * Math.sin(TAU * (path.fs * t + path.px + 0.3)),
      transform: [
        { translateX: still ? 0 : homeX + width * path.ax * Math.sin(TAU * (path.fx * t + path.px)) },
        { translateY: still ? 0 : homeY + height * path.ay * Math.sin(TAU * (path.fy * t + path.py)) },
        { scaleX: sx * breathe },
        { scaleY: sy * (2 - breathe) },
      ],
    };
  });
  const id = `bd-pool-${index}`;
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: pool.cx * width - RASTER / 2, top: pool.cy * height - RASTER / 2, width: RASTER, height: RASTER }, style]}>
      <Svg width={RASTER} height={RASTER}>
        <Defs>
          <RadialGradient id={id} cx="0.5" cy="0.5" rx="0.5" ry="0.5" fx="0.5" fy="0.5" gradientUnits="objectBoundingBox">
            <Stop offset="0" stopColor={pool.color} stopOpacity={pool.opacity} />
            <Stop offset="0.3" stopColor={pool.color} stopOpacity={pool.opacity * 0.72} />
            <Stop offset="0.62" stopColor={pool.color} stopOpacity={pool.opacity * 0.24} />
            <Stop offset="1" stopColor={pool.color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x={0} y={0} width={RASTER} height={RASTER} fill={`url(#${id})`} />
      </Svg>
    </Animated.View>
  );
}

export function Backdrop() {
  const { width, height } = useWindowDimensions();
  const { reduceMotion } = useGlassPrefs();
  const clock = useSharedValue(0);
  // One ground for the whole app (owner, Dec 5): the floor, the desk, the PIN screen. Pages change over it.
  const ground = backdrop.floor;

  useEffect(() => {
    cancelAnimation(clock);
    clock.value = 0;
    if (reduceMotion) return;
    // Start from the time of day, not from zero: every ground (the app's, and the ones full-screen
    // steps draw for themselves) is then at the same point, so the light carries on page to page.
    const start = (Date.now() % motion.driftMs) / motion.driftMs;
    clock.value = start;
    clock.value = withRepeat(withTiming(start + 1, { duration: motion.driftMs, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(clock);
  }, [reduceMotion, clock]);

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="bd-base" x1="0.4" y1="0" x2="0.6" y2="1">
            <Stop offset="0" stopColor={ground.base[0]} />
            <Stop offset="0.4" stopColor={ground.base[1]} />
            <Stop offset="1" stopColor={ground.base[2]} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={0} width={width} height={height} fill="url(#bd-base)" />
      </Svg>
      {ground.pools.map((p, i) => <PoolLayer key={i} pool={p} index={i} clock={clock} width={width} height={height} />)}
      {/* Grain sits still over the moving light, like film. One grain per screen pixel. */}
      {ground.grain > 0 ? <Image source={noise} resizeMode="repeat" style={[StyleSheet.absoluteFill, { width, height, opacity: ground.grain }]} /> : null}
    </View>
  );
}
