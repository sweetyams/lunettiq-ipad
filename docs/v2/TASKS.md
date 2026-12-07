# V2 task tracker

Live status of the V2 plan. Task numbers and details are in [V2-PLAN.md](V2-PLAN.md) §5.
Updated with every commit. Branch: `feat/v2-s0-visit-persistence` (iPad), `feat/lunettiq-demo-today-seed` (Foundry).

**Legend:** ✅ done · 🔄 in progress · ⬜ not started · ⏸ blocked · ➡️ moved

## Sprint 0 · Foundations (Oct 19 – Oct 30)

| # | Task | Status | Notes |
|---|---|---|---|
| 0.1 | Restore server session creation | ✅ | `3aa7fe9`. Verified live: visit created on Foundry, ended with outcome |
| 0.2 | Persist try-ons (frames + verdicts) | ✅ | `3aa7fe9`, `38ca5f7`. Verified live: try-ons → hot lead created |
| 0.3 | Landscape first + brand + sign-in/lock | ✅ | `4370815`, `450a407`. Brand decision: keep live storefront tokens |
| 0.4 | i18n FR/EN | 🔄 | Client-facing screens, Floor, statuses, search, Clients, Schedule, visit spine. Next: profile tabs, Orders, Follow-ups, Review, sheets |
| 0.5 | Replace `Alert.alert`, remove "coming soon" | ➡️ | Moved into Phase D (D10) |
| 0.6 | Offline writes (session, try-ons, notes, holds) | 🔄 | `1e1efe8`: visit close outbox (End visit offline, resumable steps), notes queued via SyncEngine, sync pill. Left: holds, lifestyle questionnaire; airplane-mode check on device |
| 0.7 | Demo seed relative to today | ✅ | Foundry `dbc614302`, `5de9458c7` (not merged). Re-run before each demo |
| 0.8 | Five-tab structure (Floor, Clients, Orders, Follow-ups, Review) | ✅ | `35dc5df`. Orders = stage list (kanban is 3.1); Follow-ups = call queue (call card is 5.3); Review = inbox with claim/release (sign-off is 4.3) |

### Unplanned fixes found along the way (Sprint 0)

| Fix | Commit |
|---|---|
| App always thought it was offline (dead `httpstat.us` probe) | `b502d2f` |
| Visit screen froze the app; frames saved without a product id | `e0914fa` |
| Auto-lock setting had no screen (Profile → Store → Auto-lock) | `e0914fa` |
| Appointments without names/types/durations; week filter ignored | `ea6bef5` |
| Rx counts card empty, Rx Pipeline screen crashed on real data | `ea6bef5` |
| Unreadable status badges; Home not refreshing on return | `450a407` |
| iPad locked with Auto-lock = Never (relaunch lock; edge lock tab over content) | `5781ea0`, see CHANGELOG |

## Phase D · Design parity with the Builder (added Oct 16)

Spec and full screen audit: [02-design-parity.md](02-design-parity.md). *Builder chrome, Lunettiq content.* Runs before Sprint 1 so new screens are built on the kit.

