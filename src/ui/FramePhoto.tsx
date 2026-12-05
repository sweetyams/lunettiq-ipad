/**
 * A frame photo filling its tile. Lunettiq's studio photos are upright, 4 wide by 5 tall, on a
 * light grey backdrop: in a tile of that shape (`FRAME_PHOTO_RATIO`) the photo fills it edge to
 * edge. In a square tile it used to sit letterboxed between two bands. A photo of another
 * shape is cropped to the tile around its centre, where the frame is.
 */
import { View, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { sizedImage } from './imageUrl';
import { frame } from './glass/tokens';

/** Width over height of a frame photo tile. */
export const FRAME_PHOTO_RATIO = 4 / 5;

export function FramePhoto({ url, width, label }: { url: string; width: number; label?: string }) {
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: frame.photo }]}>
      <Image source={{ uri: sizedImage(url, width) }} contentFit="cover" transition={150} style={StyleSheet.absoluteFill} accessibilityLabel={label} accessibilityIgnoresInvertColors />
    </View>
  );
}
