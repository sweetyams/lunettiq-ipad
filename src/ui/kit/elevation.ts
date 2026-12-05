import type { ViewStyle } from 'react-native';

/**
 * Found UI elevation (globals.css --shadow-raised / -float / -overlay), as
 * React Native shadow presets. Pair with a hairline border; depth never comes
 * from a grey background.
 */
export const elevation = {
  // Phase R8: panels float on the backdrop — a wide, warm, very soft shadow.
  // Phase G: plates carry no shadow; depth is the fill.
  raised: { shadowColor: '#000', shadowOpacity: 0, shadowRadius: 0, shadowOffset: { width: 0, height: 0 } },
  float: { shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 40, shadowOffset: { width: 0, height: 24 } },
  overlay: { shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 20, shadowOffset: { width: 0, height: 12 } },
} satisfies Record<string, ViewStyle>;
