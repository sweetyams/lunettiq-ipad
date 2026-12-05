/**
 * Aura (Phase G): a lead card's image — a soft light field drawn once in SVG, standing in
 * for store or frame photography until we have it. Fills its parent; put content on top.
 */
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { useState } from 'react';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { aura, type AuraTone } from './tokens';

export function Aura({ radius = 32, tone = 'ember' }: { radius?: number; tone?: AuraTone }) {
  const t = aura.tones[tone];
  const [size, setSize] = useState({ w: 0, h: 0 });
  const onLayout = (e: LayoutChangeEvent) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  return (
    <View pointerEvents="none" onLayout={onLayout} style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden', backgroundColor: t.base }]}>
      {size.w > 0 ? (
        <Svg width={size.w} height={size.h}>
          <Defs>
            {t.pools.map((p, i) => (
              <RadialGradient key={i} id={`aura-${i}`} cx={p.cx} cy={p.cy} rx={p.rx} ry={p.ry} fx={p.cx} fy={p.cy} gradientUnits="objectBoundingBox">
                <Stop offset="0" stopColor={p.color} stopOpacity={p.opacity} />
                <Stop offset="1" stopColor={p.color} stopOpacity={0} />
              </RadialGradient>
            ))}
            {/* A darker foot so white text at the bottom always reads. */}
            <RadialGradient id="aura-foot" cx={0.2} cy={1.15} rx={0.9} ry={0.6} gradientUnits="objectBoundingBox">
              <Stop offset="0" stopColor={aura.foot} stopOpacity={0.55} />
              <Stop offset="1" stopColor={aura.foot} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          {t.pools.map((_, i) => <Rect key={i} x={0} y={0} width={size.w} height={size.h} fill={`url(#aura-${i})`} />)}
          <Rect x={0} y={0} width={size.w} height={size.h} fill="url(#aura-foot)" />
        </Svg>
      ) : null}
    </View>
  );
}
