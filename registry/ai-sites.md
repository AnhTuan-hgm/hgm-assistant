# AI client sites: booking, money and template map

A read-only study of every AI client site and the two live templates under
`~/Documents/Client Websites 🚀/🧠 Ai Websites 💎`. Hand-written, not generated.

- **As of 2026-10-30.** Each repo was read on its remote branch after
  `git fetch` (`git show` / `git grep` against the ref, nothing checked out or
  edited). The head commit read is given per site. Line numbers are for that
  commit and drift as files change.
- File:line references are repo-relative inside that site's repo.
- Byte-identity claims come from comparing git blob hashes path by path across
  the repos (same path, same blob). Drift sizes ("+N lines") count non-blank
  lines present in the site's file and absent from the template's.
- Facts quoted from a site's own `CLAUDE.md` / `README.md` / `OPERATIONS.md`
  say so. Those docs are the site team's claims; where code disagrees with
  them, both are given.
- Not checked: Netlify (production branch, env vars, deploy state; the Netlify
  connector was not available to this job), Stripe, Guesty, Hostaway and
  Supabase dashboards. Nothing here says whether a given env var is set live.
- Booking and money flow on client sites is off limits to the hub
  (`CLAUDE.md`, Write policy). This file only describes it.

## Unfinished or partial

- **Hostaway PMS template** (`ai-website-template-hostaway-pms`): the GitHub
  repo is empty (no branches) and the local folder holds only `.git`. Nothing
  to read.
- **Cloudbeds PMS template** (`hgmwebteam/Template---Cloudbeds`): private and
  empty as of 2026-11-04 (no README, no commits). This is the repo to use for
  the Cloudbeds (cloud PMS) site template (AnhTuan to Lucas, 2026-11-04).
  Nothing to read yet.
- **AwayFrames**: `origin/main` (and `origin/Dev-anhtuan`, same commit) is one
  "Initial commit" of 2026-08-06 that is the unbranded Hostaway template
  ("Lush Hollow", `site.config.ts:27`). No AwayFrames work is on GitHub; the
  local checkout has two untracked folders (`app/contact`, `app/testimonials`).
  Described below as a template copy only.
- **Stay Saluda**: read on `origin/guesty-migration`, not `origin/main`. See
  its section for why. Which branch Netlify builds was not checked.
- **Stay on 30a**: the money path was read from file headers and the lines
  cited; the booking route (over 1,500 lines) and the gated `/manual` pages
  were not read end to end.
- Per site, page and component code (design, copy) was not studied. This is a
  map of engine, money and ops code; the front end is in
  `registry/ai-sites-frontend.md`.

## At a glance

| Site | Repo, ref read, head | PMS | Payments | CMS | Hosting (registry) |
| --- | --- | --- | --- | --- | --- |
| Stay on 30a | `hgmwebteam/stay-on-30a` main `542d6b7` 10-28 | Guesty (Open API + Booking Engine API) | **Guesty Pay** | Sanity | Netlify `stay-on-30a-hgm` |
| Flohom | `hgmwebteam/flohom` main `3495214` 10-29 | Hostaway | Stripe, **one account per listing** | Sanity | Netlify `flohom-ai-hgm` |
| Inspired Retreats | `hgmwebteam/inspired-retreats` main `5d6ef6b` 10-29 | Guesty | Stripe, shared EUS account | none | Netlify `inspired-retreats-hgm` |
| Little River Landing | `hgmwebteam/Little-River-Landing` main `4beae80` 10-21 | Guesty | Stripe, shared EUS account | none | Netlify `little-river-landing-website` |
| Paradise Pointe | `hgmwebteam/paradise-pointe` main `8ff4881` 10-21 | Guesty (was BoomNow) | Stripe, shared EUS account | none | Netlify `paradise-pointe-hgm-ai` |
| Treetop Escapes | `hgmwebteam/treetop-escapes` main `fa611b6` 10-21 | Guesty (was BoomNow) | Stripe, shared EUS account | none | Netlify `treetop-escapes-hgm-ai` |
| Stay Saluda | `hgmwebteam/stay-saluda` **guesty-migration** `83582d1` 10-21 | Guesty (was BoomNow) | Stripe, shared EUS account | none | Netlify `stay-saluda-hgm-ai` |
| Taberg Falls | `hgmwebteam/taberg-falls` main `336ab85` 10-30 | Hostaway | Stripe, own account | Sanity (email copy only) | Netlify `tabergfalls` |
| AwayFrames | `hgmwebteam/awayframes` main `b475a17` 08-06 | Hostaway (template, unconfigured) | Stripe (unconfigured) | Sanity (email copy, optional) | no Netlify site in registry |
| Aranya Resorts | `hgmwebteam/Aranya-Stays` main `fb6a650` 10-29 | none chosen | none chosen | none | Netlify `aranya-website` |
| Guesty template | `hgmwebteam/ai-website-template-guesty` main `1e7d192` 08-13 | Guesty | Stripe | none | Netlify (required) |
| Hostaway template | `hgmwebteam/ai-website-template-hostaway` main `3e5b019` 08-18 | Hostaway | Stripe | Sanity (email copy, optional) | Netlify (required) |

"Shared EUS account": Little River Landing's `CLAUDE.md` (Stage 0 table) says
its Stripe account, owned by Enjoy Unique Stays LLC, is shared with Paradise
Pointe, Treetop Escapes, Stay Saluda, Inspired Retreats and Ridge & Falls.
Ridge & Falls is not in this study.

Frameworks: every repo is Next.js built for Netlify. Next 14.2.35 everywhere
except 30a (Next 16, React 19) and Flohom (Next 15).

## Lineage

