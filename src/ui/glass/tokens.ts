/**
 * Glass look tokens (docs/v2/09-redesign-glass.md). Foundry admin's values, warmed for
 * Lunettiq. Pure data so tests and screens share them.
 */

/**
 * The ground, per side of the app (doc 11). Floor: a dark mauve, ember and dusk-blue field
 * that drifts slowly; the light lives here, so cards on it are glass, never gradients. Manage: flat graphite, no light.
 */
export const backdrop = {
  floor: {
    base: ['#100C12', '#17111A', '#22151B'] as const,
    pools: [
      { cx: 0.72, cy: 0.3, rx: 0.8, ry: 0.55, color: '#9A6C9C', opacity: 0.6 },   // mauve
      { cx: 0.18, cy: 0.72, rx: 0.75, ry: 0.5, color: '#B5603A', opacity: 0.5 },  // ember
      { cx: 0.95, cy: 0.98, rx: 0.6, ry: 0.45, color: '#5A6AA8', opacity: 0.4 },  // dusk blue
    ],
  },
  manage: {
    base: ['#131313', '#121212', '#151515'] as const,
    pools: [] as { cx: number; cy: number; rx: number; ry: number; color: string; opacity: number }[],
  },
} as const;

/** Lead and moment cards: a soft light field standing in for photography. One tone per moment. */
const pool = (cx: number, cy: number, rx: number, ry: number, color: string, opacity: number) => ({ cx, cy, rx, ry, color, opacity });
export const aura = {
  foot: '#0D0A0B',
  tones: {
    ember: { base: '#241C17', pools: [pool(0.22, 0.3, 0.75, 0.85, '#C9844F', 0.85), pool(0.92, 0.88, 0.7, 0.75, '#8E4E5C', 0.7), pool(0.95, 0.05, 0.5, 0.55, '#5F6F92', 0.45)] },
    mauve: { base: '#2A2029', pools: [pool(0.5, 0.45, 0.9, 0.9, '#C79CC4', 0.8), pool(0.42, 0.52, 0.4, 0.35, '#D08A6C', 0.75), pool(0.9, 1.0, 0.6, 0.5, '#6F7FB0', 0.55)] },
    moss: { base: '#1B1D17', pools: [pool(0.2, 0.2, 0.8, 0.8, '#7C8A63', 0.7), pool(0.9, 0.7, 0.7, 0.8, '#B89A62', 0.6), pool(0.6, 1.1, 0.6, 0.5, '#3E5148', 0.6)] },
    tide: { base: '#161B21', pools: [pool(0.8, 0.2, 0.8, 0.8, '#5E7FA0', 0.75), pool(0.15, 0.8, 0.7, 0.7, '#3F6E7A', 0.65), pool(0.5, 0.5, 0.4, 0.4, '#A9B7C6', 0.3)] },
  },
} as const;
export type AuraTone = keyof typeof aura.tones;

export const glass = {
  /** Floating surfaces (tab bar, chips): dark smoked glass. */
  fill: 'rgba(28,24,20,0.5)',
  /** Cards on the floor's drifting ground: lighter, lets the colour through. */
  frost: 'rgba(255,255,255,0.07)',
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
  driftMs: 28_000,
} as const;
