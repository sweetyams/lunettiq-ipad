/**
 * Glass look tokens (docs/v2/09-redesign-glass.md). Foundry admin's values, warmed for
 * Lunettiq. Pure data so tests and screens share them.
 */

/** Backdrop: soft colour pools on a pale gradient. A tint, never a hue. */
export const backdrop = {
  // Phase R8: richer than R1, since the pages are now see-through. Cool mist at the top,
  // warm sand at the foot, a faint Lunettiq blue on the right, sage low right.
  base: ['#E6EAF1', '#EEEAE7', '#F0E2D3'] as const, // cool top → warm foot
  pools: [
    { cx: 0.05, cy: 0.0, rx: 0.5, ry: 0.5, color: '#FFFFFF', opacity: 0.95 }, // light, top left
    { cx: 0.95, cy: 0.12, rx: 0.55, ry: 0.5, color: '#B7C6E8', opacity: 0.85 }, // Lunettiq blue mist, top right
    { cx: 0.1, cy: 1.0, rx: 0.75, ry: 0.6, color: '#E8B48C', opacity: 0.8 }, // sand/peach, at the foot
    { cx: 0.85, cy: 0.9, rx: 0.5, ry: 0.45, color: '#C3D6C2', opacity: 0.75 }, // sage, low right
    { cx: 0.5, cy: 0.48, rx: 0.45, ry: 0.35, color: '#F8F5F1', opacity: 0.55 }, // soft light behind the content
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