Three code families. The blob comparison backs the grouping; the "ported
from" history comes from each repo's own docs and comments.

1. **Guesty + own Stripe ("direct-booking-template")**
   The Cohost Company (not studied here) → **Stay Saluda** (moved off BoomNow
   in 2026-07, per its `CLAUDE.md`) → **Treetop Escapes** (moved off BoomNow
   2026-08-18, "ported from the sister site Stay Saluda", its `CLAUDE.md`) →
   **Paradise Pointe** (Guesty migration 2026-08; `lib/boom.ts:1-7` says the
   listing layer was "ported from Treetop Escapes"). The **Guesty template**
   is a cut of Saluda (`docs/NEW-SITE-GAUNTLET.md:56`: "fork from Stay Saluda
   template"; `db/schema-guesty.sql:2`). **Little River Landing**,
   **Inspired Retreats** and **Aranya** were cloned from the template (their
   `package.json` name is still `direct-booking-template`).
   Pieces were also lifted from Taberg Falls into this family: `lib/ghl.ts:3`,
   `lib/action-links.ts:5`, `components/RangeCalendar.tsx:7`, UTM capture
   (template `app/api/stripe/webhook/route.ts:1888`).
2. **Hostaway + own Stripe**
   **Taberg Falls** is the source. The **Hostaway template** pins Taberg's
   engine at commit `7238f0a` (2026-08-02, present in the Taberg repo;
   template `UPSTREAM.md:6`). **AwayFrames** is a copy of an earlier cut of
   that template (`package.json` name `ai-website-template-hostaway-pms`; 99
   of its 111 source files are byte-identical to the template, its money
   files all are). **Flohom** is a separate Hostaway rebuild with per-listing
   Stripe; it shares 12 files byte-for-byte with Taberg and the template
   (admin coupons/listings routes, calendar route, listing cache and rate
   model, coupon and listing sync functions, survey).
3. **Guesty + Guesty Pay**
   **Stay on 30a** stands alone: 508 source files, one shared byte-for-byte
   with any other repo (`src/lib/cache.ts`). Its module names follow the
   Cohost / Saluda engine (`charges-cas`, `balance-recovery`,
   `manual-collection`, `collection-guidance`) but every file is rewritten,
   and its `Resources/OPERATIONS.md:50-54` describes the payment schedule as
   "a change from how The Cohost Company works".

---

## Guesty family

### The engine as the Guesty template ships it

Template: `ai-website-template-guesty` main `1e7d192`. The live sites below
keep this shape; their line numbers differ.

**Booking flow**

1. Property `BookingWidget` → `/checkout?stay&checkin&checkout&guests` →
   `GET /api/quote` for display.
2. One `POST /api/stripe/payment-intent`: the server prices from Guesty and
   creates the PaymentIntent for the first charge
   (`app/api/stripe/payment-intent/route.ts:363`). The listing must be in the
   site's registry or the request is refused (`:128-134`); the registry in
   `config/stays.ts` is what scopes a tenant-wide Guesty account to one site.
   Split bookings set `setup_future_usage: "off_session"` (`:372`). About 30
   metadata keys carry the booking (`:381-430`).
3. `PATCH /api/stripe/payment-intent/[id]` at pay time saves contact
   details, applies the coupon authoritatively, re-checks availability and
   gates display against charge (`app/api/stripe/payment-intent/[id]/route.ts`).
4. Stripe Elements `confirmPayment` → `/confirmation?payment_intent=…`
   (read-only page).
5. **The Stripe webhook is the only code that creates the reservation**, after
   capture (`app/api/stripe/webhook/route.ts:48-63` lists the order):
   idempotency claim on `pi-{id}` in Netlify Blobs, final availability guard,
   per-guest coupon backstop, `findOrCreateGuestyReservation` (`:1465`), then
   coupon redemption, Meta CAPI, guest email, card save + balance queue,
   Guesty payment ledger. The reservation is created with
   `status: "confirmed"` and `ignoreCalendar: false` as the double-booking
   gate (`lib/guesty.ts:1532`, `:1555`).

**Money rules** (`lib/pricing.ts`)

- Plan rule: check-in 30 days away or less, in the property's timezone →
  charge the full total now; further out → 50% now and 50% later
  (`:82-88`, "client decision 2026-07-11"). Decided once at PaymentIntent
  creation and sticky; `secondCents === "0"` marks full pay (`:97-99`).
- Split: deposit `Math.round(total / 2)`, balance the remainder (`:129-130`).
- Balance date: check-in minus 30 days, never before today + 2, never after
  the day before check-in (`:146-159`).
- Stripe floor $0.50 per charge, $1.00 per booking (`:23`, `:191`).
- Coupons come off the pre-tax base and tax scales to the net (`:33-51`); the
  pet fee is excluded from coupons except a 100% comp (`:202-207`).
- **No automatic refunds.** A declined paid booking keeps the money, writes a
  durable debt record and alerts the host daily until Stripe shows a manual
  refund (`app/api/stripe/webhook/route.ts:38-46`, `README.md:84-87`).
- Balance charges: `/api/stripe/process-pending` creates the off-session
  PaymentIntent (`app/api/stripe/process-pending/route.ts:2039`), held while
  the Guesty reservation is an inquiry (`:220-251`).
- `GUESTY_LEDGER_DISCOUNTS=1` posts a coupon as a negative invoice item in
  Guesty so the reservation shows no phantom balance (Saluda and Treetop
  `CLAUDE.md`).

**Webhooks**

- Stripe `POST /api/stripe/webhook` (`route.ts:2627`): signature with
  `STRIPE_WEBHOOK_SECRET` (`:2630-2642`); handles
  `payment_intent.succeeded` (`:865`), `charge.refunded` (`:2014`, reacts to a
  host refund by voiding the queued balance), `charge.dispute.created`
  (`:2292`), legacy `checkout.session.completed` (`:1935`).
- Guesty `POST /api/guesty/webhook` (`app/api/guesty/webhook/route.ts:619`):
  auth by `GUESTY_WEBHOOK_TOKEN` in the URL, or a Svix signature when
  `GUESTY_WEBHOOK_SECRET` is set (`:65-111`). Events `reservation.new`,
  `reservation.updated` (cancellations arrive here), `listing.calendar.updated`.

**Crons** (Netlify scheduled functions; times UTC)

| Function | Schedule | Calls |
| --- | --- | --- |
| `process-second-charges.mts` | `0 8 * * *` (`:4`) | balance charges, the only job that moves money |
| `sync-bookings.mts` | every 15 min (`:9`) | reservation + payment mirrors |
| `sync-listings.mts` | every 4 h (`:10`) | calendar mirror + listing sync |
| `refresh-prices.mts` | every 6 h (`:7`) | "Starting at" prices |
| `warm-pages.mts` | every 15 min (`:10`) | page warmer |

`netlify.toml:45-61` raises the server handler and three functions to 30 s;
the template README calls this a non-negotiable (the 10 s default cuts money
routes mid-charge).

**Admin auth**: one password, `ADMIN_SECRET`. Login sets an HMAC session
cookie that expires after 7 days (`lib/admin-auth.ts:18`); an `x-admin-secret`
header is also accepted (`:69-70`).

**Supabase** (`db/schema-guesty.sql`, RLS on with no policies, service_role
only): `coupons` (`:17`), `coupon_redemptions` (`:42`), `listings` (`:63`),
`reservations` (`:79`), `payments` (`:104`), `listing_calendar` (`:130`).
Money state lives in Netlify Blobs, not Supabase: stores `stripe-bookings`
(`pi-{id}`) and `stripe-charges` (`second-{pi}`, `refunddue-`, `balancedue-`),
written with etag compare-and-swap (`lib/charges-cas.ts`); the Guesty token is
shared across instances in Blobs store `guesty-auth` (`lib/guesty.ts:117`).

**Email and forms**: Resend over `fetch` (`app/api/stripe/webhook/route.ts:80-81`,
`lib/send-email.ts`). GoHighLevel contact upsert on booking, off unless
`GHL_LOCATION_ID` and `GHL_PIT` are set (`lib/ghl.ts:15-26`). Meta CAPI
Purchase (`lib/meta-capi.ts`). The template's `LeadPopup` / `SignupBand`
have no submit handler.

**Template leftovers**: Saluda strings survive in engine files
(`netlify/functions/process-second-charges.mts:30` sender fallback,
`netlify/functions/warm-pages.mts:49`, `app/api/stripe/webhook/route.ts:66`,
`app/admin/page.tsx:742`). Aranya's `CLAUDE.md` notes `verify:brand` does not
scan `.mts` files.

### Little River Landing

`hgmwebteam/Little-River-Landing` main `4beae80` (2026-10-21). staylittleriver.com.

- **PMS**: Guesty, three multi-unit parent listings (`CLAUDE.md` Stage 0).
  Property timezone `America/Chicago`, unlike every sibling (same table).
- **Payments**: Stripe, the shared Enjoy Unique Stays account; `SITE_ID` comes
  from `BRAND.siteId` (`lib/stripe.ts:64-65`) and is stamped on every
  PaymentIntent to keep sibling sites' webhooks apart.
- **Booking flow**: as the template. PaymentIntent
  `app/api/stripe/payment-intent/route.ts:363`; webhook
  `handlePaymentIntentSucceeded` `app/api/stripe/webhook/route.ts:1028`,
  reservation `findOrCreateGuestyReservation` at `:1861`
  (`lib/guesty.ts:2587`); webhook `POST` `:3227`, events `:3256-3307`.
- **Money rules**: template rules unchanged (`lib/pricing.ts` is
  byte-identical; plan rule `:87`, balance date `:149`). The site adds money
  guards the template lacks: `lib/refund-marker.ts`, `lib/phantom-balance.ts`,
  `lib/payments-scope.ts`, `lib/overlap-scan.ts` (all listed as money path in
  `CLAUDE.md` Non-negotiables). Webhook is 3,207 lines, +527 vs template.
- **Crons**: template set and schedules (`netlify/functions/*.mts`).
- **Admin auth**: template scheme, session 400 days renewed on each visit
  (`lib/admin-auth.ts:24`, PR "admin-400-day-session" 2026-10-21). A team
  manual at `/manual` has its own password (`app/api/manual/auth/route.ts:34`,
  `MANUAL_PASSWORD`).
- **Supabase**: template six tables plus `listing_cache`, `starting_prices`,
  `availability_cache` (`db/schema-cache.sql:19-37`); `db/grants-guesty.sql`.
- **Email and forms**: Resend from the fleet's verified `enjoyuniquestays.com`
  domain (`CLAUDE.md`). GoHighLevel form iframe (`lib/ghl-form.ts:97`). Guest
  survey `POST /api/survey` stored in Netlify Blobs
  (`app/api/survey/route.ts:50`); the portal's survey report reads these.
- **Guesty token**: shares its Guesty client id, and so the ~5 mints a day,
  with Ridge & Falls (`GUESTY_SISTER_SITE_IDS`, `CLAUDE.md`).
- **Tests**: 250 behavioural tests (`CLAUDE.md` Commands).

### Inspired Retreats

`hgmwebteam/inspired-retreats` main `5d6ef6b` (2026-10-29).
stayinspiredretreats.com.

- **PMS**: Guesty. Timezone `America/New_York` (`config/brand.ts:57`).
  Regions on the site: Blue Ridge, Chattanooga / NW Georgia, Lake Michigan,
  SW Michigan (local-favorites pages).
- **Payments**: Stripe, shared EUS account, `SITE_ID = "inspired"`
  (`lib/stripe.ts:70`).
- **Booking flow**: PaymentIntent `app/api/stripe/payment-intent/route.ts:385`;
  webhook `:943`, reservation `:1603`, `POST` `:2887`. Latest commit moves the
  Meta CAPI Purchase after the money legs and emails, 3 s cap.
- **Money rules**: `lib/pricing.ts` byte-identical to the template (plan rule
  `:87`).
- **Crons**: template set with staggered minutes so siblings do not hit
  Guesty together: charges `10 8 * * *` (`process-second-charges.mts:8`),
  bookings `9,24,39,54` (`sync-bookings.mts:13`), listings `40 */4`
  (`sync-listings.mts:11`), prices `50 */6` (`refresh-prices.mts:10`), pages
  `6,21,36,51` (`warm-pages.mts:19`), plus `guesty-token-renew.mts`
  every 15 min at `3,18,33,48` (`:9`) with `/api/health/guesty-token`.
- **Admin auth**: 400-day session (`lib/admin-auth.ts:19`).
- **Supabase**: migrations `20260830000000_guesty_booking_tables.sql`
  (template tables) and `20261020000000_lock_down_latency_tables.sql` (RLS on
  the latency tables, coupon RPCs locked to service_role).
- **Guardrail**: `GAUNTLET.md` gate A0 hash-seals the money files
  (`GAUNTLET.md:20`, `:99-103`; `npm run verify:money`).

### Paradise Pointe

`hgmwebteam/paradise-pointe` main `8ff4881` (2026-10-21). stayparadisepointe.com.
No `CLAUDE.md` or README; a 46 KB `GOAL.md` was not read.

- **PMS**: Guesty since the 2026-08 migration. `lib/boom.ts` is now a
  re-export shim over `lib/stays.ts` so ~25 old imports keep working
  (`lib/boom.ts:1-12`). Timezone `America/Chicago` (`lib/stays.ts:38`).
- **Payments**: Stripe, shared EUS account, `SITE_ID = "paradise-pointe"`
  (`lib/stripe.ts:60`) and an opt-out marker for sibling predicates
  (`:64-69`).
- **Booking flow**: PaymentIntent `app/api/stripe/payment-intent/route.ts:375`;
  webhook `:926`, reservation `:1582`, `POST` `:2744`, events `:2773-2814`.
  Also `POST /api/inquiry` (`app/api/inquiry/route.ts:57`): GoHighLevel
  contact plus a host email.
- **Money rules**: template rules (plan rule `lib/pricing.ts:86`), file +20
  lines vs template.
- **Crons** (staggered): charges `5 8 * * *` (`process-second-charges.mts:18`),
  bookings `7,22,37,52` (`sync-bookings.mts:15`), listings `20 */4`
  (`sync-listings.mts:13`), prices `35 */6` (`refresh-prices.mts:9`), pages
  every 15 min (`warm-pages.mts:10`), and `refresh-availability.mts` hourly at
  `:12` (`:85`) for the availability snapshot.
- **Admin auth**: 400-day session (`lib/admin-auth.ts:19`).
- **Supabase**: tables used by code are the template six plus
  `listing_cache`, `starting_prices`, `availability_cache`. The only DDL in the
  repo is the Boom-era `supabase/migrations/0001_boom_listing_cache_layer.sql`;
  there is no `db/schema-guesty.sql`.

### Treetop Escapes

`hgmwebteam/treetop-escapes` main `fa611b6` (2026-10-21). staytreetopescapes.com.
Its `CLAUDE.md` is the most complete description of this family's engine.

- **PMS**: Guesty since 2026-08-18; 13 treehouses; listing ids carried over
  from Boom. Timezone New York.
- **Payments**: Stripe, the account shared with Saluda. Isolation is two-sided
  (`CLAUDE.md`, "Stripe: every event reaches BOTH sites"): inbound requires
  `metadata.site === "treetop"` (`lib/stripe.ts:51`), outbound stamps
  `metadata.accountId` so Saluda's predicate skips Treetop's payments.
  `tests/webhook-gate.test.ts` guards it.
- **Booking flow**: PaymentIntent `app/api/stripe/payment-intent/route.ts:362`;
  webhook `:1017`, reservation `:1699`, `POST` `:2899`.
- **Money rules**: template rules. Owner's cancellation policy (2026-09-08,
  `CLAUDE.md`): cancelled 30+ days out, the balance is not charged and the
  deposit is kept; within 30 days, due in full; refunds are manual in Stripe.
  `tests/policy-consistency.test.ts` holds every guest surface to it.
