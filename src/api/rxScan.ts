/**
 * What Foundry's prescription reader (`POST /api/rx/scan`, an AI vision read) answers, made
 * safe for the form: a read that found no prescription is a refusal with its reason, warnings
 * are plain lines, and a read with no value at all counts as not read.
 */
export interface RxScanEye { sphere?: number | null; cylinder?: number | null; axis?: number | null; add?: number | null }
export interface RxScanResult {
  success?: boolean;
  od?: RxScanEye;
  os?: RxScanEye;
  pd?: number | null;
  pdRight?: number | null;
  pdLeft?: number | null;
  prescriptionDate?: string | null;
  prescriberName?: string | null;
  prescriberClinic?: string | null;
  /** Not returned yet (Foundry ask): the patient's name, to start or match a profile. */
  patientName?: string | null;
  /** Foundry answers high | medium | low; older answers were 0–1. */
  confidence?: number | 'high' | 'medium' | 'low' | null;
  warnings?: string[];
}

/** The reader looked at the photo and could not use it. `message` is Foundry's reason, if any. */
export class RxScanUnread extends Error {
  constructor(message?: string) {
    super(message || 'No prescription values were found in the photo.');
    this.name = 'RxScanUnread';
  }
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const eye = (e: unknown): RxScanEye => {
  const o = (e ?? {}) as Record<string, unknown>;
  return { sphere: num(o.sphere), cylinder: num(o.cylinder), axis: num(o.axis), add: num(o.add) };
};
const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);

/** Warnings come as `{ field, message }` from Foundry (older answers: plain strings). */
export function scanWarnings(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((w) => {
    const line = typeof w === 'string' ? w : text((w as { message?: unknown } | null)?.message);
    return line ? [line] : [];
  });
}

export function readRxScan(raw: unknown): RxScanResult {
  const r = (raw ?? {}) as Record<string, unknown>;
  if (r.success === false) throw new RxScanUnread(text(r.error) ?? undefined);
  const result: RxScanResult = {
    success: true,
    od: eye(r.od),
    os: eye(r.os),
    pd: num(r.pd),
    pdRight: num(r.pdRight),
    pdLeft: num(r.pdLeft),
    prescriptionDate: text(r.prescriptionDate),
    prescriberName: text(r.prescriberName),
    prescriberClinic: text(r.prescriberClinic),
    patientName: text(r.patientName),
    confidence: (typeof r.confidence === 'number' || r.confidence === 'high' || r.confidence === 'medium' || r.confidence === 'low') ? r.confidence : null,
    warnings: scanWarnings(r.warnings),
  };
  const read = [...Object.values(result.od ?? {}), ...Object.values(result.os ?? {}), result.pd, result.pdRight, result.pdLeft].some((v) => v != null);
  if (!read) throw new RxScanUnread();
  return result;
}
