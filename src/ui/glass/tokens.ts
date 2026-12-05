/**
 * Glass look tokens (docs/v2/09-redesign-glass.md). Foundry admin's values, warmed for
 * Lunettiq. Pure data so tests and screens share them.
 */

/** Backdrop: soft colour pools on a pale gradient. A tint, never a hue. */
export const backdrop = {
  // Phase G: one room — warm graphite, one soft light falling in from the top right.
  base: ['#16130F', '#14110E', '#1B1611'] as const,
  pools: [
    { cx: 0.92, cy: 0.04, rx: 0.75, ry: 0.6, color: '#6B4A32', opacity: 0.55 },
  ],
} as const;

/** Lead cards: a soft light field standing in for photography. */
export const aura = {
  base: '#241C17',
  pools: [
    { cx: 0.22, cy: 0.32, rx: 0.75, ry: 0.85, color: '#C9844F', opacity: 0.85 }, // amber
    { cx: 0.92, cy: 0.88, rx: 0.7, ry: 0.75, color: '#8E4E5C', opacity: 0.7 },   // rose
    { cx: 0.95, cy: 0.05, rx: 0.5, ry: 0.55, color: '#5F6F92', opacity: 0.5 },   // slate light
  ],
  /** Darkens the foot so white text there always reads. */
  foot: '#120E0B',
} as const;

export const glass = {
  /** Floating surfaces (tab bar, chips): dark smoked glass. */
  fill: 'rgba(28,24,20,0.5)',
  /** Sheets and forms. */
  fillStrong: 'rgba(24,20,17,0.78)',
  /** Reduce Transparency: solid. */
  solid: '#1C1915',
  hairline: 'rgba(255,255,255,0.12)',
  tile: 'rgba(255,255,255,0.14)',
  /** Fill of a glass chip over its blur. */
  chip: 'rgba(255,255,255,0.12)',
  /** Behind an open sheet. */
  veil: 'rgba(8,6,4,0.45)',
  blur: 80,
  tint: 'dark' as const,
  shadow: { shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 36, shadowOffset: { width: 0, height: 20 } },
  tileShadow: { shadowColor: '#000', shadowOpacity: 0, shadowRadius: 0, shadowOffset: { width: 0, height: 0 } },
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
  driftMs: 60_000,
} as const;