- **Known risk named by the site**: on a cancellation the Guesty webhook awaits
  `handleCancelledReservationBalance()` with no time cap
  (`app/api/guesty/webhook/route.ts:320`); it scans every balance blob and can
  outgrow Svix's 15 s window as volume grows (`CLAUDE.md`).
- **Crons**: template set, template schedules; a `vercel.json` with crons also
  exists but Netlify is the host.
- **Admin auth**: 400-day session (`lib/admin-auth.ts:19`).
- **Supabase**: own project; template six tables
  (`supabase/migrations/20260722000000_guesty_booking_tables.sql`) plus the
  three Boom-era latency tables.
- **Email**: Resend, sends from `enjoyuniquestays.com` as "Treetop Escapes".
  GHL and Meta env vars deliberately empty until the owner supplies Treetop's
  own (`CLAUDE.md` Gotchas).
- **Display-only card price**: `lib/card-prices.ts` shows an "Avg. $X/night"
  from past direct bookings; no money file may import it (`CLAUDE.md`).
- **Tests**: 235 vitest tests (`CLAUDE.md`).

### Stay Saluda

`hgmwebteam/stay-saluda`, read on `origin/guesty-migration` `83582d1`
(2026-10-21). staysaluda.com.

- **Which branch**: GitHub's default branch is `initial-import` (last commit
  2026-08-27) and `main` stops at 2026-07-08; both still carry `lib/boom.ts`
  and no `lib/guesty.ts`. `guesty-migration` is 98 commits ahead of
  `initial-import`, holds the Guesty code its `CLAUDE.md` describes, and is
  where PRs #1 and #2 were merged. Treetop's `CLAUDE.md` calls Saluda's Guesty
  design production. Netlify's production branch was not checked.