| # | Task | Status | Notes |
|---|---|---|---|
| D0 | Found UI tokens, system font, touch type scale | ✅ | White surfaces, zinc hairlines, Found UI status colours, 14px floor, legacy class aliases. Elevation presets move to D1 (kit components) |
| D1 | Kit components + preview screen | ✅ | `src/ui/kit` (Badge, StatusDot, Button, Section, PageHeader, ListRow, StatRow, FilterChips, KeyValue, Tabs, Sheet, Field, ChoiceChips, VerdictPicker). Built during D4–D10; no separate preview screen |
| D2 | App shell (status pill, tab badges, session bar, lock) | ✅ | Done during D5/D9 (SessionBar, FloatingTabBar, PIN lock) |
| D3 | Floor (reference screen, review before going wide) | ✅ | Walk-in primary (D11) |
| D4 | Clients: list, profile + tabs, new client, profile sheets | ✅ | `D4.1`–`D4.4` done. New client is blocked on Foundry (no create endpoint; see handoff §"Missing / mismatched client endpoints") |
| D5 | Visit: workspace, fitting, handed mode, end visit | ✅ | Rebuilt on the kit; handed-mode exit now PIN-gated. To verify on device: double-tap exit → PIN, End visit sheet |
| D6 | Schedule + appointment sheets | ✅ | Today / Week / Staff + detail inspector, one-page booking, reschedule, real walk-in. Foundry: roster + holds filters (handoff) |
| D7 | Products + configurator | ✅ | Frames tab restored; catalogue, detail, scanner, configurator, order summary on the kit. Orders now reach Foundry (customerId + configuration) |
| D8 | Orders, Follow-ups, Review | ✅ | Kit: PageHeader, FilterChips, Section, ListRow, Badge. Follow-ups grouped Call today / In the sequence; Review anomalies as danger badges, Claim next as the primary |
| D9 | Profile, settings, auth, store picker, side paths | ✅ | Profile + Settings merged; sign-in email-code flow real; store picker errors shown; tab avatar fixed. Side paths (Second Sight, Custom Design) left unlinked for V3/V4 |
| D10 | States, toasts, confirmations; remove all `Alert.alert` | ✅ | Kit Loading / Empty / Error (plain-language errors by status), Builder toasts; no native Alerts outside parked side paths (audit-enforced) |
| D11 | Enforcement + visual QA | ✅ | `docs/v2/qa/` (16 screens + findings). Audit fails on native Alert and `color-*` classes. Device checks left: handed exit → PIN, End visit, one real order |

Baseline (Oct 16): 288 grey fills · 305 hex colours · 266 sub-14px text · 85 brand-blue buttons · 79 non-existent classes · 30 `Alert.alert` · 10 left-edge status bars · no custom font loaded.

## Phase O · Orientation, screen sizes and keyboard (added Oct 20)

0.3 locked the app to landscape and every layout assumes a 13" iPad (fixed 640/880 pt sheets, 784 pt sheet height, 440 pt list column). On an 11" iPad the keyboard leaves room for one search result; portrait isn't possible. Goal: usable in both orientations on 11" and 13", and search that stays readable with the keyboard up.

| # | Task | Status | Notes |
|---|---|---|---|
| O1 | Unlock orientation; `useLayout` (portrait/landscape, compact/regular/wide) + `useKeyboard` hooks | ✅ | `d1eefaf`. Dev client rebuilt; app launches in portrait on 11". `app.config.js` change uncommitted (shares the file with the encryption flag) |
| O2 | Sheets fit the screen and the keyboard | ✅ | `d1eefaf` | Width = min(640/880, screen − 32); height = space above the keyboard; compact header while typing |
| O3 | One client search pattern | ✅ | `d1eefaf`. ClientSearch in Walk-in, Link client, booking; Clients list keyboard-aware. Needs an on-device keyboard check | Field pinned top, results fill to the keyboard, Return picks the top result, drag dismisses. Clients, Walk-in, Link client, Book appointment, Frames |
| O4 | Screens reflow in portrait / 11" | 🔄 | Done: Clients, Schedule, Week, profile, visit, Floor, New client, Frames, scanner, sign-in. Orders/Profile done (`b10a103`). Left: on-device check | Two-pane screens (Clients, Schedule, profile, visit, Frames detail) stack or narrow; Floor columns; tab bar |
| O5 | QA in 4 setups + TestFlight build 4 | 🔄 | Build 4 submitted Oct 20 (Phase O, Foundry wiring, FR Floor). Build 5 submitted Nov 24 (gap checklist, f6f1af0). Device check pending | 11"/13" × portrait/landscape screenshots in `docs/v2/qa/orientation/` |

## Phase G · Gap checklist (added Nov 24)

