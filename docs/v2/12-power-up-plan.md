# Power-up plan: inventory, client management, Rx (Dec 6)

The owner asked to "power up the iPad from a product inventory perspective, from a CRM client management perspective, from a rX flow perspective". This doc maps what the app does today, what Foundry already offers, and a ranked build list. Foundry changes the iPad needs are in [13-foundry-asks-power-up.md](13-foundry-asks-power-up.md).

Branch `claude/ipad-power-up-ca7f88`, cut from `feat/dec4-ipad-checkout` (48f9c11).

## What live Lunettiq has (read-only SQL, Dec 6)

- **Stock is real.** `inventory_levels` rows: Notre Dame 1,760 (560 with stock, 115 with one left), St Viateur 738 (300 with stock), the St Viateur basement 308. All are tied to inventory items and were refreshed Dec 5.
- **Transfers are used.** 7 `inventory_transfers`, all received. There are 7 holds.
- **The Rx pipeline is nearly empty.** 18 orders are `awaiting_rx` and 1 is cancelled. No labs, batches or approvals are set up on live.
- **CRM:** 2,070 duplicate candidates. 2 insurance profiles. 1 segment. No staff tasks.

## Today vs. what Foundry offers

### Product inventory

| Area | iPad today | Foundry has, unused by the iPad |
|---|---|---|
| Stock on frame cards | Low / Out chips from the storefront's `stockBucket` (all stores summed) | `GET /api/inventory?itemId=` gives one row per store (`available`, `protected`) |
| Stock per store | Only in the scanner, via `scan/resolve` | `GET /api/inventory/items/{id}` gives `locationLevels`, `sellable`, `inbound`, `pendingTransfers` and holds |
| Other colour / size | Colour and sun/optical switchers ignore stock (the storefront's `available` means "product active") | `GET /api/product-families/{id}/members` gives every colour, each with `itemId` and `inventoryOnHand` |
| Holds | Read-only list on Floor and on appointments. `useCreateProtection`, `useReleaseProtection` and `useExtendProtection` are unused | `POST /api/inventory/protections` with `reason: try_on_hold`, `referenceType: customer`, and `PUT` to release. **Needs manager** (`inventory:hold`) |
| Transfers | None | `GET /api/inventory/transfers`, `POST` a request, `POST …/receive`, `POST …/cancel`. **Needs manager** (`inventory:transfer`). There is no "shipped" step and the list takes no filters |

### Client management

| Area | iPad today | Foundry has, unused by the iPad |
|---|---|---|
| Purchase history | History only filters interactions that look like orders. `useClientOrders` is unused | `GET /api/clients/{id}/orders`: Foundry, Shopify and Square orders with number, status, total and date. No line items |
| Timeline | Interactions only | `GET /api/clients/{id}/timeline`: orders, interactions, try-ons, appointments, Rx and merges in one list |
| Follow-ups | Hot-lead queue, plus booking a follow-up appointment | `POST /api/admin/tasks` (`entityType: customer`), complete or snooze. The list can't filter by client |
| Duplicates | Checked only when a client is created | `GET /api/clients/duplicates` (live), `POST /api/clients/{id}/merge`. **Merge needs manager** |
| Links | Add only | `DELETE /api/client-links/{linkId}` |
| Loyalty | Hooks exist, nothing shows them | `GET /api/loyalty/credits/{id}` gives the balance and entries. The POST is likely broken (no project id) |
| Preferences | Saves through `PUT …/preferences` | **That PUT is a stub in Foundry: nothing is saved.** Foundry ask |

### Rx flow

| Area | iPad today | Foundry has, or the gap |
|---|---|---|
| Capture | Photo → AI read → staff check → saved, then attached to waiting orders | Works |
| Order pipeline | Six store stages, lateness, every staff transition, receiving check, timeline | `collect-payment`, `GET …/pdf` (lab sheet), batches and reconcile, `readiness` before asking for approval |
| Optician review | Claim, checklist, send back, reject, sign off with PIN | **Sign-off doesn't move the order.** It stays in `optician_review` until someone sends it to the lab |
| Pickup | Ready list, picked up | `POST /api/admin/dispense-events` (counselling, client acknowledged); `collect-payment` for the balance |
| Client's Rx orders | Not on the profile | The orders list can only filter by `labId`. The iPad can filter on the device (live has about 20) |
| Expiry | Badge only when status is `expired`, which never happens in practice | A nightly job marks a prescription expired 5 years after it was written. The iPad can work the date out itself |
| Verify Rx | Read-only list | `POST /api/admin/prescriptions/{id}/verify` (`rx:verify`) |

## Ranked build list (by staff value)

**A** = buildable now on Foundry as it is. **F** = needs a Foundry change first (see doc 13).

| # | Item | Area | Why staff care | Ready |
|---|---|---|---|---|
| P1 | **Stock in every store** on the frame page and in the tray: "2 here · 1 at St Viateur · 0 basement" | Inventory | The first question on the floor is "do you have it in my size or colour?" Today they leave the client to check | A |
| P2 | **Other colours with stock**: colour dots and the tray's colour switcher show "here / other store / none" | Inventory | Stops offering a colour that isn't in any store | A |
| P3 | **Purchase history on the profile**: past orders (number, date, total, source) | CRM | "What did you buy last time?" is the opener for returning clients | A |
| P4 | **The client's Rx orders on the profile**, with stage and lateness, opening the order sheet | Rx | Pickup and "where are my glasses?" calls start from the client, not the Orders tab | A |
| P5 | **Sign-off moves the order on**: after the optician signs, the order goes to Ready for lab (one tap, or automatic) | Rx | Today a signed order sits in review until someone notices | A |
| P6 | **Hand-over at pickup**: balance due (`collect-payment`), counselling and acknowledgement (`dispense-events`), then Picked up | Rx | Closes the loop and keeps the optician's dispensing record | A |
| P7 | **Rx expiry**: "Rx written 2023-04 · expires 2028-04" (5 years, as Foundry's job uses) and "expiring soon" within 60 days, on the profile and in the visit | Rx | A prompt to book an eye exam and update the Rx before ordering | A |
| P8 | **Follow-up tasks**: "Remind me" on the profile and after a visit; my tasks on Today | CRM | Client care that isn't a hot lead (a pair to adjust, a call back) | A (list filter F) |
| P9 | **Unified timeline** in the History tab | CRM | One place for everything that happened with a client | A |
| P10 | **Hold a frame** for a client from the frame page or tray; release it; the client's holds on the profile | Inventory | A "come back Saturday" hold today is a sticky note | F (editors can't hold) |
| P11 | **Ask another store for a frame** (transfer request); incoming transfers to receive | Inventory | Saves a phone call between stores | F (editors can't transfer) |
| P12 | **Merge duplicates** from the profile ("Possible duplicate of …") | CRM | 2,070 open candidates; split history confuses staff | A for managers |
| P13 | **Verify an Rx** (optician) from the Clinical tab | Rx | Today verifying happens only in the admin | A for opticians |
| P14 | Remove a family link; loyalty balance (read-only) | CRM | Small fixes | A |

Suggested order: P1 → P2 → P3 → P4 → P5 → P6 → P7, then P8–P9. P10–P11 once Foundry answers on roles.

## Rules for the build

- Small commits; each is checked on the iPad simulator against live Lunettiq with test clients ("Test Booking", "Willem Shepherd").
- No native dependencies. Discounts stay off. Never push or start an EAS build until the owner says.
- Anything Foundry must change goes in doc 13. Nothing is edited in the Foundry repo.
