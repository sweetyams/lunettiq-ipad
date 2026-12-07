import { describe, it, expect } from 'vitest';
import { toWebsiteConfigData } from '@/src/api/storeFlowCheckout';
import { websiteFlowFor } from '@/src/api/storeFlows';
import type { ConfiguratorSnapshot } from '@/src/api/configurator.types';
// Live Lunettiq snapshots, 2026-12-06.
import ipadOpticalRaw from './fixtures/ipad-optical.snapshot.json';
import opticalRaw from './fixtures/optical.snapshot.json';
import ipadSunRaw from './fixtures/ipad-sunglasses.snapshot.json';
import sunRaw from './fixtures/sunglasses.snapshot.json';

const snap = (raw: unknown) => ((raw as { data?: unknown }).data ?? raw) as ConfiguratorSnapshot;
const ipadOptical = snap(ipadOpticalRaw), optical = snap(opticalRaw), ipadSun = snap(ipadSunRaw), sun = snap(sunRaw);
const OPTICAL = '3ed68465-5ce3-438d-af25-30e6300df51b';
const SUN = 'af00b4c5-dfee-44d1-9f67-279e26ad8bd8';

const group = (s: ConfiguratorSnapshot, label: string) => s.steps.flatMap((x) => x.groups).find((g) => g.label.en === label)!;
const choices = (s: ConfiguratorSnapshot, g: string, label: string) => group(s, g).choices.filter((c) => c.label.en === label);
const price = (s: ConfiguratorSnapshot, id: string) => {
  const c = s.steps.flatMap((x) => x.groups).flatMap((g) => g.choices).find((x) => x.id === id)!;
  return (s.priceRules ?? []).find((r) => r.ownerId === id)?.amount ?? c.priceDelta ?? 0;
};

describe('store copy → website flow at checkout', () => {
  it('knows which website flow a copy came from', () => {
    expect(websiteFlowFor('8f47a827-566d-4084-a66b-e52ec55b013b')).toBe(OPTICAL);
    expect(websiteFlowFor(OPTICAL)).toBeNull();
  });

  it('sends a progressive, thin, second Blue Light optical line as the website flow at the same price', () => {
    const pick = {
      [group(ipadOptical, 'Prescription').id]: [choices(ipadOptical, 'Prescription', 'Progressive Premium')[0]!.id],
      [group(ipadOptical, 'Material').id]: [choices(ipadOptical, 'Material', 'Thin 1.61')[0]!.id],
      [group(ipadOptical, 'Enhancements').id]: [choices(ipadOptical, 'Enhancements', 'Blue Light')[1]!.id],
    };
    const r = toWebsiteConfigData({ flowId: ipadOptical.flow.id, selections: pick }, OPTICAL, ipadOptical, optical);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.configData.flowId).toBe(OPTICAL);
    expect(r.configData.selections).toEqual({
      [group(optical, 'Prescription').id]: [choices(optical, 'Prescription', 'Progressive Premium')[0]!.id],
      [group(optical, 'Material').id]: [choices(optical, 'Material', 'Thin 1.61')[0]!.id],
      [group(optical, 'Enhancements').id]: [choices(optical, 'Enhancements', 'Blue Light')[1]!.id],
    });
    const total = (s: ConfiguratorSnapshot, sel: Record<string, string[]>) => Object.values(sel).flat().reduce((n, id) => n + price(s, id), 0);
    expect(total(optical, r.configData.selections)).toBe(total(ipadOptical, pick));
    expect(total(optical, r.configData.selections)).toBe(27500 + 6000 + 7500);
  });

  it('moves a lens colour onto the website choice', () => {
    const fade = choices(ipadSun, 'Lens', 'Custom Fade')[0]!;
    const r = toWebsiteConfigData(
      { flowId: ipadSun.flow.id, selections: { [group(ipadSun, 'Lens').id]: [fade.id] }, colourSelections: { [fade.id]: 'colour-1' } },
      SUN, ipadSun, sun,
    );
    expect(r.ok && r.configData.colourSelections).toEqual({ [choices(sun, 'Lens', 'Custom Fade')[0]!.id]: 'colour-1' });
  });

  it('leaves out a free option only the copy has, and refuses a priced one by name', () => {
    const rx = { [group(ipadSun, 'Prescription').id]: [choices(ipadSun, 'Prescription', 'Single Vision Sunglasses')[0]!.id] };
    const free = toWebsiteConfigData(
      { flowId: ipadSun.flow.id, selections: { ...rx, [group(ipadSun, 'Material').id]: [choices(ipadSun, 'Material', 'Standard 1.50')[0]!.id] } },
      SUN, ipadSun, sun,
    );
    expect(free.ok && Object.keys(free.configData.selections)).toEqual([group(sun, 'Prescription').id]);
    const thin = toWebsiteConfigData(
      { flowId: ipadSun.flow.id, selections: { ...rx, [group(ipadSun, 'Material').id]: [choices(ipadSun, 'Material', 'Thin 1.61')[0]!.id] } },
      SUN, ipadSun, sun,
    );
    expect(thin).toEqual({ ok: false, missing: ['Thin 1.61'] });
  });
});
