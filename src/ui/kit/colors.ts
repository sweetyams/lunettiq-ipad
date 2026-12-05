/**
 * Found UI colours for places that need a raw value (icon `color` props,
 * ActivityIndicator). Mirrors tailwind.config.js; use className tokens everywhere else.
 */
export const kitColors = {
  text: '#FFFFFF',
  textSecondary: 'rgba(255,255,255,0.78)',
  textTertiary: 'rgba(255,255,255,0.6)',
  icon: 'rgba(255,255,255,0.82)',
  iconMuted: 'rgba(255,255,255,0.5)',
  /** Icons on a white (primary) surface. */
  inverse: '#0F1424',
  primary: '#FFFFFF',
  border: 'rgba(255,255,255,0.12)',
  subtle: 'rgba(255,255,255,0.06)',
  success: '#5EE0A6',
  warning: '#F6BE7A',
  danger: '#FF7A7A',
  info: '#8CCBFF',
  brand: '#023891',
} as const;
