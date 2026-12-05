# Foundry API requests from the Dec 4 call (lane D)

**From:** iPad team · **To:** Foundry support session (`/Users/yann/Development/Foundry/foundry`, checked against `origin/main` `0a8a51b0f`)
**Date:** 2026-12-04 · **Context:** [07-dec4-call.md](07-dec4-call.md) · earlier asks: [05-foundry-api-requests.md](05-foundry-api-requests.md)
**Routes** are under `src/app/(project)/api/**`. Responses are `{data, error, meta}`. `LIB` = `src/lib`.

**Priority:** **P1** = blocks a January pilot task (D1–D3, D4b) · **P2** = the task works without it but worse · **P3** = later.

---

## D1 · Checkout from the iPad (QR / link on the client's phone)

### What exists

| Piece | Where | Why it doesn't fit as is |
|---|---|---|
| `POST /api/storefront/configured-checkout` → `{invoiceUrl, draftOrderId}` | `api/storefront/configured-checkout/route.ts:91` | Public auth; the customer comes only from the Shopify customer session, so staff can't name the client. Writes an `orders` row with no `order_items` (receipts then refuse it) and doesn't return the order id. Its pricing and draft-order code is what we need though |
| `POST /api/orders/discussion` → `/items` → `/send-to-customer` → `{invoiceUrl, reviewUrl, shopifyDraftId}` | `LIB/modules/ordering/staff-discuss.ts:134`, `api/orders/[id]/send-to-customer/route.ts:338` | Staff auth and real `order_items`, but built for catering (`orderType: catering|cake|menu|combined`), staff send their own `unitPrice`, no lens configuration |
| Webhook `orders/create|updated` links the paid Shopify order to the local order by draft id, sets `paymentStatus: 'paid'` | `LIB/shopify/webhook-handlers/orders.ts` | Good. For configured orders it also **creates `rx_orders`** (`source: 'online'`): for an iPad sale the rx orders already exist, so this would duplicate them |
| `GET /api/orders/{id}` (`org:orders:read`) | | Polling `paymentStatus` works |
| `POST /api/admin/rx-pipeline/orders` | `LIB/modules/rx-operations/handlers.ts:61` | No `sourceOrderId` input, so an rx order can't point at its sale. Possible bug: schema has no `canonicalCustomerId` but the column is NOT NULL |

### Ask

**D1.1 (P1) · Visit cart → payable link.** `POST /api/admin/checkout/in-store` (staff, `org:orders:write`).

```jsonc
// request
{
  "customerId": "uuid",
  "locationId": "uuid",              // store the sale belongs to
  "tryonSessionId": "uuid?",         // the visit
  "rxOrderIds": ["uuid"],            // rx orders created in this visit; linked to the sale
  "items": [{
    "variantId": "gid or numeric",   // frame variant
    "quantity": 1,
    "rxOrderId": "uuid?",            // which rx order this line pays for
    "attributes": [{"key":"_lensType","value":"progressive"}],   // configurator cart attributes, as sent to the storefront today
    "addonLines": [{"variantId":"…","quantity":1,"attributes":[…]}]
  }],
  "locale": "fr|en",
  "send": null | {"channel":"sms|email"}  // optional: also text/email the link (iPad shows a QR either way)
}
// response 201
{ "orderId":"uuid", "orderNumber":"#1234", "invoiceUrl":"https://…", "draftOrderId":"…",
  "subtotalCents":0, "taxCents":0, "totalCents":0, "currency":"CAD" }
```

- Foundry prices every line (same as configured-checkout); the iPad's prices are display only.
- `orders` row: `source: 'in_store'`, `metadata.{locationId, staffId, tryonSessionId}`, **with `order_items`** (receipts need them, D3).
- Set `rx_orders.sourceOrderId = orderId` for each `rxOrderIds` entry, and make the paid webhook **skip creating rx orders** for `source: 'in_store'`.
- Discounts off: no `code`/`points` input.

**D1.2 (P1) · Payment status.** `GET /api/orders/{id}` is enough if it returns `paymentStatus`, `paidAt`, `totalCents`, `invoiceUrl` for staff with `org:orders:read`. The iPad polls every 3 s while the QR is on screen. On paid, also write `rx_orders.depositCents` / paid flag for the linked rx orders (doc 05 §2 "Paid flag").

**D1.3 (P1) · Square fallback.** `POST /api/orders/{id}/record-payment {method: 'square', amountCents, reference}` (staff) → marks the order paid outside Shopify, voids the draft invoice, writes the same rx-order deposit. Without it the iPad falls back to `POST /api/admin/rx-pipeline/orders/{id}/collect-payment` per rx order and the sale stays "unpaid".

**D1.4 (P2) · Cancel a link.** `POST /api/orders/{id}/cancel-checkout` → voids the Shopify draft (client changed their mind, or cart edited and a new link made).