From the review with Ben, Seren and the optician. Plan and validity check: [06-gap-checklist-plan.md](06-gap-checklist-plan.md). Foundry asks: [05-foundry-api-requests.md](05-foundry-api-requests.md).

| # | Task | Status | Notes |
|---|---|---|---|
| G1 | Floor funnel, Today's status (late orders), store traffic, New client everywhere | ✅ | Needs Seren's click-through for final arrangement |
| G2 | Walk-in: new client / start without details, guest profiles, "send you your choices" | ✅ | Guest = `draft-profile` until Foundry allows draft customers |
| G3 | Visit: tray sheet (variants, features, Rx note), style finder, client presentation, messages, second-pair prompt, sun path | ✅ | Style rules and Rx thresholds to confirm |
| G4 | Profile: measurements template, handoff, frame collection | ✅ | On `customFields` until Foundry tables |
| G5 | Orders: store stages, lead-time flags, tracker table, detail with Rx photo, approval request, lab confirmed, receiving check, redo/delay, messages | ✅ | Not yet exercised against lunettiq-demo |
| G6 | Follow-ups: no discounts, context card, one Follow up button, call log | ✅ | Foundry `discountsEnabled` switch needed |
| G7 | Review → Approvals; configurator steps all reachable | ✅ | |
| G8 | Phase 3 (Foundry-dependent): server-sent messages, Rx reminders, emailed Rx matching, receipts at close, approval notification | ⬜ | Foundry doc §0, §3, §5, §8 |

## Phase L · Dec 4 call, lane D (added Dec 4)

Brief: [07-dec4-call.md](07-dec4-call.md). Foundry asks: [08-foundry-requests-dec4.md](08-foundry-requests-dec4.md). Branch `feat/dec4-ipad-checkout`. Pilot: one iPad per store, Jan/Feb 2027, Square as fallback.

