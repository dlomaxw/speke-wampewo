# Speke Apartments Wampewo — handover

**Status:** in build. The data layer, booking/pricing engine, payments, CRM and
WhatsApp libraries are written and seeded; the public pages and staff dashboard
are in progress. Two homepage design concepts are published for the owner to
choose between.

**Last updated:** 30 November 2026

---

## 1. What this is

A property-specific website and operations system for **Speke Apartments
Wampewo** — Plot 19–21 Wampewo Avenue, Kololo, Kampala — comprising:

- the public website,
- an availability-request / booking journey,
- a CRM for enquiries,
- payment handling,
- WhatsApp routing,
- a staff dashboard so the property team can run all of it without touching code.

It is a **separate application** from `../speke-app`, which is the Speke *Group*
corporate site and its content dashboard. The two share conventions and a stack
but not a database.

### Wampewo is not Kitante

Speke Apartments Kitante is a different property and will have its own website.
No Kitante content, byline, image name or cross-link appears in this project.

This matters because the **current live Wampewo site gets it wrong**: every
apartment on `spekeapartments.com/wampewo/` is bylined *"by Speke Apartments
Kitante"*, its amenity icons are all named `Speke-Apartments-Kitante-*`, and the
page at `/wampewo/speke-apartments-kitante/` is titled "Speke Apartments
Wampewo". The redirect map (§7) sends those URLs somewhere sensible and the
content here is corrected.

---

## 2. Where everything is

```
speke-wampewo/
  assets/source-library/    Complete archive of the property's 888 images (gitignored)
  design-concepts/          The two homepage concepts + their shared assets
  docs/                     This document and the rest
  drizzle/                  SQL migrations
  public/media/             The curated web image set (88 images) + hero video
  scripts/                  migrate / seed / build-media
  src/db/                   Schema and connection
  src/lib/                  Business logic (see §5)
```

---

## 3. Running it

```bash
npm install
npm run media:build   # curate public/media from the source library
npm run db:setup      # migrate, then seed
npm run dev           # http://localhost:3000
```

The dashboard is at `/admin`. The seed creates seven accounts, all with the
password `SpekeWampewo2026!`, each of which must be changed at first sign-in:

| Email | Role |
| --- | --- |
| `it@spekegroup.com` | System administrator |
| `gm.wampewo@spekeapartments.com` | Property manager |
| `reservations@spekeapartments.com` | Reservations |
| `sales.wampewo@spekeapartments.com` | Sales and CRM |
| `marketing@spekegroup.com` | Marketing / content |
| `finance@spekegroup.com` | Finance |
| `reports@spekegroup.com` | Read-only reporting |

**Change these before the site is reachable by anyone outside the team.**

### The database

With `DATABASE_URL` set, the app uses that Postgres. Without it, it falls back
to PGlite — Postgres compiled to wasm, stored in `.pglite/` — so a fresh clone
runs with nothing to install.

> **PGlite is single-process.** Do not run `db:seed` or `db:migrate` while
> `npm run dev` is running: both open the same store and corrupt it, after which
> every query fails with `RuntimeError: Aborted()`. Stop the server first, or
> `npm run db:reset` to start clean. Production Postgres has no such limit.

---

## 4. The stack, and why

| Choice | Reason |
| --- | --- |
| Next.js 16 (App Router), TypeScript | Same stack as the Group site, so one team maintains both. Server components keep rates and availability server-side. |
| Drizzle ORM + Postgres | Typed SQL without a query-builder dialect to learn. Migrations are plain SQL files you can read before running. |
| PGlite fallback | A new developer, or a staging box, runs the whole thing with no database to provision. |
| `jose` + `bcryptjs` | Session JWTs and password hashing, no auth vendor to pay for or depend on. |
| Tailwind v4 | Already in use on the Group site. |
| `node:test` | No test runner to install. |

Money is stored as **integer minor units** with an explicit currency column
everywhere. Stay dates are **`date` columns, not timestamps** — a booking for
the 4th is the 4th in Kampala regardless of where the server is.

---

## 5. The business logic

Each of these is a standalone module with its own doc comment.