- **PMS**: Guesty since 2026-07; 13 cabins; tenant-wide account (~290
  listings) scoped by `lib/stays.ts`.
- **Payments**: Stripe, shared with Treetop and Guesty's own OTA charges.
  `isOurBookingPI` (`lib/stripe.ts:47`) is a positive signature plus the
  absence of Guesty's; Saluda has no `site` marker of its own (the siblings
  carry the isolation).
- **Booking flow**: PaymentIntent `app/api/stripe/payment-intent/route.ts:362`;
  webhook `:968`, reservation `:1726`, `POST` `:3024`.
- **Money rules**: template rules (plan rule `lib/pricing.ts:86`).
- **Crons**: template set and schedules; `vercel.json` crons also present.
- **Admin auth**: 400-day session (`lib/admin-auth.ts:19`).
- **Supabase**: template six tables plus the three latency tables
  (`supabase/migrations/20260722000000_guesty_booking_tables.sql`).
- **Lineage**: ported from The Cohost Company; the Guesty template was cut
  from this repo.

### Aranya Resorts

`hgmwebteam/Aranya-Stays` main `fb6a650` (2026-10-29). stayaranya.com.

- **Stage**: a coming-soon site (`/`, `/collab`, `/more-info`, `/privacy`).
  No booking system chosen; Guesty, Stripe and the money path are not set up
  (`CLAUDE.md`, "Current stage").