**D1.5 (P2) · Fix rx order create** if `canonicalCustomerId` NOT NULL really breaks inserts (fill it from `customerId`). Same pattern as doc 05 §10.6.

## D2 · Rx photo during the visit

### What exists

- `POST /api/rx/scan` (multipart `image`, staff `org:rx:write`) → OCR values. **Doesn't store the image.** The iPad uses it today.
- `POST /api/rx/capture` with `auth.type: 'staff'`, `customerId`, optional `rxOrderId`, `submission.fileKey` (an R2 key) → `{prescriptionId, rxOrderAdvanced}`. The iPad uses it today, without `fileKey`.
- `POST /api/rx/upload-url {customerId, filename}` → `{url, key}`. **The presigner is a stub** (`LIB/modules/r2/client.ts:26`): unsigned URL, a PUT won't authenticate. Insurance receipts sign properly (`insurance-receipts/storage.ts`).
- Walk-in QR page `/{locale}/rx/submit-public`: not tied to a customer or visit; OCR refused for public visitors; captcha/rate limit TODO.

### Ask

**D2.1 (P1) · Real presigned PUT** for `/api/rx/upload-url` (reuse the receipts signer). The iPad will: upload-url → PUT the JPEG → scan → capture with `submission.fileKey = key`.

**D2.2 (P1) · Capture without `rxOrderId` attaches to `awaiting_rx` orders.** Today it only advances the order passed in. Doc 05 §3 asked to confirm; it doesn't. Either attach to every `awaiting_rx` order of the customer (no Rx yet), or return them as `candidates` so the iPad asks.

**D2.3 (P2) · Photo-only save.** Allow `capture` with `fileKey` and all values null (`source: 'photo_only'`, status `unverified`) when the paper is hard to read; the optician fills values later. Today every value key is required.

**D2.4 (P2) · Signed read URL for the photo** on `GET /api/clients/{id}/prescriptions` rows (`fileUrl`, 1 h), so the profile and the optician review can show it.

**D2.5 (P2) · Client's-phone upload tied to a visit.** `POST /api/rx/upload-link {customerId, tryonSessionId?}` → `{url, expiresAt}` (signed token, 24 h) opening the existing submit page pre-bound to that customer, OCR allowed with the token. The iPad shows it as a QR when the client has the Rx photo on their phone.

**D2.6 (P3) · Don't email "Rx received" on staff capture** in the store (the client is standing there), or make it a flag `notifyCustomer: false`.

## D3 · Receipts for iPad sales

### What exists

- `insurance_receipts`, keyed on `orders.id`, one per order. Create `POST /api/admin/orders/{orderId}/receipt {receiptDate?, deliveryMode, sendImmediately, scheduledDate?, scheduleReason?, scheduleNote?}` (needs `order_items`).
- `GET /api/admin/receipts?orderId=|customerId=`, `GET …/{id}` (has `signedPdfUrl`, 1 h), `POST …/{id}/send {resend?}`, `…/schedule {date, reason, note?}`, `…/cancel-schedule {reason}`, `…/regenerate {reason}`.

### Ask

**D3.1 (P1) · Receipts work for D1 orders.** Comes free if D1.1 writes `order_items`. Please confirm `createReceipt` accepts a `source: 'in_store'` order once paid, and that `receiptDate` can be set to a later date (insurance year) without scheduling the send.

**D3.2 (P1) · Square-paid sales get a receipt too.** An order paid via D1.3 should be eligible the same way.

**D3.3 (P2) · Printable.** `signedPdfUrl` is enough for AirPrint (the iPad opens it in the print dialog). Keep the 1 h signature; the iPad refetches before printing.

**D3.4 (P2) · Receipt Rx = the order's Rx**, not the customer's latest verified one, when the rx order has a `prescriptionId`.

## D4b · Insurance fields on the client (plan C4)

### What exists

- `insurance_profiles` (`LIB/modules/multi-pair/schema.ts:43`): `provider, planType, annualAllowance (cents), usedThisYear, renewalDate, familyMembers, notes`. `GET/POST /api/admin/multi-pair/insurance`, `PATCH …/{id}`. Gated on the multi-pair module and `org:multi_pair:*` permissions.
- No cycle, no renewal month. Nothing on `customers` or `customFields`.
- iPad bug found (ours): the sheet sends `coverageAmount`/`pairsAllowed`, Foundry wants `annualAllowance` → saves fail. Fixed on the iPad side in this round.

### Ask

**D4b.1 (P1) · Add to `insurance_profiles`:** `renewalMonth smallint 1–12`, `cycleYears smallint 1|2`, `coverageCents int` (amount per cycle; keep `annualAllowance` for multi-pair or derive it = coverage / cycle), `lastClaimedAt date?`. Accept them on POST/PATCH and return them on GET. Shape the iPad will send:

```jsonc
{ "customerId":"uuid", "provider":"Sun Life", "renewalMonth":1, "cycleYears":2,
  "coverageCents":30000, "annualAllowance":15000, "notes":"…" }
```