| File | What it owns |
| --- | --- |
| `src/lib/pricing.ts` | Rate calculation. Pure functions, no database, so every rule is testable. Fixed order: nightly → occupancy → extras → discount → tax. |
| `src/lib/availability.ts` | Availability derived from units minus bookings minus live holds minus blocks. Never a stored counter. |
| `src/lib/booking.ts` | Quote building, booking creation, status transitions. |
| `src/lib/payments/` | Provider contract plus a fully working sandbox and a Flutterwave adapter. |
| `src/lib/crm.ts` | Lead capture, pipelines, routing, duplicate detection. |
| `src/lib/whatsapp.ts` | Click-to-chat links and the Business Platform client. |
| `src/lib/verification.ts` | The content gate (§6). |
| `src/lib/rbac.ts` | Role → permission matrix. |

### Three rules that are load-bearing

**1. Availability is derived, never counted.** A running counter drifts the
first time a process dies mid-write. `availabilityFor()` computes free rooms per
night from the booking table every time. Inventory holds are claimed inside a
transaction that re-checks availability, so two guests racing for the last
apartment serialise and the second one fails rather than overselling.

**2. A browser redirect never confirms a payment.** Only a signature-verified
provider notification, re-verified by asking the provider directly, moves a
payment to `succeeded`. Webhook events are recorded unique on
`(provider, event_id)`, so a redelivery is a no-op. `reconcileBooking()`
recomputes the paid total from the payments table rather than incrementing, so
processing the same notification twice cannot inflate it.

**3. Booking mode defaults to `request`.** See §8.

---

## 6. Content, and what is actually verified

Everything in `scripts/seed-content.ts` is transcribed from the property's own
live site (captured 13 September 2026) or written from facts published there.
Nothing is invented.

Every guest-facing record carries a `verification` column:

- **`verified`** — transcribed from the property's published source. Descriptive
  content only.
- **`unverified`** — either not published anywhere, or a commercial term the
  brief requires management to confirm.
- **`missing`** — known to be required, not available at all.

`enforceVerifiedContent` is **true in production**, which means unverified
content does not render on the live site. On staging it renders with a badge, so
the team can see exactly what is outstanding. The gate fails closed: an unknown
value is treated as unverified.

### What was verified from the live site

Property name and address; the four published telephone numbers and two email
addresses; the seven apartment categories with bedroom counts, occupancy and
"from" rates; the sixteen guest amenities; the four on-site facilities; the
distances to the CBD, airport, Acacia Mall, the golf club and Kabira.

### What is not published anywhere, so is not shown

Apartment sizes in m²; bed configurations (except the Villa); bathroom counts;
child occupancy; check-in and check-out times; cancellation terms; whether VAT
or a service charge applies; accessibility; map coordinates; La Cabana's hours
and menu; the spa's treatment list; any offer's validity dates.

The cancellation policies, taxes and extras in the seed are **specimen values**,
seeded inactive and unverified, so the booking engine and its tests have
something to run against. Revenue must replace them.

### Contradictions on the live site, for management to settle

- The homepage says the property is "5 minutes away from the Central Business
  District"; the distance page says "1 kilometre… approximately 10 mins drive".
  The seed uses the latter.
- The homepage says "9 Minutes Drive To Acacia Mall"; the distance page says
  "less than 10 minutes".
- Navigation lists eight apartment categories; only seven have cards. "One
  Bedroom Apartment" ($300 → $295) is seeded **unpublished** pending a decision.

---

## 7. Media

### Images

All 888 images from the property's media library are archived in
`assets/source-library/`, organised by category, with `manifest.json` recording
each file's source URL and dimensions. That folder is gitignored — it is the
archive, not the working set.

`npm run media:build` copies a curated 88-image working set into `public/media/`
with descriptive filenames and authored alt text. Selection is explicit in
`scripts/build-media.ts`, so every editorial choice is auditable.

### Video

`WAMPEWO 25 SEC - FINAL 4K.mp4` (110 MB, 3840×2160, 25.7s) was supplied by the
owner and transcoded with ffmpeg into:

| File | Use |
| --- | --- |
| `public/media/video/wampewo-hero-1080.mp4` (8.7 MB) | Desktop hero |
| `public/media/video/wampewo-hero-720.mp4` (5.2 MB) | Mobile hero, and the design concepts |
| `public/media/video/wampewo-hero-poster.jpg` | Fallback still, painted before the video loads |
| `public/media/wampewo-aerial.jpg` | Aerial of the building, pulled from the film at 20.9s |

Audio is stripped: hero video autoplays muted, and dropping the track saves
bandwidth. The original with audio is untouched in Downloads.

