# Phase R · Glass redesign (D4)

> **Superseded 2026-12-04 by Phase G "Gallery" ([10-design-language.md](10-design-language.md)).** Willem found R8/R9 kitschy: translucent grey boxes, hairlines and a fake stack on a flat gradient. Kept for the history.

**Asked:** Willem, 2026-12-04: "the ipad should get a redesign phase based on https://ca.pinterest.com/thesweetyams/ui-interface/ … also look at the new foundry sidebar and gradient bg etc. it should be glass, gradients, clean like a museum or high end app experience."
This replaces "wait for Yann's frames" for the foundation. Yann's frames, when they come, refine screens on top of it.

## What the references say

**Pinterest board "UI interface" (53 pins).** Warm, grainy gradients (peach → ember, sand, sage, misty teal) as the ground; frosted panels over them with faint hairlines and no hard shadows; big light display type, sometimes a serif; a quiet palette (paper, stone, coral, black); pill controls; a lot of air; one strong action per screen (a black pill "Buy", "Start your journey"); glass menus floating over a photo.

**Foundry admin (`feat/sidebar-motion`, `admin.css` "Glass sidebar").** A pale backdrop of soft colour pools (cool light top left, warm pool at the foot, lighter middle), drifting very slowly on its own layer (44 s, transform only). The page is a white card standing 12 px in from the edge, radius ≈ 2.2× base. The menu has no surface: rows stand on the backdrop; the current row is a flat white tile that glides to the next (380 ms, `cubic-bezier(0.22, 1, 0.36, 1)`). Glass only where something lies over content (drawer: `rgb(244 244 246 / 0.74)`, blur 24, saturate 1.2, one soft shadow). Still under reduced motion; solid with a hairline under reduced transparency.

## The iPad's rules

1. **Ground.** One app-wide backdrop: Foundry's pale pools, warmed for Lunettiq (cool mist top left, sand/peach pool at the foot, a faint sage at the right). A tint, never a hue. Drifts slowly; still with Reduce Motion.
2. **Page = white card** floating on the ground, 12 px gap, 28 pt corners. Content stays on white: data, forms and photos read as in a museum, the colour is only around them.
3. **Glass where something floats:** the tab bar, sheets, the session bar, the handed-to-client view. Blur + 70–80 % warm white, no border, one soft shadow. Solid white + hairline with Reduce Transparency.
4. **Motion with intent:** the active tab's white tile glides; sheets rise and settle; nothing loops except the backdrop.
5. **Type:** display sizes lighter (weight 300–400) and larger; body stays the system font. No new brand colours: near-black stays the one action colour.
6. **Discounts stay off; content unchanged.** This phase changes surfaces, not flows.

## Build order

| # | Piece | Where |
|---|---|---|
| R1 | Backdrop + motion/transparency preferences | `src/ui/glass/Backdrop.tsx`, `useGlassPrefs.ts` |
| R2 | Glass pane primitive | `src/ui/glass/GlassPane.tsx` |
| R3 | Page cards: tab scenes float on the backdrop | `app/(app)/_layout.tsx` |
| R4 | Tab bar on glass with the gliding tile | `src/ui/FloatingTabBar.tsx` |
| R5 | Sheets on glass | `src/ui/kit/Sheet.tsx` |
| R6 | Display type lighter; screen headers on the card | `tailwind.config.js`, `PageHeader` |
| R6b | Sign-in: wordmark on the backdrop, form on a glass card | `app/(auth)/login.tsx` |
| R8 | The look goes app-wide through tokens: `bg-page` transparent, `bg-surface` frosted white (58%), `bg-elevated` 82% for controls, `border-rim` white edge, warm soft `elevation.raised`; the white page card is gone; titles 44 px light; buttons are pills | done |
| R9 | Owner direction (Dec 4): darker, two colours only, glass cards with white text, bigger corners, stacked cards, quiet motion. Tokens flipped to light-on-dark (`text-*` white, `accent` white with ink text, status colours lightened); `glass.tint` dark; `Rise` and `PressCard` in `src/ui/glass/Motion.tsx` | done |
| R7 | Visit, profile, catalogue polish (Yann's frames) | later |

The Backdrop is drawn once at the root, behind every screen; the root gives navigators a transparent theme background (react-navigation's default `#F2F2F2` otherwise paints over it). Screens that need their own ground (lock, store picker) still set one.

Check on device after each: 11" and 13", both orientations, Reduce Motion and Reduce Transparency on.
