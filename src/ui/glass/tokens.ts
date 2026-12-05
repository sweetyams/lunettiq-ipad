/**
 * Glass look tokens (docs/v2/09-redesign-glass.md). Foundry admin's values, warmed for
 * Lunettiq. Pure data so tests and screens share them.
 */

/**
 * The ground, per side of the app (doc 11). Floor: a deep blue field, one hue from navy to sky,
 * that drifts slowly; the light lives here, so cards on it are glass, never gradients. Manage: flat graphite, no light.
 */
export const backdrop = {
  floor: {
    base: ['#04060F', '#060A1C', '#03040C'] as const,
    // One colour, many depths (owner's references, Dec 5): a near-black room with one bright
    // body of blue that runs from saturated royal out to a pale, almost white-blue edge
    // (Paper's grain gradient, in blue). No second hue. The first, third and last moving pools
    // roam the whole screen (Backdrop); the pale one rides just outside the royal one, so the
    // light side always ends lighter. The rest stay dim so the dark side stays dark.
    pools: [
      { cx: 0.2, cy: 0.24, rx: 0.85, ry: 0.5, color: '#2456E8', opacity: 0.85 },
      { cx: 0.88, cy: 0.14, rx: 0.6, ry: 0.4, color: '#132A7A', opacity: 0.5 },
      { cx: 0.45, cy: 0.56, rx: 0.7, ry: 0.3, color: '#6FA2F2', opacity: 0.6 },
      { cx: 0.9, cy: 0.7, rx: 0.6, ry: 0.36, color: '#2F5FD0', opacity: 0.3 },
      { cx: 0.15, cy: 0.86, rx: 0.6, ry: 0.3, color: '#5568C8', opacity: 0.2 },
      { cx: 0.55, cy: 0.42, rx: 0.5, ry: 0.26, color: '#D2E4FF', opacity: 0.6 },
      { cx: 0.5, cy: 1.02, rx: 0.9, ry: 0.26, color: '#02030A', opacity: 0.8, still: true },
    ],
    /** Film grain over the ground (assets/noise.png, tiled). */
    grain: 0.55,
  },
  manage: {
    base: ['#131313', '#121212', '#151515'] as const,
    pools: [] as { cx: number; cy: number; rx: number; ry: number; color: string; opacity: number; still?: boolean }[],
    grain: 0,
  },
} as const;

/** Lead and moment cards: a soft light field standing in for photography. One tone per moment. */
const pool = (cx: number, cy: number, rx: number, ry: number, color: string, opacity: number) => ({ cx, cy, rx, ry, color, opacity });
export const aura = {
  foot: '#070B1C',
  tones: {
    /** The lit lead card: skin-warm sand into rose, a pale bloom, a cool corner. Lighter than the ground. */
    sand: { base: '#7A6457', pools: [pool(0.3, 0.25, 0.8, 0.75, '#C39A7B', 0.9), pool(0.85, 0.85, 0.7, 0.7, '#B07F6C', 0.8), pool(0.55, 0.7, 0.45, 0.35, '#D6CCC4', 0.55), pool(1.0, 0.05, 0.5, 0.5, '#5E5A60', 0.7)] },
    /** The lit lead card on the blue ground: pale sky into royal, one soft bloom. Same hue as the ground, lighter. */
    sky: { base: '#3E5FA8', pools: [pool(0.3, 0.3, 0.85, 0.8, '#8FB2E8', 0.9), pool(0.9, 0.9, 0.7, 0.7, '#3558B8', 0.85), pool(0.55, 0.68, 0.45, 0.32, '#CFE0F8', 0.5), pool(1.0, 0.0, 0.5, 0.5, '#1B2F78', 0.75)] },
    ember: { base: '#241C17', pools: [pool(0.22, 0.3, 0.75, 0.85, '#C9844F', 0.85), pool(0.92, 0.88, 0.7, 0.75, '#8E4E5C', 0.7), pool(0.95, 0.05, 0.5, 0.55, '#5F6F92', 0.45)] },
    mauve: { base: '#2A2029', pools: [pool(0.5, 0.45, 0.9, 0.9, '#C79CC4', 0.8), pool(0.42, 0.52, 0.4, 0.35, '#D08A6C', 0.75), pool(0.9, 1.0, 0.6, 0.5, '#6F7FB0', 0.55)] },
    moss: { base: '#1B1D17', pools: [pool(0.2, 0.2, 0.8, 0.8, '#7C8A63', 0.7), pool(0.9, 0.7, 0.7, 0.8, '#B89A62', 0.6), pool(0.6, 1.1, 0.6, 0.5, '#3E5148', 0.6)] },
    tide: { base: '#161B21', pools: [pool(0.8, 0.2, 0.8, 0.8, '#5E7FA0', 0.75), pool(0.15, 0.8, 0.7, 0.7, '#3F6E7A', 0.65), pool(0.5, 0.5, 0.4, 0.4, '#A9B7C6', 0.3)] },
  },
} as const;
export type AuraTone = keyof typeof aura.tones;

export const glass = {
  /** Floating surfaces (tab bar, chips): dark smoked glass. */
  fill: 'rgba(14,18,34,0.42)',
  /** Cards on the floor's drifting ground: lighter, lets the colour through. */
  frost: 'rgba(255,255,255,0.08)',
  /** The lit edge of a frost card. */
  frostRim: 'rgba(255,255,255,0.16)',
  /** The edge of smoked glass (tab bar, chips), and the brighter top edge every pane gets. */
  rim: 'rgba(255,255,255,0.1)',
  rimTop: 'rgba(255,255,255,0.34)',
  sheen: '#FFFFFF',
  frostTint: 'systemUltraThinMaterialDark' as const,
  /** Sheets and forms: nearly solid, so the page behind never competes with a form. */
  fillStrong: 'rgba(26,23,20,0.96)',
  /** Reduce Transparency: solid. */
  solid: '#1C1915',
  /** Toasts: solid, a shade lighter than a sheet so they read over one. */
  toast: '#2B2723',
  /** A choice row inside a sheet; `rowOn` when chosen. */
  row: 'rgba(255,255,255,0.06)',
  rowOn: 'rgba(255,255,255,0.14)',
  hairline: 'rgba(255,255,255,0.12)',
  tile: 'rgba(255,255,255,0.14)',
  /** Fill of a glass chip over its blur. */
  chip: 'rgba(255,255,255,0.12)',
  /** Behind an open sheet. */
  veil: 'rgba(8,6,4,0.6)',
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
  /** Behind a frame photo: the studio backdrop's own light grey. */
  photo: '#F0F0EF',
} as const;

export const motion = {
  glideMs: 380,
  /** cubic-bezier(0.22, 1, 0.36, 1) */
  glide: [0.22, 1, 0.36, 1] as const,
  /** One full loop of the ground's light. Each pool moves 1 to 3 times per loop, so 2 to 6 min a pass. */
  driftMs: 360_000,
  /** Screen to screen: a short cross-fade. Pages are see-through, so a slide shows two at once. */
  screenMs: 240,
  /** Content rising in after the fade. */
  riseMs: 420,
  staggerMs: 45,
} as const;

/**
 * Every stack in the app uses this. Screens have no background of their own (the ground is
 * shared), so they cross-fade in place; the edge swipe still goes back and fades the same way.
 */
export const glassStack = {
  headerShown: false,
  animation: 'fade',
  animationDuration: motion.screenMs,
  contentStyle: { backgroundColor: 'transparent' },
  gestureEnabled: true,
  fullScreenGestureEnabled: true,
  animationMatchesGesture: true,
} as const;
