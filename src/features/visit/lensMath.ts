/**
 * Rough lens thickness for the lens guide: a spherical lens 50 mm across, sag = r² / 2R with R = (n − 1)·1000 / |P|.
 * Minus lenses have a 1.5 mm centre and grow towards the edge; plus lenses have a 1 mm edge and grow towards the
 * centre. Enough to show the difference between materials, not to quote a lab.
 */
export const LENS_INDICES = [
  { index: 1.5, label: { en: 'Standard', fr: 'Standard' } },
  { index: 1.61, label: { en: 'Thin', fr: 'Mince' } },
  { index: 1.67, label: { en: 'Thinner', fr: 'Plus mince' } },
  { index: 1.74, label: { en: 'Thinnest', fr: 'Ultra mince' } },
] as const;

const RADIUS_MM = 25;

const sag = (power: number, index: number, r: number) => (power === 0 ? 0 : (r * r) / (2 * (((index - 1) * 1000) / Math.abs(power))));

/** Thickness in mm at `x` (0 = centre, 1 = edge) for a lens of `power` dioptres in material `index`. */
export function edgeThickness(power: number, index: number, x: number): number {
  const r = Math.min(1, Math.max(0, x)) * RADIUS_MM;
  if (power <= 0) return 1.5 + sag(power, index, r);
  return 1 + sag(power, index, RADIUS_MM) - sag(power, index, r);
}