- **Engine**: the template's `lib/*`, `app/api/**` and
  `netlify/functions/*` ship unchanged (99 of 106 template files
  byte-identical) and nothing links to them.
- **Forms**: `POST /api/leads` (`app/api/leads/route.ts:44`) stores a row in
  Supabase `aranya_leads` (`db/leads.sql:14`, RLS on); the project is shared,
  hence the prefix. Nothing emails a lead yet.
- **Scheduled functions**: the template's five, including
  `process-second-charges`, are still in the repo, so Netlify registers them on
  deploy. With no Stripe or Guesty keys they cannot move money. Their Netlify
  state was not checked.
- **Admin auth**: template 7-day session; `/admin` is not linked.

---

## Hostaway family

### The engine as the Hostaway template ships it

Template: `ai-website-template-hostaway` main `3e5b019` (2026-08-18), engine
pinned to Taberg Falls `7238f0a`. Docs: `README.md`, `OPERATIONS.md`,
`UPSTREAM.md`, `SETUP.md`, `NEW-SITE-CHECKLIST.md`. One file brands a site:
`site.config.ts`.

**Booking flow**

1. Quote and calendar live from Hostaway.
2. `POST /api/stripe/payment-intent` (`app/api/stripe/payment-intent/route.ts:32`)
   creates the PaymentIntent (`:200`).
3. PATCH saves contact details and re-checks availability.
4. Stripe webhook creates the reservation after capture
   (`app/api/stripe/webhook/route.ts:20-41` lists the order;
   `handlePaymentIntentSucceeded` `:435`, `findOrCreateReservationForPaymentIntent`
   `:806`). The deposit is written to Hostaway as a paid offline charge
   (`:43-62`).

**Money rules**

- 50% now, balance 30 days before check-in; if that date is today or past,
  100% now (`app/api/stripe/payment-intent/route.ts:174-178`).
- Taxes only from Hostaway `priceDetails`; reservations carry the verbatim
  payment ledger (`UPSTREAM.md:54-55`).
- **Automatic refund of the deposit** when the dates were taken between
  checkout and payment (`app/api/stripe/webhook/route.ts:27`,
  `refundDeposit` `:68-76`). Taberg's booking doc adds the once-per-guest
  promo backstop as a second refund-and-decline path.
- Duplicate or stale balance-link payments are refunded automatically
  (`lib/balance-recovery.ts:430`).
- Cancellations are never auto-refunded; declined balance cards are never
  re-charged automatically (`OPERATIONS.md:22-49`).

**Webhooks**: Stripe `POST /api/stripe/webhook` (`:1157`;
`payment_intent.succeeded` `:1180`, `charge.refunded` `:1221`). Hostaway
`POST /api/hostaway/webhook` with `?secret=HOSTAWAY_WEBHOOK_SECRET` in the URL
(`app/api/hostaway/webhook/route.ts:19`, `:45-53`).

**Crons**: `process-second-charges` `0 8 * * *`
(`netlify/functions/process-second-charges.mts:6`), `sync-coupons` hourly
(`sync-coupons.mts:8`), `sync-listings` every 30 min (`sync-listings.mts:9`).
`OPERATIONS.md:16-17` says the balance is charged "by the hourly job"; the
code is daily.

