import type { ViewStyle } from 'react-native';

/**
 * Found UI elevation (globals.css --shadow-raised / -float / -overlay), as
 * React Native shadow presets. Pair with a hairline border; depth never comes
 * from a grey background.
 */
export const elevation = {
  // Phase R8: panels float on the backdrop — a wide, warm, very soft shadow.
  raised: { shadowColor: '#000', shadowOpacity: 0.22, shadowRadius: 30, shadowOffset: { width: 0, height: 14 } },
  float: { shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 32, shadowOffset: { width: 0, height: 16 } },
  overlay: { shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 20, shadowOffset: { width: 0, height: 12 } },
} satisfies Record<string, ViewStyle>;