The film carries **burned-in titles** ("WELCOME HOME", "CALABASH SPA & SALON")
and the logo in the corner, so neither design writes a headline across it.

### Brand

The official logo was recovered from the film's end card and the media library.
Both designs sample their palette from it rather than inventing one:

| | Hex |
| --- | --- |
| Bronze | `#3a2019` |
| Gold | `#b48a41` |
| Amber | `#a86717` |

Logo files: `public/media/wampewo-logo-{white,black,official}.png`.

---

## 8. Booking architecture — read before changing it

The property's live availability, rates and payment all sit in **SwiftBook**
(STAAH's booking engine), at `swiftbook.io`. `src/lib/swiftbook.ts` holds the
property id taken from the live site, and a slug → RoomID map verified against
the engine on 13 November 2026. `three-bedroom-apartment` is deliberately absent
from that map: the engine had no availability for it when the ids were read, so
its id could not be confirmed, and a prefill for that slug falls back to the
unfiltered engine rather than guessing and sending guests to the wrong
apartment.

The legacy STAAH deep link on the old WordPress site (`propertyId=7557`) is a
different, older reference. It is recorded in `settings.app` but not trusted or
used.

`settings.app.bookingMode` has three values:

| Mode | Behaviour |
| --- | --- |
| **`request`** *(default)* | Honest "Request Availability". No inventory is committed, nothing auto-confirms, and the guest is told plainly that it is not yet a booking. The availability API marks every result `requestOnly`. |
| `native` | This application owns inventory, rates and confirmation. Holds, concurrency control and payment become live. |
| `staah` | Hand the guest to SwiftBook, which is what every booking button does today. |

**It ships in `request` mode deliberately.** While SwiftBook and the channels
are still selling these apartments, a second live inventory here would oversell
them. The native engine is fully built and tested — it is gated, not missing.

### Rates have one home

Room data lives in the database and nowhere else. Pages read it through
`src/lib/site-data.ts`. This matters because it was previously duplicated across
`src/lib/rooms.ts`, the homepage, the booking bar, the apartment pages and the
availability API, and those copies had already drifted: the site was quoting the
legacy website's September figures while the engine had moved on.

Two faults were fixed in that reconciliation, both worth knowing about:

- **A money-unit bug.** The seed wrote rates as `18000_0`, which JavaScript reads
  as `180000` — every rate was stored ten times too high. Two files had grown a
  `>= 100_000 ? /1000 : /100` branch to compensate at render time. The data is
  now plain minor units (cents) and those branches are gone.
- **Stale rates.** The database now carries the figures read off SwiftBook on
  13 November 2026, not the legacy website's. The engine is still the authority
  at booking time; these are indicative and marked unverified.

Current rates, rack / from, in USD: One Bedroom Deluxe 250/180 · One Bedroom
Superior 250/188 · Two Bedroom Deluxe 300/216 · Two Bedroom Superior 370/260 ·
Three Bedroom Apartment 420/283 · Three Bedroom Villa 420/283 · Penthouse
540/378.

Feature chips on the apartment cards are derived from the property's own amenity
list plus a bed configuration where one is published, rather than written as
marketing copy. The previous hard-coded version claimed "Panoramic City Views",
"Separate Dining Hall" and "Laundry", none of which the property publishes.

## 9. Integrations, and what each still needs

| Integration | State | Needed to go live |
| --- | --- | --- |
| **Payments — sandbox** | Working end to end, including signed webhooks, replay handling and refunds. | Nothing; it is for testing. |
| **Payments — Flutterwave** | Adapter written (cards, MTN MoMo, Airtel Money, bank transfer). | A Speke Group merchant account; `FLUTTERWAVE_SECRET_KEY`, `FLUTTERWAVE_PUBLIC_KEY`, `FLUTTERWAVE_WEBHOOK_HASH`. Confirm the settlement currency. |
| **WhatsApp — click-to-chat** | Live. Per-department numbers and prefilled messages. | Confirm which desk owns each number. |
| **WhatsApp — Business Platform** | Client and webhook handler written; five templates seeded as drafts. | A WhatsApp Business account, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, and Meta approval of each template. |
| **Email** | Queued to `outbound_emails` and deduplicated. | A transport: `MAIL_HTTP_ENDPOINT` + `MAIL_HTTP_TOKEN`, or SMTP. Without one, mail queues and the dashboard says so rather than reporting a delivery that did not happen. |
| **Analytics** | First-party event log with per-event deduplication. | An approved analytics account and a consent decision. |
| **Media storage** | Local `public/media`. | R2 credentials if uploads should leave the repo. |

**Click-to-chat is not CRM capture.** A wa.me link opens the guest's own
WhatsApp; nothing reaches the server. The UI never claims otherwise. Only the
Business Platform integration records conversations.

---

## 10. SEO migration

41 redirects are seeded from `scripts/seed-content.ts` into the `redirects`
table. The important cases:

- The legacy site serves several apartment pages at **two** paths — `/slug/` and
  `/apartments/slug/` — which splits ranking signals. Both map to one canonical
  new URL.
- `/wampewo/pent-house-apartment/` and `/wampewo/two-bed-room-apartment/` are
  legacy slug spellings and are mapped.
- `/wampewo/from-speke-apartments-kitante/` goes to `/location`; the Kitante
  content itself is dropped.
- `/wampewo/author/speke-apartments-kitante/` and
  `/wampewo/speke-apartments-kitante/` go to `/`.

Before cutover, crawl the live site and reconcile against this table so nothing
with inbound links is missed.

---

## 11. Design concepts

Two homepage directions are published for the owner to choose between. Both use
the same verified content, the same photography and the same film; they differ
in organisation and feel.

| | Link |
| --- | --- |
| **Chooser page** (start here) | https://claude.ai/artifact/SHNBKLQJbecpSsy42yVJ86 |
| **Design A — Wampewo Avenue** | https://claude.ai/artifact/2DFbLq4pw84X37NPMTRCEu |
| **Design B — Hilltop Kololo** | https://claude.ai/artifact/AuJWdMB1yYNP5kgukxrR5g |

These are private artifacts: they must be shared from each page's Share menu
before anyone outside the account can open them.

Source lives in `design-concepts/`. Once a direction is chosen, it becomes the
template for the rest of the site; the other is archived.

---

## 12. Security

- Sessions are database-backed and re-read on every request, so a revoked
  session, a deactivated account or a role change takes effect immediately
  rather than when a token expires.
- Sign-in gives the same message and comparable timing whether or not an account
  exists, so the form cannot enumerate staff addresses.
- Five failed attempts locks an account for fifteen minutes.
- Every mutation calls `requirePermission()` server-side. The dashboard hiding a
  button is a convenience, not the control.
- Sensitive changes — rates, booking status, permissions, refunds, contact
  routing — append to `audit_log`, which is never updated or deleted.
- Forms use a honeypot plus a submit-timing check rather than a CAPTCHA, which
  would be a barrier on the booking path.
- `redact()` strips anything matching password/token/secret/card/cvv/pin from
  logs and error reports.
- Secrets live in environment variables. `settings` holds operational switches
  only, never credentials.

---

## 13. Outstanding before production

**From management — these block launch:**

1. The seven apartment categories, and whether "One Bedroom Apartment" is still sold.
2. Nightly rates, and whether the discounted figures on the current site stand.
3. Which desk answers each of the four published telephone numbers.
4. Check-in and check-out times.
5. Cancellation and refund terms.
6. Whether VAT and a service charge apply, and at what rate.
7. Apartment sizes and bed configurations.
8. An accessibility survey — no claim is published without one.
9. Whether airport transfers and breakfast are offered, and at what price.
10. The map pin for Plot 19–21 Wampewo Avenue.
11. Privacy policy, booking terms and cancellation policy text.
12. Who signs off property information, and who signs off commercial terms.

**Technical:**

13. Whether STAAH stays, and its correct property ID.
14. A payment provider and merchant account.
15. A mail transport.
16. WhatsApp Business credentials and template approval.
17. An analytics account and a consent decision.
18. Production Postgres, with backups and a tested restore.

**Still to build:** the public page set beyond the homepage concepts, the staff
dashboard screens, and the acceptance-test suite.

---

## 14. Rules to keep

These are not preferences; breaking them causes the failures the brief is
written to avoid.

1. Never show availability the system cannot honour. If inventory is not
   authoritative, ask — do not confirm.
2. Never confirm a payment from a browser redirect.
3. Never run a second live inventory while external channels sell the same rooms.
4. Never publish a rate, policy or measurement nobody has confirmed.
5. Never route an enquiry to the wrong desk.
6. Never claim a WhatsApp conversation was captured unless it actually was.
7. Never mix Kitante content into this property.
8. Never fabricate a testimonial, an award or a review.