**Admin auth**: `ADMIN_SECRET` sent as `x-admin-secret`, kept in the browser's
sessionStorage after login (`lib/admin-auth.ts:4-6`, `:24-32`).

**Supabase** (optional; `db/schema.sql`): `coupons` (`:21`),
`coupon_redemptions` (`:51`), `listing_cache` (`:119`), `listing_settings`
(`:132`), `listing_rate_model` (`:159`). Money state in Netlify Blobs.

**CMS, email, forms**: Sanity optional, for editable email copy only
(`studio/schemaTypes/emailTemplate.ts`). Resend for all mail. GoHighLevel lead
capture and contact-on-booking, Meta/GA4/Hotjar, each off until its key is set
(`README.md:45-53`). 256 tests run in CI (`README.md:85-87`).

### Taberg Falls

`hgmwebteam/taberg-falls` main `336ab85` (2026-10-30). tabergfalls.com.
Already mapped in detail, with file:line and 25 silent-failure points, in the
repo's `docs/BOOKING-TO-PAYMENT.md` (PR #3, written against `d98df9c`). The
short version:

- **PMS**: Hostaway, six listings bound in `STAYS` (`lib/hostaway.ts:16-23`).
- **Payments**: own Stripe account. PaymentIntent
  `app/api/stripe/payment-intent/route.ts:200`; plan rule `:175-178`
  (50/50, balance at check-in minus 30 days, else 100%).
- **Webhooks**: Stripe `app/api/stripe/webhook/route.ts:1157`
  (`payment_intent.succeeded` `:1180`, `charge.refunded` `:1221`); deposit
  auto-refund on a double booking `:70`. Hostaway
  `app/api/hostaway/webhook/route.ts:50-59` (`?secret=`).
- **Crons**: charges daily 08:00 UTC, coupons hourly, listings every 30 min
  (same files as the template).
- **Admin auth**: template `x-admin-secret`. A team manual at `/manual`
  (gated pages: money, runbook, stack, diagrams) behind `lib/manual-auth.ts`.
- **Supabase**: template five tables (`db/schema.sql:21-159`).
- **Email**: Resend; `ADMIN_EMAIL` defaults to `info@tabergfalls.com`
  (`lib/email-templates.ts:15`, per the booking doc). Sanity for email copy.
- **Drift from template**: small. Webhook +2 lines, payment-intent +19,
  process-pending +167, `lib/hostaway.ts` +227, Hostaway webhook +243; plus
  `lib/balance-adjust.ts`, `balance-math.ts`, `balance-scan.ts`, `promo.ts`,
  `stripe-bookings.ts`.

### Flohom

`hgmwebteam/flohom` main `3495214` (2026-10-29). flohom.com, 17 houseboats.

- **PMS**: Hostaway (`lib/hostaway.ts`, `STAYS` maps `flohom-NN` slugs).
- **Payments**: **one standalone Stripe account per listing**. Keys are
  resolved by Hostaway listing id at runtime (`lib/stripe.ts`); checkout loads
  the right publishable key from `GET /api/stripe/config/[listingId]`; each
  account has its own webhook at `/api/stripe/webhook/<listingId>`
  (`README.md`, "Per-listing Stripe"). A listing with no keys shows "Request
  to book" instead of payment.
- **Booking flow**: `POST /api/stripe/payment-intent`
  (`app/api/stripe/payment-intent/route.ts:33`, create `:232`) on that
  listing's account; webhook `POST /api/stripe/webhook/[listingId]`
  (`route.ts:1377`; `payment_intent.succeeded` `:1440`, `charge.refunded`
  `:1481`) creates the Hostaway reservation and queues the balance.
- **Money rules**:
  - Balance is charged **1 day** before check-in
    (`lib/booking-terms.ts:28`), not 30. Pay in full when that day is today
    or past (`payment-intent/route.ts:212-213`).
  - The deposit is never refunded by the site: a paid booking that cannot be
    created alerts the team to refund in that listing's Stripe
    (`webhook/[listingId]/route.ts:70`, `:700`, `:784`). Stale or duplicate
    balance-link payments are refunded automatically
    (`:456` → `lib/balance-recovery.ts:425`).
  - Cancellation tiers come from Hostaway; the fallback is 100% at 60+ days,
    50% at 30+ days (`lib/cancellation-policy.ts:48-50`).
- **Crons** (`netlify/functions/`): balance charges every 3 h
  (`process-second-charges.mts:17`; the README's architecture table still says
  daily 08:00), refund copy `45 */3` (`refund-copy.mts:6`), refund follow-ups
  `30 */3` (`refund-followups.mts:11`), staff payment report `0 12,13`
  (`staff-payment-report.mts:2`), Hostaway balance field hourly at `:40`
  (`sync-balance-field.mts:4`, writes only when
  `HOSTAWAY_BALANCE_FIELD_SYNC=1`), coupons hourly, listings every 30 min,
  reservations every 15 min.
- **Admin auth**: `ADMIN_SECRET` password, plus an email sign-in (15-min link,
  12-hour session, allowlist) that stays off unless `ADMIN_EMAIL_SIGNIN=1`
  (`lib/admin-access.ts:3-38`, TTL `:32`).
- **Supabase** (`db/schema.sql`): `coupons` (`:21`), `coupon_redemptions`
  (`:68`), `listing_cache` (`:142`), `listing_settings` (`:155`),
  `listing_rate_model` (`:180`).
- **CMS**: Sanity, articles and team members (`sanity/schemaTypes/`,
  `sanity.config.ts`), revalidated by `app/api/revalidate/route.ts`.
