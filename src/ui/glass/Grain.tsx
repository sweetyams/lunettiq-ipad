/** Film grain over a lit card (the same tile as the ground's), clipped to the card's corners. */
import { useState } from 'react';
import { Image, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const noise = require('../../../assets/noise.png');

export function Grain({ radius = 32, opacity = 0.35 }: { radius?: number; opacity?: number }) {
  // A tiled image needs its size in numbers: with only "fill" it tiled part of the card.
  const [size, setSize] = useState({ width: 0, height: 0 });
  const onLayout = (e: LayoutChangeEvent) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height });
  return (
    <View pointerEvents="none" onLayout={onLayout} style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}>
      {size.width > 0 ? <Image source={noise} resizeMode="repeat" style={{ ...size, opacity }} /> : null}
    </View>
  );
}