| # | Task | Status | Notes |
|---|---|---|---|
| D1 | Checkout from the iPad: visit cart → Foundry sale → QR / link on the client's phone | 🔄 | Built on Foundry's routes (`POST /api/clients/{id}/checkout` + poll / Square payment / cancel, Idempotency-Key, flow answers as `configData`). ⏸ Foundry branch `claude/ipad-dec4-api-8247f2` not merged; not yet run against a dev server on it. Added 2026-12-04: Email / Text the pay link from the QR screen (`POST …/checkout/{orderId}/send`, asked of the Foundry session, not built there yet; until then, or with no SMS provider, the sheet falls back to the iPad share sheet). Order summary lists options that come only as price lines. Fixed 2026-12-06: a frame picked in a visit keeps its Shopify variant (Show QR / Paid on Square were muted without it); an empty cart says what to do; insurance is marked optional. Demo store answers 403 on the pay link (its Shopify write policy). Run on live 2026-12-06: for a client with no Shopify customer the whole flow works (order, draft #D123, QR, waiting, Cancel link voids the draft). The QR was white on white (kit text colour); it is now always black on white. For a client linked to a Shopify customer, Foundry answers 502 DRAFT_ORDER_FAILED with Shopify's "Record is invalid": the iPad route sends `purchasingEntity` with `email` and an address-less pick-up `shippingLine`, where the website's checkout sends `useCustomerDefaultAddress` and neither. Fixed in Foundry (wearepencilz/Foundry#379, live); re-run on live for the linked client: draft #D124, QR, cancelled |
| D2 | Rx photo during the visit, saved to the client | 🔄 | Photo uploads with its content type; in a visit the prescription links the visit's Rx orders (no email) and rides on the checkout lines. Fixed 2026-12-06: the photo now reaches the AI reader (`/api/rx/scan`) and fills the form, checked on demo; fitting photo uploads had the same fault. Foundry ask: `/api/rx/upload-url` answers 500 on demo. ⏸ same Foundry branch (real R2 signer) |
| D3 | Receipts for iPad sales: send now, later date, print | 🔄 | Offered once the sale is paid (Foundry refuses before). ⏸ same Foundry branch |
| D4b | Insurance on the profile: renewal month, 1/2-year cycle, coverage | ✅ | Writes Foundry's agreed fields: `annualAllowance` = coverage cents, `renewalDate`, `renewalCycleYears`. Last claim kept in notes until Foundry agrees a field. Saving needs `org:multi_pair:insurance`, which editors have (owner: "Yes, editors"; marketing branch `claude/lunettiq-mkt-dec4-50c06e`). Open: saving with the multi-pair module off |
| D5 | Visit fixes from Willem's run, 2026-12-06 | ✅ | Every tray frame (rail and review) can open lenses, swap to or add its sun / optical version, and be removed. Colours: tap to add, hold to switch. Similar frames are suggested under the review. Maybe can be ordered, and the quote shows Maybes unticked. The quote shows the frame's picture, says whether it is sun or optical, and no longer bands the "No prescription" row. "They changed their mind" undoes no photos. Lifestyle and style questions are worded for the customer, and closing part-way saves what was answered. Send goes out from the store (email / text) through `POST /api/clients/{id}/messages`; ⏸ Foundry has no such route yet, so until it does the iPad falls back to Mail / Messages. The pay link has no copy / share fallback any more. Subscription version: no subscription product exists in the catalogue, so it is not offered |
| D6 | Nav fixes, 2026-12-06 | ✅ | Search pressed twice could land on an ended visit's "No visit in progress" screen and Back to Floor left it stuck there; with no visit going, Clients now always opens on the list, and that screen offers the profile or the list. Schedule is a tab on the Manage side, after Today |
| D7 | Store lens flows on Lunettiq live, 2026-12-06 | ✅ | In Foundry admin, "iPad · Optical" (`8f47a827…`) and "iPad · Sunglasses" (`874b6a0a…`) are published copies of the website's Optical and Sunglasses flows. Every prescription lens can be picked (the website shows them as coming soon), there is no Book Appointment / Learn more / text block, and Sunglasses gains Lens Thickness (1.50 / 1.61 +$60 / 1.67 +$100). Prices are the website's. The copies have no product rules, so the website never shows them; the iPad loads the copy by ID after resolving (`src/api/storeFlows.ts`) and falls back to the website flow if a copy is missing. Checked on the simulator: GANDY optical $250 + Progressive Premium = $525; sun shows Type → Thickness → Finish. Left as on the website: two "Blue Light" enhancements (+$10, +$75). "Standard 1.50" on Sunglasses has no French label yet |
| D7 | Payment link for store-flow lines, 2026-12-06 | ✅ | "Couldn't make the payment link: someone else updated this" was Foundry refusing the line (409 `FLOW_NOT_ALLOWED`): checkout only prices a flow that applies to the product, and the store copies have no product rules. The iPad now sends each store-copy line as the website flow it came from, choice by choice (same label and place; live codes are null) (`src/api/storeFlowCheckout.ts`, tested on the live snapshots). Prices match on every choice. A Foundry 409 now shows Foundry's own words instead of "someone else updated this". Checked on live: GANDY sun + Anti-Fatigue made order #D125 at $340, link then cancelled. **Gap:** the Sunglasses copy's Material step is not on the website flow. Standard 1.50 is left off the order; Thin/Ultra-Thin on sun are refused with a message (Square still works). Lasting fix: Foundry accepts a store copy at checkout, or Material is added to the website Sunglasses flow |
| D7 | No swipe-back in a visit, 2026-12-06 | ✅ | Dragging across the visit (between the frames and the tray) started the full-screen back swipe and showed half the profile underneath. The visit and fitting screens no longer swipe back; they are left with their own buttons |
| D7 | Tray as a right-hand sidebar, 2026-12-06 (owner) | ✅ | The tray is no longer part of the Frames step. While a visit is open, a slim tab on the right edge of every screen shows the count and the last frames; tapping it slides the tray in over the page (`src/features/tray/TraySidebar.tsx`, mounted in the app layout). Each frame is a quiet row (photo, name, price, ♥ ? × reaction); tapping a row opens its card: photo, kind, reaction, colour dots (tap adds, hold switches), one primary "Choose lenses", then Order now · other version (switch, or + Add) · Similar frames · Fitting photo · Take out. **Present** lives at the top of the tray. **Similar frames** opens a grid to browse; a tap puts a frame in the tray (tap again to take it back). "Quote · n to order" at the bottom goes to the Quote step. The visit header keeps to one line (Tray button and Present icon gone; End visit no longer wraps). The tray closes and hides when the iPad locks, and during fitting. The free-upgrade prompt (second pair) now shows as soon as the tray holds two frames they haven't said no to, not only two loved. Checked on the iPad mini simulator |
| D7 | Owner notes (PDF), Dec 6: Home and step order | ✅ | **Home:** the people counter sits top right (tap + per walk-in, hold to take one back; visits started count as helped). "Search clients · Booked today · Someone new" are real buttons; Someone new opens the new-client sheet and starts the visit. A fourth card, **Ask a few questions**, starts a visit (guest name, renamed later) that opens on the Lifestyle questions. Two cards per row on a narrow iPad, three on a wide one. **Visit order:** Welcome → Lifestyle → Frames → File → Quote → Close (`src/features/visit/steps.ts`) |
| D7 | Owner notes (PDF), Dec 6: upsells and picks | ✅ | **Worth offering** cards on Welcome (from why they came in, and a returning client's saved answers) and on Lifestyle as soon as the answers are in (`src/features/visit/advice.ts`, tested): glasses + sunglasses → two pairs, blue light on the everyday pair when they're on screens, free lens upgrade on the second; long screen days → Blue Light / Anti-Fatigue; driving or glare → anti-reflective / polarized; outdoors or outdoor sport → a sun pair or light-reactive; sport → a frame that stays put; reading/crafts → near vision; contacts → a backup pair; first pair → fit and adaptation. **Picked for them:** once the questions are answered, Foundry's top 3 suggestions go into the tray on their own, marked "Picked for them"; they reach Foundry as tried only once they get a reaction, and don't count as tried in the header. Fixed on the way: suggestions are matched by handle (Foundry names them by its own id, which the catalogue list doesn't carry), so "suggested first" on the Frames step works again |
| D7 | Owner notes (PDF), Dec 6: lens guide and measurement checks | ✅ | **Lens guide** (`src/features/visit/LensGuide.tsx`), opened from the Quote step and the lens picker: lens edge thickness in 1.50 / 1.61 / 1.67 / 1.74 for their own prescription (`lensMath.ts`, tested); tints (polarized vs a plain sun tint on a glare scene, clear → light indoor tint → sun, grey / brown / green); progressive zones; blue light, anti-fatigue, anti-reflective, light-reactive. **Measurement checks** (`measurementWarnings`, tested): uneven mono PD (e.g. 30 / 21) or heights (> 2 mm apart), one eye missing, mono PD not adding up to the total, no PD at all once glasses are being ordered. Shown as they type in Measurements and on the File step; warnings never block saving. **Home fits on one screen:** no scrolling; the four cards share the height left (two rows of two on a narrow iPad, the lead and three across on a wide one); the open visit is a slim bar; short cards tighten |
| D4 | Design pass | 🔄 | Direction set by Willem Dec 4: glass, gradients, museum-calm (Pinterest board + Foundry sidebar). See Phase R |

## Phase R · Glass redesign (added Dec 4)

Rules and references: [09-redesign-glass.md](09-redesign-glass.md). Surfaces only; flows and content unchanged.

| # | Task | Status | Notes |
|---|---|---|---|
| R1 | Backdrop: pale drifting colour pools behind every screen | ✅ | Navigators made transparent so it shows; still with Reduce Motion |
| R2 | Glass pane primitive | ✅ | Blur + warm white; solid + hairline with Reduce Transparency |
| R3 | Tab screens as white cards on the backdrop | ✅ | 12 pt gap, 28 pt corners. Not yet seen signed in on device |
| R4 | Tab bar on glass, gliding white tile | ✅ | Not yet seen signed in on device |
| R5 | Sheets on glass, warm veil | ✅ | Not yet seen signed in on device |
| R6 | Display type lighter; headers on the card | ✅ | |
| R6b | Sign-in on the backdrop, form on glass | ✅ | Checked on the 13" simulator, both orientations |
| R8 | Glass through the signed-in app: no white page card, see-through pages, frosted panels with a white rim, pill buttons, gallery-size titles, Today's tiles, glass client list | ✅ | Seen signed in on the 13" simulator: Today, Clients, Orders. Visit, profile, catalogue not yet checked |
| R9 | Dark glass: two-colour gradient (ink blue → cognac), white text, glass cards at 9% white, white primary actions; larger corners (32–36); Today hero as a stacked card with three slim tiles; content rises in on mount, cards sink on press (Reduce Motion respected) | ✅ | Today and the Walk-in sheet seen on the 13" simulator. Other screens follow the tokens, not yet looked at one by one (product photos on white, visit, profile, login) |
| G | Gallery design language (doc 10), replaces R8/R9: one warm graphite room with one light; borderless plates (r28), no rules between rows; Today asks "Who's walking in?" on an aura card with answer pills; headline mixes light/medium weights; glass only for tab bar, chips, sheets; sentence-case eyebrows; frames as gallery pieces with glass chips; soft red danger buttons, green switches | ✅ | Seen on the 13" simulator: Today, Clients, client profile, Frames, Orders, Follow-ups, Approvals, Profile. Not looked at: sign-in (needs signing out), Schedule, a full visit and checkout sheet |
| X1 | Experience model (doc 11): two sides, Floor (Home · Find · Frames) and Manage (Today · Clients · Orders · Follow-ups · Approvals · Profile), with a flip on the tab bar and a ground per side; Home is three glass moments (Who's here?, Start with frames, A pickup) plus Back-to and Next; Who's here? is one search for new and returning with add-in-place; Pickup shows the ready frames; cross-fade transitions; solid sheets and toasts; light is in the ground (drifting), cards are glass; Frames has Grid, By colour / shape rows and One at a time | ✅ | Seen on the 13" simulator: Home, Who's here? (search, add new, start visit), Frames, lens sheet, toast, Manage · Today. Not seen: Pickup screen, the on-screen keyboard (simulator had a hardware keyboard), French |
| X1b | One lit lead card on Home (sand light, grain, white search pill); style finder and lifestyle questionnaire as full-screen one-question walk-throughs with card answers | ✅ | Seen on the 13" simulator: Home, all five style steps and apply, lifestyle step 1. Not seen: lifestyle save, landscape, French |
| X1c | Guest tray: frames and a person's details collected with no visit open, then saved as a new client or linked to an existing one (live match check while typing); visit Back / Next moved clear of the tab bar and home bar; white selected quiz cards; lifestyle answers reviewable and fixable in place | ✅ | Tests pass (198). Seen on the simulator: Back / End visit level with the tab bar. Not seen: the guest tray sheet, save and link (the owner was using the simulator) |
| X2 | Visit as a deck of cards with a recap; one-tap frames-first; pickup hand-over; NFC frame tags; client QR and share contact; frame filter chips | ⬜ | See doc 11 "Not built yet"; NFC and QR need native / Foundry work |
| X3 | Dec 5 review batch: one dialog (top of the screen, full width, room for the keyboard); booking opens in place and shows open times per day; prescription card reads a photo; one client search look; camera fills its box, one shot per tap; client review fits a small iPad and has "I'm done"; tray photos fill their box, colour chips show the frame in that colour | ✅ | Seen on the iPad mini simulator (iOS 18.4). Camera not testable in a simulator: check on a device |
| X4 | Real Liquid Glass: `GlassPane` draws Apple's glass (`expo-glass-effect`, already linked) on iOS 26+, blur + tint + rim before that; tab bar and chips built on it | ✅ | Seen on the iOS 26.4 simulator (home, find, frames, client, booking dialog, PIN pad, tab bar). Rule: nothing above a pane may animate opacity on iOS 26, or the glass does not draw (tabs, `Rise`, `Sheet`, walkthrough slide in instead of fading). Not seen yet: an open visit, a real device |
| G5 | Photography in place of auras | ⬜ | Needs store / frame images from the owner |
| R7 | Visit, profile, catalogue polish | ⬜ | After G; Yann's frames refine |

## Phase P · Power-up: inventory, clients, Rx (added Dec 6)

Plan and map: [12-power-up-plan.md](12-power-up-plan.md). Foundry asks: [13-foundry-asks-power-up.md](13-foundry-asks-power-up.md). Branch `claude/ipad-power-up-ca7f88`.

| # | Task | Status | Notes |
|---|---|---|---|
| P0 | Map today vs. Foundry, ranked plan, Foundry asks | ✅ | Docs 12 and 13 |
| P1 | Stock in every store on frame page and tray | ✅ | Checked on live (FORME Yellow: 4 here · 6 Notre Dame · 5 basement). Frame → family members → `GET /api/inventory?q=<SKU start>&fields=names` |
| P2 | Other colours show where they're in stock | ✅ | Colour dots marked (here / other store / none) on live; tray chips say it in words |
| P3 | Purchase history on the profile | ✅ | Staff only. Checked on live (Willem Shepherd: #1040, cancelled #D124 left out of the total). Lines wait on F5 |
| P4 | Client's Rx orders on the profile | ✅ | Checked on live (both test clients); a row opens the order sheet. Filtered on the device until F3 |
| P5 | Sign-off moves the order to Ready for lab | ✅ | Transition with the permit Foundry recorded at signing. Not run on live: no approvals there |
| P6 | Pickup hand-over: balance, counselling, picked up | ✅ | Records the balance taken at the till (charges nothing), the dispense record when the order has an approved review, then Picked up. Not run on live: no order ready for pickup |
| P7 | Rx expiry and "expiring soon" | ✅ | 5 years from the exam, soon within 60 days; profile, Clinical, quote. Unit tested; live has no dated Rx |
| P8 | Follow-up tasks | ✅ | Staff only, on the profile: open follow-ups (overdue, today, snoozed), done or snoozed in one tap, add one for yourself (Foundry reminds at 9am). Add, snooze and done checked on live with Willem Shepherd; the test task is completed. Filtered on the device until F4 |
| P9 | Unified timeline in History | ✅ | Foundry orders, Rx orders, appointments, frames tried or saved, and merges join History, from `GET /api/clients/{id}/timeline`. Checked on live (Willem Shepherd: 2 Rx orders, #D124 Cancelled, #1040, frames tried on) |
| P10 | Hold a frame for a client | ⏸ | F1: editors can't hold |
| P11 | Ask another store for a frame | ⏸ | F2: editors can't transfer |
| P12 | Merge duplicates (managers) | ✅ | "Possible duplicates" on Overview (`org:dedup:merge`), from the contact check minus the client itself; merge sheet picks the record to keep, warns it can't be undone, opens the kept record. Sheet checked on live (Willem Shepherd has 2); no merge run |
| P13 | Verify an Rx (opticians) | ✅ | "Check" on each unverified Rx (`org:rx:verify`): matches, or discrepancy with a note. Not run on live (it can email the client); no test client has an Rx, so the button is typechecked only |
| P14 | Remove a link; loyalty balance | ✅ | "Remove" on linked clients with a confirm sheet, checked on live (linked and unlinked the two test clients). Read-only store credit on Relationships (`org:loyalty:read`). The permission fallback was missing `org:client_links:write` and `org:dedup:merge` |

## Waiting on Foundry

See [01-foundry-handoff-hot-leads.md](01-foundry-handoff-hot-leads.md).

| Item | Status |
|---|---|
| Hot leads, shell customers, Rx/holds filters, create client, duplicates, roster, Rx validation, client links, staff attribution, end-visit fields, appointment names, Rx paging, scan ids | 🔄 Built on Foundry branch `fix/ipad-v2-api-gaps` (15 commits, not merged). Review prompt: [04-foundry-review-prompt.md](04-foundry-review-prompt.md) |
| Demo lens configurator flow | ⏸ Your call: copy from production or hand-build |
| Merge `feat/lunettiq-demo-today-seed` | ⏸ Your review |

## Sprint 1 · Visit spine (Nov 2 – Nov 13)

| # | Task | Status |
|---|---|---|
| 1.1 | Visit shell (step rail, resumable) | ✅ | `3a8d1cc`. Welcome/File/Lifestyle/Frames/Quote/Close, persisted step + purposes, EN/FR |
| 1.2 | Quick-build file < 60 s | ⬜ |
| 1.3 | Rx capture + OCR | ⬜ |
| 1.4 | Lifestyle in handed mode | ⬜ |
| 1.5 | Frames: in-stock stylist, barcode, add to fitting | ⬜ |
| 1.6 | Shortlist = hold | ⬜ |

## Sprint 2 · Quote and close (Nov 16 – Nov 27)

| # | Task | Status |
|---|---|---|
| 2.1 | Quote builder (TPS/TVQ, insurance, loyalty) | 🟡 Dec 5: lenses on every loved frame, apply to all, one prescription, cost breakdown, straight to checkout. Taxes still come from checkout; order create waits on Foundry (08 §D5.3) |
| 2.2 | Multi-pair bundle in the quote | ⬜ |
| 2.3 | Close: Bought (Square deposit recorded) | ⬜ |
| 2.4 | Close: Bought, no Rx (Awaiting Rx + OD link SMS) | ⬜ |
| 2.5 | Close: No sale → hot lead | ✅ (via 0.1/0.2) |
| 2.6 | Receipts at close (send / schedule / print) | ⬜ |
| 3.1 | Orders kanban | ⬜ |
| D5 | Dec 5 (owner): floating glass filter bar on Frames · tray "Attach to a client" · client photos from tray row, frame page and profile, with Front / 45° / moment poses per frame | ✅ on the iPad; upload + AI portrait and iPad-only flows are Foundry asks (08 §D5) |
| D6 | Dec 5 (owner): one blue, the brand's (scale `blue` / `ink` in `src/ui/glass/tokens.ts`); navy glass for the filter bar, main menu and dialogs · a manager can delete a client (Edit contact → Delete client, files Foundry's `POST /api/admin/consent/deletion`) | ✅ on the iPad; the delete request itself not run (the simulator is on the live store) |
| D7 | Dec 5 (owner): By colour (and a colour filter) shows each frame in that colour · frame photos fill a 4:5 tile everywhere (cards, rows, tray) · frame page rebuilt: one scrolling page, photo swiped through beside the name, colour dots and size, details in columns · colours are swatch dots · More like this in rows (similar shapes, same colour, same material, similar size) | ✅ checked on the iPad mini, upright and landscape |

## Later sprints

S3 orders detail + remote approval (3.2–3.6, 4.1–4.5) · S4 Follow-ups (5.1–5.4) · S5 insights + OD referrals (6.1–6.4) · WS7 compliance runs throughout. Details in [V2-PLAN.md](V2-PLAN.md).
