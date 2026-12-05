# Lunettiq iPad: experience model (Phase X, 2026-12-04)

Builds on the Gallery language (doc 10). Asked by Willem: Home should be the few core experiences as "moments" on a ground between the mauve reference and black; stats and management fall to a second side; finding a client is one centred, focused screen; a visit is a set of cards you build; frames are added by tapping a tag; the client can take their profile away by QR. "A beautiful game, then flip to a clean UI to manage the day."

## Two sides

| | Floor | Manage |
|---|---|---|
| For | Being with a client | Running the day |
| Feels like | Moments on light, one thing at a time, large type | Clean plates and lists, dense enough to work in |
| Ground | A dark mauve, ember and dusk-blue field, drifting slowly (28 s) | Flat graphite, no light |
| Cards | Frosted glass, plus **one lit card per screen**: the lead card (Home's Who's here?) carries a warm sand light with grain and a white pill. In a quiz the chosen answer turns solid white with ink text (no gradient). Everything else stays glass | Plates |
| Tabs | Home · Find · Frames | Today · Clients · Orders · Follow-ups · Approvals · Profile |

One tab bar. A pill on it flips sides (on the floor it carries the count of what's waiting on the desk). A route that lives on one side only pulls the bar to that side. Clients is on both: Find on the floor, the list in Manage.

## The ways a visit begins (Home)

1. **Who's here?** New and returning are one flow: one centred search (the keyboard is up when the screen opens). A name, phone or email finds them; if nobody matches, what was typed becomes the new person, in place ("Nice to meet {first}"), never a modal. A name is enough.
2. **Start with frames.** Goes to Frames. Walk the store, attach the person at the end.
3. **A pickup.** "Who's picking up?": the frames that are ready, as photo cards, searchable by name, frame or lens. Tap one to hand over.

The greeting is one quiet caption line; the cards are the page.

Also on Home, only when true: **Back to {name}** (a visit is open) and **Next** (the next appointment, one tap to start). Nothing else: no stats, no queues.

Other modalities considered: an appointment arriving (it is "someone we know" with a head start, so it is the Next strip, not a fifth card); a repair or adjustment (starts as a pickup-like card later if the store wants it); a second pair for a recent buyer (a suggestion inside the story, not a start).

## A visit is a deck you build

Each fact about the person is a card. Cards are added in any order, by either start, and the deck is the visit:

| Card | Holds | Exists today |
|---|---|---|
| Who | Name, language, contact | Quick client sheet, profile |
| Frames | Tray with love / maybe / no, by walking and tapping tags | Tray and verdicts (visit screen) |
| Lifestyle | Screens, driving, sport, sun → what to show next | Questionnaire (profile) |
| Prescription | Photo or values | D2 capture |
| Story | Past purchases, what they loved and didn't | History tab |
| Insurance | Plan, allowance, next eligible | D4b fields |
| Checkout | The deck's loved frames become the sale | D1 checkout sheet |

Missing cards show as quiet outlines ("Add prescription"), so the deck itself says what is left. The deck ends in a recap in the Wrapped spirit: the frames they loved, their fit, what's next, with a QR to take it home.

## Tap, don't scan

- **Frame tags (NFC).** Hold the iPad to the tag beside a frame: in a visit it joins the tray; outside one it opens the frame (and its lens options). Camera scan stays as the fallback.
- **Client QR.** A client's profile shows a QR that opens their own page (details, loved frames, receipt). The reverse, "share contact": the client scans a QR and fills in their own details, which land on the Who card.

## Frames, more than a grid

The same filtered catalogue, laid out three ways (chips beside the type filter):

- **Grid.** One card per family.
- **By shape / colour / material.** One row per value, each scrolling left to right, with its count. Rows come from the store's filter groups; where the store has no colour group, colours are read from the frame names and each row shows that colourway. (The demo store has no filter groups, so only "By colour" shows there.)
- **One at a time.** A large glass card per frame, flipped through left to right: number, photo, name, colours, price.

## Built in this pass

- Two sides with the flip, per-side ground, Manage · Today (the old Home's appointments, status, traffic, holds).
- Home as three glass moments plus Back-to and Next.
- Who's here?: one search for new and returning, keyboard up on open, add-in-place; here today and seen lately before typing.
- Pickup: frame photo cards (order SKU matched to the catalogue), search by name, frame or lens.
- Ground: wider colour pools with film grain; cards are frosted glass with a lit rim.
- Quizzes (Find their style, Lifestyle) are full-screen walk-throughs: one question at a time in display type, answers as large glass cards, the chosen one turns solid white and a single-answer step moves on by itself; progress segments at the top jump between steps; Back and Skip always there. One shared component, `src/features/quiz/StepThrough.tsx`. Once lifestyle has answers, the visit's Lifestyle step shows them as cards (question, answer); tapping one opens the walk-through on that question with Save on the foot.
- Sheets are nearly solid on a dark veil, no rules; choice rows are filled, not outlined. Toasts are solid pills at the foot, above the tab bar or keyboard.
- Frames: no price sorts (every frame is one price). Shape and colour rows lead the views; shape comes from the store's filters or the `frame_shape` metafield, colour from the filters or the frame names. Photos are shown whole, never cropped (wide close-ups were cut at both temples).
- Transitions: every stack and the tabs cross-fade (240 ms). Pages are see-through, so a slide showed two at once. Content rises in 420 ms.
- Frames: the three layouts above.

## Not built yet

| Piece | Needs |
|---|---|
| The deck (visit screen as cards, missing-card outlines, recap) | Design pass on the visit screen; no new API |
| Frames first, person later | Built: with no visit open, Frames and each frame page carry a guest tray (frames, Love / Maybe / No, name, phone, email, notes; kept on the iPad). It looks for matching clients as details are typed; "This is them" links the tray to that client, "Save as new client" creates one, and either way the tray becomes that client's visit at the Frames step. Not built: adding from the grid or the one-at-a-time card without opening the frame |
| Search by more | Client search is whatever Foundry's `/api/clients?q=` matches; pickup rows carry no phone or order number. Finding a person by a frame they own, and scanning a QR from an email, need Foundry work |
| Pickup hand-over | The card opens the existing order sheet; a hand-over flow (confirm → adjust → receipt) is not built |
| NFC frame tags | A native NFC module in the dev build, tags written with a frame id, and a decision on tag format |
| Client QR / share contact | Foundry routes for a client-facing page and a self-fill form (ask to the Foundry session) |
| Better frame filters | Shape, colour, size, fit for this face, in stock here; as chips, not a sheet. Shape rows need shape values on the store's frames in Foundry |
| Frames in a visit | Love / no from the one-at-a-time card, so walking the store builds the tray |
| Manage look | Still the dark plates. Open question: light and Foundry-like, or dark and neutral |
