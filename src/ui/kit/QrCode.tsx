/**
 * QR code for a link the client opens on their phone (checkout, Rx upload). Encoded on the
 * device with `qrcode` and drawn as one SVG path, so it works offline and scales crisply.
 */
import { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { qrPath } from './qr';

interface QrCodeProps {
  value: string;
  /** Rendered width and height in points. */
  size?: number;
  accessibilityLabel?: string;
}

export function QrCode({ value, size = 280, accessibilityLabel }: QrCodeProps) {
  const { size: n, d } = useMemo(() => qrPath(value), [value]);
  const quiet = 4; // modules of white margin, per the QR spec
  const box = n + quiet * 2;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel ?? 'QR code'} style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox={`0 0 ${box} ${box}`}>
        <Rect x={0} y={0} width={box} height={box} fill="#FFFFFF" />
        {/* Always black on white, whatever the app's theme: phone cameras read dark modules on light. */}
        <Path d={d} fill="#000000" transform={`translate(${quiet} ${quiet})`} />
      </Svg>
    </View>
  );
}
