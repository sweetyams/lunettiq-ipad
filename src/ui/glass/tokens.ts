/**
 * Glass look tokens (docs/v2/09-redesign-glass.md). Foundry admin's values, warmed for
 * Lunettiq. Pure data so tests and screens share them.
 */

/** Backdrop: soft colour pools on a pale gradient. A tint, never a hue. */
export const backdrop = {
  // Phase R9: two colours only, a little dark — Lunettiq ink blue into warm cognac.
  base: ['#1A2747', '#2A2A3E', '#4A3226'] as const, // ink blue top left → cognac foot
  pools: [
    { cx: 0.0, cy: 0.0, rx: 0.7, ry: 0.6, color: '#2C4478', opacity: 0.9 }, // ink blue, lit
    { cx: 1.0, cy: 1.0, rx: 0.75, ry: 0.65, color: '#8A5A3C', opacity: 0.85 }, // cognac, lit
  ],
} as const;

export const glass = {
  /** Floating surfaces (tab bar): white glass, low opacity, over blur. */
  fill: 'rgba(255,255,255,0.10)',
  /** Sheets and forms: darker smoked glass so white text reads. */
  fillStrong: 'rgba(22,26,42,0.72)',
  /** Reduce Transparency: solid. */
  solid: '#1E2338',
  hairline: 'rgba(255,255,255,0.14)',
  tile: 'rgba(255,255,255,0.2)',
  /** Behind an open sheet. */
  veil: 'rgba(5,8,16,0.4)',
  blur: 50,
  tint: 'dark' as const,
  shadow: { shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 32, shadowOffset: { width: 0, height: 18 } },
  tileShadow: { shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 6, shadowOffset: { width: 0, height: 2 } },
} as const;

export const frame = {
  /** Gap between the screen edge and the white page card. */
  gap: 12,
  radius: 36,
  /** The page card. */
  card: '#FFFFFF',
} as const;

export const motion = {
  glideMs: 380,
  /** cubic-bezier(0.22, 1, 0.36, 1) */
  glide: [0.22, 1, 0.36, 1] as const,
  driftMs: 44_000,
} as const;
