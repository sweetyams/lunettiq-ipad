# Foundry asks: inventory, client management, Rx (Dec 6)

These come from the power-up plan ([12-power-up-plan.md](12-power-up-plan.md)). They were found by reading Foundry's routes (`src/app/(project)/api/**`) and have not been fixed here. Every route answers in the usual `{ data, error, meta }` envelope and takes the staff token.

## Needed for iPad features

| # | Ask | Blocks |
|---|---|---|
| F1 | **Let editors place and release try-on holds.** `POST /api/inventory/protections` and `PUT /{id}` need `inventory:hold` (manager). Allow editors when `reason` is `try_on_hold` and `referenceType` is `customer`, capped by an expiry (for example 7 days) | P10 Hold a frame |
| F2 | **Let editors request a transfer.** `POST /api/inventory/transfers` needs `inventory:transfer` (manager). Allow editors to create a `requested` transfer into their own store; receiving and cancelling can stay with managers. Also: filters on `GET /api/inventory/transfers` (`status`, `toLocationId`, `fromLocationId`, `itemId`), a route that sets `in_transit` (shipped), and a receive that checks source stock and runs in one transaction | P11 Ask another store |
| F3 | **Rx orders by client.** `GET /api/admin/rx-pipeline/orders` filters only by `labId`. Add `customerId` (canonical or raw), `state` and `storeId` | P4 (the iPad filters on the device until then) |
| F4 | **Tasks by client.** `GET /api/admin/tasks` takes `entityType` + `entityId`, and leaves out snoozed tasks unless asked | P8 follow-up tasks on the profile |
| F5 | **Order lines in purchase history.** `GET /api/clients/{id}/orders` returns no line items. Add frame title, colour, SKU and product id per line | P3 (shows totals only until then) |
| F6 | **Save preferences.** `PUT /api/clients/{id}/preferences` writes only an audit row; nothing is saved (TODO in code). The iPad's preferences sheet looks saved but isn't | Preferences sheet |
| F7 | **Sign-off moves the order.** `POST /api/admin/rx-approvals/{id}/sign-off` links the approval but leaves the order in `optician_review`. Either advance it to `ready_for_lab` there, or document that the client must call the transition (the iPad will do it until then) | P5 |
| F8 | **Search clients by phone.** `GET /api/clients?q=` matches email and names only; add phone (last 10 digits). A `tag` filter too | Client search |
| F9 | **Rx expiry date on the prescription row.** Foundry works out expiry (5 years) in a nightly job but returns no `expiresAt`. Return it, and make the 5 years a setting (some clinics write 1–2 years) | P7 (the iPad uses 5 years until then) |
| F10 | **Rx reminders send nothing.** The reminders job only logs `reminder_due` events | Awaiting-Rx reminders |
| F11 | **Duplicates for one client.** `GET /api/clients/duplicates` (the queue) returns the top 100 of ~1,500 pending pairs with no client filter. Add `clientId`, so a profile can list its own pending pairs and resolve them (`POST /api/inbox/candidates/{id}/resolve`) instead of re-running the contact check | P12 (the iPad runs the contact check until then) |
| F12 | **Say what verifying an Rx sends.** `POST /api/admin/prescriptions/{id}/verify` fires a Klaviyo event and an email flow to the client. Add a `notifyClient` flag (default off for in-store checks) or document it, so staff know before they tap | P13 |
| F13 | **Loyalty credit units and scope.** `GET /api/loyalty/credits/{id}` reads the platform ledger by `ownerId` only (no project), and `amount` has no stated unit (dollars or cents). Scope it to the project and document the unit; the iPad shows it as dollars | P14 store credit |

## Found while reading (security and correctness, for the Foundry owner)

- `PUT /api/clients/{id}/enrichment` passes the raw body into the update (mass assignment): a caller can overwrite `projectId` or `customerId`.
- `PUT /api/admin/prescriptions/{id}` has no validation and can set `status: verified`, so `rx:write` gets around `rx:verify`.
- `PUT /api/admin/rx-pipeline/orders/{id}` can set `state` directly, around the state machine and its permissions.
- Sending one order to the lab through `…/transition` skips the remote-approval gate; only batch dispatch checks it. The transition `credential` and the sign-off re-auth `token` only have to be non-empty.
- `POST /api/rx/capture` with `auth.type: public`: the captcha is a TODO, so anyone can create customers from an email. On the staff path `customerId` is not checked against the project (the Dec 4 branch fixed this; confirm it is live).
- `POST /api/rx/download-url` signs any key in the tenant bucket, and the caller picks the longer expiry with `isStaff`. `POST /api/rx/upload-url` puts the filename into the key unchecked.
- `POST /api/loyalty/credits/{id}`: no body validation, no project filter on read or write, and `project_id` is never set on insert.
- `GET /api/clients/{id}/preferences` lookups are not scoped to the project.
- `PUT /api/clients/{id}` doesn't validate fields and answers `{updated: true}` for an unknown id.
- `POST /api/admin/prescriptions/{id}/verify`: the verified and discrepancy emails read `customerEmail`, which doesn't exist, so they likely never send.
- `POST /api/inventory/{itemId}/flag` updates by id only (no project filter) and writes no audit row.
- The storefront siblings' `available` means "product active", not "in stock". Rename it, or add a real stock field.
- `GET /api/inventory` loads every inventory item of the tenant on each call, even with `itemId`. The iPad asks once per family (by the colours' shared SKU start) to keep that down; a family-level stock route (`GET /api/product-families/{id}/stock`) would be lighter.
- `POST /api/admin/dispense-events` needs an approved remote-approval request and its signer. Orders that never went through remote approval (all of live today) can't get a dispense record; the iPad notes the counselling on the order instead. Allow a dispense record keyed by the order alone.
- An Rx order stays `awaiting_rx` after the in-store checkout it was linked to is cancelled (Willem Shepherd, Dec 6: "The in-store checkout was cancelled"). Cancel the order with it, or flag it.