- **Email and forms**: Resend. Marina and FLOwnership inquiries go to "FLOHOM
  Bridge", which delivers to the client's Zoho CRM, plus a sales email
  (Zapier removed 2026-10-29, REQ-5994; `README.md`, "Website lead forms").
  Also contact, newsletter, join-team, influencer-request and
  booking-request routes under `app/api/`.

### AwayFrames

`hgmwebteam/awayframes` main `b475a17` (2026-08-06). See "Unfinished": the
repo is the unbranded Hostaway template ("Lush Hollow"), money files
byte-identical to the current template. Nothing client-specific to map.

---

## Stay on 30a (Guesty Pay)

`hgmwebteam/stay-on-30a` main `542d6b7` (2026-10-28). stayon30a.com, about
140 Guesty listings (`OPERATIONS.md:86`, `:335`). Rules: `Resources/CLAUDE.md` (imported by the root
`CLAUDE.md`), which lists the money, booking and webhook files as off limits
by default. Plain-language ops: `Resources/OPERATIONS.md`, cited below as
`OPERATIONS.md`.

- **PMS**: Guesty Open API (listings, mirrors) and Booking Engine API (quotes,
  payment schedule, the charge). Collections are Guesty tags on an approved
  list (`OPERATIONS.md:279-290`).
- **Payments**: **Guesty Pay** (provider `amaryllis`), not Stripe. Card fields
  are an iframe from `pay.guesty.com`; card data never reaches the site
  (`OPERATIONS.md:23-41`).
- **Booking flow**: `POST /api/book` (`src/app/api/book/route.ts:446`) reads
  the quote and Guesty's payout schedule, reconciles it
  (`src/lib/schedule.ts`), then calls `instantCharge` (`route.ts:769`) →
  BEAPI `POST /api/reservations/quotes/{id}/instant-charge`
  (`src/lib/guesty-booking.ts:75`, `:1285`), dispatched once with no retry.
  That one call charges the card and creates the reservation; if the charge
  fails, no reservation is created (`src/lib/guesty-booking.ts:1275-1277`).
- **Money rules**:
  - Guesty runs the 50/50 schedule, not a site cron: more than 30 days out,
    50% now and 50% 30 days before; 30 days or less, full now
    (`OPERATIONS.md:43-54`). The site's own copy of the rule
    (`src/lib/pricing.ts:95`, `src/lib/schedule.ts:257`) is used to check
    Guesty's schedule and alert on disagreement.
  - The charge call has no amount field. Whether Guesty takes 50% or 100% is
    **unverified**: the gate that blocked dispatch was removed at the owner's
    instruction, and the first real booking is the measurement
    (`src/lib/guesty-beapi.ts:157-189`). Comments in
    `src/lib/guesty-booking.ts` (`:21-24`, `:1159`, `:1265-1266`) still say
    the charge does not dispatch; the function body below them now does
    (`:1325`).
  - The site never refunds; a human does it in Guesty (`Resources/CLAUDE.md`
    rule 4).
  - Eight Guesty account fees are not applied to direct bookings; 14 listings
    carry a $250-per-pet fee (`OPERATIONS.md:68-73`, `:83-86`; counts move,
    re-measure before quoting).
- **Webhooks**: Guesty `POST /api/guesty/webhook`
  (`src/app/api/guesty/webhook/route.ts:202`), Svix signatures verified in
  `src/lib/guesty-webhook-verify.ts:427`. Sanity
  `POST /api/sanity/revalidate` with `x-sanity-secret`
  (`src/app/api/sanity/revalidate/route.ts:45`). No Stripe webhook.
- **Crons**: `warm-calendar.mts` every 15 min (`:103`), `sync-listings.mts`
  daily at 10:07 UTC (`:86`). `OPERATIONS.md:158` says weekly, Mondays 08:07;
  the code says daily. `/api/cron/reconcile` exists
  (`src/app/api/cron/reconcile/route.ts:231`) but no scheduled function calls
  it (`OPERATIONS.md:245` says no daily reconciler yet).
- **Admin auth**: password, Google OAuth and email magic link
  (`src/app/api/admin/auth/*`), all behind an allowlist of `hiddengem.media`
  plus two named client addresses (`src/lib/admin-allowlist.ts:36-39`);
  400-day session (`src/lib/admin-auth.ts:66`). The Sanity Studio is embedded
  at `/admin/studio`.
- **Supabase** (`db/schema.sql`): `coupons` (`:14`), `coupon_redemptions`
  (`:47`), `listings` (`:76`), `reservations` (`:93`), `payments` (`:121`),
  `listing_calendar` (`:158`), `listing_reviews` (`:207`), `admin_users`
  (`:272`), `redirects` (`:299`), `influencer_pages` (`:372`),
  `influencer_homes` (`:393`). Booking state and locks in Netlify Blobs.
- **CMS**: Sanity for the blog, concierge services, booking add-on images and
  form routing (`studio/schemaTypes/`).
- **Email and forms**: Resend (`src/lib/send-email.ts:38`), sending domain
  `stayon30a.com`. Contact and signup forms email via Sanity-driven routing
  (`src/app/api/contact/route.ts:433`, `src/app/api/signup/route.ts:404`);
  a GoHighLevel form iframe (`src/lib/ghl-form.ts:33`); concierge and survey
  routes.
- **Docs drift**: `OPERATIONS.md:9-11` and `:303-304` still describe the
  rebuild as pre-launch with hosting not configured; the registry lists the
  Netlify site `stay-on-30a-hgm` serving stayon30a.com.

---

## Shared vs drifted

Measured by blob hash across the repos read above.

**What is still shared**

