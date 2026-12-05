import type { ViewStyle } from 'react-native';

/**
 * Found UI elevation (globals.css --shadow-raised / -float / -overlay), as
 * React Native shadow presets. Pair with a hairline border; depth never comes
 * from a grey background.
 */
export const elevation = {
  // Phase R8: panels float on the backdrop — a wide, warm, very soft shadow.
  raised: { shadowColor: '#3A2A1C', shadowOpacity: 0.08, shadowRadius: 24, shadowOffset: { width: 0, height: 10 } },
  float: { shadowColor: '#3A2A1C', shadowOpacity: 0.12, shadowRadius: 28, shadowOffset: { width: 0, height: 14 } },
  overlay: { shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 20, shadowOffset: { width: 0, height: 12 } },
} satisfies Record<string, ViewStyle>;
