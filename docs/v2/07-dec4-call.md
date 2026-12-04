# iPad work from the Dec 4 call (Ben + Willem)

**Date:** 2026-12-04 · **From:** Foundry session · **Master plan:** `/Users/yann/Development/Foundry/foundry/.kiro/specs/lunettiq-dec4-call/plan.md` (lane D)
**Design:** Yann's brief (shared doc "Lunettiq design brief: iPad app and site polish"). Build on V2 ([V2-PLAN.md](V2-PLAN.md), [TASKS.md](TASKS.md)); don't restart it.

Ben's priority is the iPad app first. Target: a one-month pilot in store in January or February 2027, one iPad per location, staff told to use only the iPad, Square kept as the fallback. Nothing removes Square yet.

## Tasks for this repo

| # | Task | Depends on Foundry | Phase |
|---|---|---|---|
| D1 | **Checkout from the iPad.** Visit cart → Foundry order → a QR code / link the client opens on their phone to pay (Apple Pay, any card). Square stays as backup. Ben's pick for now: QR/link first, tap to pay decided after the pilot | An endpoint that turns a visit cart into a payable checkout link (Shopify draft order invoice URL or Foundry checkout). Check what exists before asking | January |
| D2 | **Rx photo during the visit**, saved to the client (reuse Foundry's Rx capture: `/api/rx/capture`, the walk-in QR flow) | Possibly a staff-token variant of capture | January |
| D3 | **Receipts** for iPad sales: send now, pick a later receipt date (insurance), print. Foundry already does this for online orders | Receipt endpoint usable for iPad orders | January |
| D4 | **Design pass** from Yann's frames: glass panes, motion, polished (Apple-like), across visit, profile, catalogue | none | January |
| D4b | **Insurance fields** on the client profile: renewal month, cycle (1 or 2 years), coverage amount. Staff ask at checkout; a yearly Foundry flow uses them (plan C4) | Customer fields + API (Foundry builds) | January |
| D6 | **Client self-onboarding:** QR or iPad questionnaire → preferences → five suggested frames (shape, material, size, in stock at this store) → profile | Recommendation endpoint (similar frames by attributes) | February |
| D7 | NFC / RFID: client taps phone on a frame to save it | Hardware choice | Later |
| F2 | AI "model shot" of the client wearing a frame, two angles | Image generation endpoint | Later |

## Already in place that this builds on

- Try-ons create hot leads (Foundry fix merged). Plan C5: a try-on follow-up email 2 days later with the hero frame + similar frames; the iPad must mark the hero frame clearly.
- Discounts stay off (doc 05 § 1) unless Ben says otherwise.

## Rules

- Foundry changes go through the Foundry repo's own PR flow (`pnpm ship`); list each request in [05-foundry-api-requests.md](05-foundry-api-requests.md) style if Foundry must build it.
- This repo has 9 uncommitted config edits from before (Foundry TRACKER § 6): leave them alone.