- Inside the Guesty family only four engine files are byte-identical in every
  live site and the template: `lib/quote.ts`, `lib/charges-cas.ts`,
  `app/api/guesty/quote/route.ts`, `app/api/guesty/availability/route.ts`.
  `lib/pricing.ts` is identical in the template, LRL, Inspired and Aranya;
  Paradise (+20 lines), Treetop (+4) and Saluda (+34) differ.
- In the Hostaway family AwayFrames equals the template; Taberg is close to
  it; Flohom shares only the 12 non-money files listed under Lineage.
- Cross-family, nothing in the money path is shared: the Guesty and Hostaway
  engines were written separately (the Stripe webhook is 2,607 lines in the
  Guesty template and 1,469 in the Hostaway template).

**What has drifted**

- Every Guesty-family money route differs per site. Stripe webhook vs
  template: Inspired +272, LRL +527, Paradise +251, Treetop +370, Saluda +335
  lines. Balance job (`process-pending`): +100 to +426. Guesty client
  (`lib/guesty.ts`): +382 to +1,238. Fixes land in one site and are not
  ported to the template or the siblings.
- Neither template has moved since mid-August (Guesty 08-13, Hostaway 08-18).
  Later fleet-wide changes, such as the 400-day admin session (five sites,
  2026-10-21), the guest survey route, staggered cron minutes and LRL's extra
  money guards, are not in the Guesty template.
- **Refund policy differs by family.** Guesty family: no `refunds.create`
  call exists in the code at all; every refund is a human's. Flohom: never
  refunds a deposit, but refunds stale or duplicate balance-link payments
  itself. Hostaway template, Taberg and AwayFrames: the webhook refunds the
  deposit itself when the dates were taken, and stale link payments too.
  Every family leaves cancellation refunds to a human.
- **Balance timing differs**: check-in minus 30 days (Guesty family, Hostaway
  template, Taberg), 1 day (Flohom), Guesty's own schedule (30a).
- **Admin auth has four schemes**: HMAC cookie with a 7-day or 400-day
  session (Guesty family), a password held in sessionStorage and sent as a
  header (Hostaway template, Taberg), password plus optional email sign-in
  with a 12-hour session (Flohom), and password + Google + magic link behind
  an allowlist (30a).
- **Three Supabase schemas**: Guesty six tables (+3 latency tables on the
  Boom-era sites), Hostaway five tables, 30a eleven tables.
- **Timezone** is a money input (the 30-day boundary): Chicago for LRL and
  Paradise, New York for the rest of the Guesty family.
- **Shared accounts couple the sites.** One Stripe account serves five Guesty
  sites plus Ridge & Falls, so each site's isolation marker
  (`metadata.site`, `accountId`) is load-bearing and Saluda depends on its
  siblings to carry them. Guesty token mints are capped at about 5 per
  rolling 24 h per client id, and that id is shared by Treetop and Saluda, and
  by LRL and Ridge & Falls (their `CLAUDE.md`s).
- **Leftovers**: Saluda strings in the Guesty template engine; `lib/boom.ts`
  shim and Boom-era tables in Paradise; `vercel.json` crons in Treetop and
  Saluda although Netlify is the host; a legacy
  `checkout.session.completed` handler in every Guesty-family webhook; doc
  and code disagree on cron timing in the Hostaway template, Flohom and 30a.

## What a clean template should keep

My recommendation from the above, not a decision anyone has made. Any change
to a live site's money path goes to Leshan first.

**Keep, as the Guesty template already states it**

1. The server prices every charge from the PMS quote; the client total is only
   a drift check.
2. The Stripe webhook is the only code that creates a reservation, after
   capture, behind an idempotent claim / compare-and-swap record in Netlify
   Blobs, with a durable debt record written before any status or email.
3. The 30-day plan rule computed in the property's timezone from one config
   value, decided once per PaymentIntent and never flipped.
4. The balance job's layered double-charge guards (charging marker before
   create, idempotency keys, reconcile before any fresh charge, only
   `succeeded` finalizes, no auto-retry of a declined card).
5. A registry file that scopes a tenant-wide PMS account and gates the money
   path, plus `verify:registry`.
6. Supabase with RLS on and no policies; secrets never `NEXT_PUBLIC_`;
   `netlify.toml` function timeouts; Guesty token shared through Blobs.
7. The verification kit: `verify:brand` (extended to `.mts`),
   `verify:registry`, `verify:golive`, a money-file seal like Inspired's A0,
   and the behavioural tests (LRL 250, Treetop 235, Hostaway template 256).

**Pull back in from the sites**

8. LRL's newer money guards (`refund-marker`, `phantom-balance`,
   `overlap-scan`, `payments-scope`).
9. A required site marker on every PaymentIntent (`BRAND.siteId` as LRL does),
   not an optional one, since Stripe accounts get shared.
10. The 400-day admin session, the guest survey route the portal reads,
    staggered cron minutes and Inspired's token-renew job.
11. One lead-form route that stores to Supabase and forwards to GoHighLevel
    (Aranya's `/api/leads`, Paradise's `/api/inquiry`).

**Decide once, then make it config**

12. One refund policy for declined bookings across both families (today the
    families disagree).
13. Deposit share, balance lead days and cancellation tiers as config values
    (Flohom's 1-day balance is a real client difference, not drift).
14. Per-listing Stripe (Flohom) as an option of the same engine rather than a
    fork.
15. One admin auth scheme.

**Drop**

16. The legacy `checkout.session.completed` path, Boom shims and tables,
    `vercel.json` crons, and Saluda / Lush Hollow strings in engine files.

**Keep it current**

17. An `UPSTREAM.md`-style pin for the Guesty template like the Hostaway one
    has, and a regular port of site fixes back into each template; the
    Hostaway PMS template repo is empty and could be archived.