**D4b.2 (P1) · Permission for floor staff.** Store staff must read/write these at checkout without the multi-pair manager role (`:call`-level, like doc 05 §10.8), and it should work when the multi-pair module is off. If that's awkward, put the same fields on the client instead (`/api/clients/{id}/insurance` GET/PUT).

**D4b.3 (P2) · Next eligible date** computed by Foundry (`nextEligibleAt` from `lastClaimedAt` + cycle, or renewal month) so the iPad, the yearly C4 flow and the site agree.

---

## Sent to the Foundry support session

| Item | Sent | Status |
|---|---|---|
| D1.1–D1.5 | 2026-12-04 | ✅ built differently, iPad follows Foundry: `POST /api/clients/{clientId}/checkout` (Idempotency-Key, `org:configurator:sell`), items carry `configData` (flow answers) not `addonLines`; poll `GET …/checkout/{orderId}`; Square `POST …/checkout/{orderId}/payment` (voids the link); cancel `DELETE …/checkout/{orderId}`. Paid webhook marks the linked Rx orders paid, makes none. Rx create fixed. Not built: sending the link by SMS/email |
| D2.1–D2.6 | 2026-12-04 | ✅ R2 signer real (`upload-url` takes `contentType`); capture takes `rxOrderIds` (max 10, awaiting Rx) and `notifyCustomer:false`, answers `prescriptionId`; photo alone accepted. Prescription goes on the checkout line as `_rx_prescription_id` |
| D3.1–D3.4 | 2026-12-04 | ✅ receipts on iPad orders once `paid: true` (Square-paid too); `receiptDate` alone is fine |
| D4b.1–D4b.3 | 2026-12-04 | 🟡 `annualAllowance` = coverage cents, `renewalDate` = month, `renewalCycleYears` 1\|2 (marketing session's migration 0460). GET also derives `lastClaimedAt` (from sent receipts) and `nextEligibleAt`, which the iPad prefers; a manually entered last claim rides in notes. Floor staff: ✅ POST/PATCH now need `org:multi_pair:insurance`, which editors have (owner decided; marketing branch `claude/lunettiq-mkt-dec4-50c06e`). Open: the routes still refuse when the multi-pair module is off |

Foundry branch: `claude/ipad-dec4-api-8247f2` (`6595f0711`, `469b18674`), local, not pushed; ships held for the owner (payments). Shapes: shared notes `foundry-ipad-api-dec4.md`.

---

## D5 · Dec 5 asks (owner, after the mini walk)

### D5.1 (P1) · Configurator flows for the iPad only

**Today.** The iPad asks `GET /api/storefront/configurator/resolve?productId=…` and takes `channels[0].flowId`. It gets the website's flow: on lunettiq-demo, Lens Type shows "Non-Prescription Clear" and every prescription lens as "Coming soon". Staff in store cannot sell prescription lenses from the iPad.

**Ask.** Let a flow, a step and an option be limited to a surface, and resolve by it.

- The iPad already sends `X-Found-Surface: tablet` on every call. `resolve` should answer the flow for that surface (or take `?surface=tablet`), falling back to the web flow when there is no tablet one.
- In the flow editor: a "Where this shows" filter on the flow, on each step and on each option (`web`, `tablet`, both). Example: prescription lenses on for `tablet`, still "Coming soon" on `web`.
- `price` and checkout must accept the tablet flow's ids the same way.

Nothing changes on the iPad once `resolve` answers the tablet flow.

### D5.2 (P1) · Client photos with pose and frame, then an AI editorial portrait

**Today.** The iPad takes consented photos of the client in a frame during a visit. Each photo now carries the frame (`productId`) and a pose: `front`, `angle` (45°) or `moment` (free shot). They stay on the iPad: nothing is uploaded yet.

**Ask.**

1. `POST /api/media/upload` (or the R2 signer used for prescriptions) should accept `context: "fitting"`, `customerId`, `sessionId`, `productId`, `pose`, `consentAt`, and list them back: `GET /api/clients/{id}/photos?productId=`.
2. A generate call joining the client's front + 45° photos with the frame's product shot (and optionally an inspiration shot, like the existing inspo + product module): `POST /api/clients/{id}/portraits { productId, photoIds[], inspirationId? }` → job id → image URL. Result is stored on the client and can be sent in a message ("your favourites, styled").
3. Consent: generation and sending only with the photo consent recorded on the visit; delete removes sources and results.

The iPad will upload on capture and show the portrait in the client's file and in the end-of-visit message once these exist.

### D5.3 (P0, already known) · Rx order create still 500 on the deployed demo

`POST /api/admin/rx-pipeline/orders` → 500 on lunettiq-demo (Dec 5, 10:35). The fix is on `claude/ipad-dec4-api-8247f2`, not deployed. Until it ships, "Create order and pay" on the new Quote step cannot be tested end to end.
