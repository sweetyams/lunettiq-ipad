/**
 * Glass look tokens (docs/v2/09-redesign-glass.md). Foundry admin's values, warmed for
 * Lunettiq. Pure data so tests and screens share them.
 */

/** Backdrop: soft colour pools on a pale gradient. A tint, never a hue. */
export const backdrop = {
  base: ['#EEF0F3', '#F1EFF0', '#F2ECE5'] as const, // cool top → warm foot (170°)
  pools: [
    { cx: 0.0, cy: 0.0, rx: 0.42, ry: 0.55, color: '#FBFCFD', opacity: 1 }, // light, top left
    { cx: 0.08, cy: 1.0, rx: 0.7, ry: 0.65, color: '#E9C9A9', opacity: 0.85 }, // sand/peach, at the foot
    { cx: 0.62, cy: 0.5, rx: 0.6, ry: 0.45, color: '#FAF8F5', opacity: 0.8 }, // lighter middle, behind the page
    { cx: 1.0, cy: 0.22, rx: 0.55, ry: 0.5, color: '#CFDCCD', opacity: 0.75 }, // faint sage, right
  ],
} as const;

export const glass = {
  /** Floating surfaces (tab bar, sheets): warm white over blur. */
  fill: 'rgba(250,249,247,0.72)',
  fillStrong: 'rgba(250,249,247,0.86)',
  /** Reduce Transparency: solid. */
  solid: '#FFFFFF',
  hairline: 'rgba(10,10,10,0.07)',
  tile: 'rgba(255,255,255,0.96)',
  /** Behind an open sheet: a light warm veil, not a dark dim. */
  veil: 'rgba(28,22,16,0.16)',
  blur: 40, // expo-blur intensity (≈ CSS blur 24px)
  shadow: { shadowColor: '#1A1410', shadowOpacity: 0.14, shadowRadius: 28, shadowOffset: { width: 0, height: 18 } },
  tileShadow: { shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
} as const;

export const frame = {
  /** Gap between the screen edge and the white page card. */
  gap: 12,
  radius: 28,
  /** The page card. */
  card: '#FFFFFF',
} as const;

export const motion = {
  glideMs: 380,
  /** cubic-bezier(0.22, 1, 0.36, 1) */
  glide: [0.22, 1, 0.36, 1] as const,
  driftMs: 44_000,
} as const;
