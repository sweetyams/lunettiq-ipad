/**
 * A frame photo that is never cropped. Most shots are square with the frame small in the
 * middle; some are wide close-ups, which a square "cover" tile cut at both temples. The whole
 * photo is shown, over a blurred copy of itself stretched to the tile, so the bands above and below a wide
 * photo continue its own backdrop.
 */
import { View, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { sizedImage } from './imageUrl';
import { frame } from './glass/tokens';

export function FramePhoto({ url, width }: { url: string; width: number }) {
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: frame.photo }]}>
      <Image source={{ uri: sizedImage(url, 64) }} contentFit="fill" blurRadius={12} style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors />
      <Image source={{ uri: sizedImage(url, width) }} contentFit="contain" transition={150} style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors />
    </View>
  );
}
