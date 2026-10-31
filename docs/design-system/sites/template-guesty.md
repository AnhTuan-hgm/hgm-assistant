# Guesty template

`hgmwebteam/ai-website-template-guesty`, local folder `TEMPLATES /Ai Website - Template - Guesty`, read on
`origin/main` at `1e7d192` (2026-08-13, one commit). The working tree was not read. There is no live
site. PMS Guesty, payments the site's own Stripe, family "Guesty + own Stripe" (`registry/ai-sites.md`,
Lineage): a cut of Stay Saluda (`docs/NEW-SITE-GAUNTLET.md:56`, "fork from Stay Saluda template");
Little River Landing, Inspired Retreats and Aranya were cloned from it. This file is the baseline: what
every Guesty site inherits, so each row under "What to fix" is fixed once here. Read 2026-10-30
(evening, America/Toronto). Not checked: the build (not run), any rendered page (nothing was served or
measured), and how each clone has changed what it inherited (see that site's own file).

The template ships the engine and the tokens, not a design. `README.md` splits the code into Engine,
Config and Design, and the design files are marked `DESIGN-PASS TARGET`: `SiteChrome`, `StayCard`,
`PhotoGallery`, `QuickTour`, `AmenityList`, `ThingsToKnow`, `LeadPopup` (returns `null`,
`components/LeadPopup.tsx:5`), `SignupBand`, `/stays`. `app/globals.css` is Saluda's whole stylesheet
with the brand name taken out (lines 21 to 141, `:root` and its phone overrides, match Saluda's but
for one comment), so it styles
classes the template no longer renders (`.card-nav`, `.hscroll`, `.bk-rev-*`, `.about-intro-*`,
`.gallery-grid`) and none of the classes the stubs do render (`.ss-header`, `.ss-footer`,
`.stays-grid`, `.stays-cats`, `.pg-grid`, `.quick-tour`).

## Brand slot

| Token | This site | Source |
| --- | --- | --- |
| `--brand` ramp | `b1` green, 13 steps plus `--b1-800-80`: `#FAFBF8` (25), `#A3C294` (300), `#4D7040` (600), `#090D08` (975) | `app/globals.css:22-26` |
| `--secondary` ramp | `s1` warm tan `#FDFBF6` to `#1F0F09` (600 `#C66F30`), and a third ramp `s2` slate `#F8FAFC` to `#101419` | `app/globals.css:28-38` |
| `--accent` (primary fill) | `.btn-primary`: `--brand-solid` `#4D7040` (b1-600), label `--s1-50` `#FCF8F0`. 5.66:1 under white, 5.35:1 under its own label; hover b1-700 6.86:1. Clears 4.5:1; b1-500 `#658E54` (3.78:1) would not. The site's own `--accent` is amber `#DDA15E`, 2.25:1 under white: a title and link colour (8.52:1 on `--bg`), never a fill | `app/globals.css:238-240`, `:58`, `:59` |
| `--font-display` | Baskervville 400, roman and italic, behind a digits-only "DM Sans Numerals" face | `app/globals.css:12-19`, `:90`; `app/layout.tsx:10-16` |
| `--font-body` | DM Sans 400 to 700 | `app/globals.css:91`; `app/layout.tsx:18-23` |
| `--font-accent` (extra) | Lora 500, roman and italic, for italic subheads (`--gold-sub` `#F0DAB8`) | `app/globals.css:95`, `:61`; `app/layout.tsx:25-31` |
| `--radius-button` | `full` | `app/globals.css:229` |
| `--radius-card` | none set: `StayCard` is an unstyled stub. Panels use `3xl` (booking card) and `2xl` (modal, calendar) | `components/StayCard.tsx:10-18`; `app/globals.css:434`, `:507`, `:376` |
| `--button-case`, `--button-tracking` | mixed: `.btn-primary` none and 0; `.btn-outline` uppercase, weight 500, 0 | `app/globals.css:223-251` |

## Token drift from tokens.css

| Area | tokens.css | This site | Source |
| --- | --- | --- | --- |
| Neutrals | `--n-25` to `--n-975`, light roles | same hexes as `--nn-*`; roles are a dark theme: `--bg #0F0F10`, `--ink #FAFBF8`, `--ink-soft #A3A3A3` (7.59:1 on `--bg`), `--line` white 17% | `app/globals.css:41-62` |
| `text-xs` to `text-xl` | 12/18, 14/20, 16/24, 18/28, 20/30 | 13/19, 15/21, 17/25, 19/29, 21/31 ("every step raised 1px per request") | `app/globals.css:69-74` |
| `display-xs` to `2xl` | 24/32, 30/38, 36/44, 48/60, 60/72, 72/90 | 25/33, 31/39, 37/45, 49/61, 61/73, 73/91 | `app/globals.css:75-80` |
| Display on phones | pairs kept; headings step to another pair | `xs` 22/28, `sm` 25/32, `md` 27/34, `lg` 32/40 below 768px | `app/globals.css:123-130` |
| Phone small-text lift | `xs` 16/22, `sm` 16/24 below 768px | the same (tokens.css took it from here) | `app/globals.css:136-141` |
| `vw` clamps | none | listing H1 `clamp(var(--display-sm), 4vw, var(--display-lg))`; confirmation H1 at `5vw` | `app/property/[slug]/page.tsx:177`; `app/confirmation/page.tsx:94` |
| Display line height and tracking | the pair; -2% from `display-md` | `.display` 1.12 and -0.01em for every size; inline -1px, -0.7px | `app/globals.css:203-211`; `app/property/[slug]/page.tsx:177`, `:299` |
| Off-scale sizes | scale only, 12px floor | listing H2 24px (its own `display-xs` is 25); `.bk-day-price` 11px (16px on phones); book bar price 21px, its button 15px; review quote 54px | `app/property/[slug]/page.tsx:66`; `app/globals.css:391`, `:395`, `:555`, `:557`, `:569` |
| Eyebrow | `text-sm`, uppercase, one tracking | `text-md` (17px), 5.28px tracking (0.31em), case not set | `app/globals.css:213-221` |
| Off-grid spacing | 4px steps | `.btn` 14px 28px, so 53px tall at 17/25; booking card 26px; accordion rows 17px; mobile summary 16px 18px, gap 14px; 66px spacer | `app/globals.css:228`, `:434`, `:534`, `:339-341`; `app/property/[slug]/page.tsx:148` |
| Section padding | 64px, 96px from 1024px | `.section` 96px, 64px below 768px; listing sections 36/36; "You May Also Like" 72/96 on every width | `app/globals.css:272-273`; `app/property/[slug]/page.tsx:49-54`, `:297` |
| Container | 1280px, 16px, 32px from 768px | 1184px; 16px, 32px from 768px; checkout 1080px, confirmation 760px | `app/globals.css:83-84`, `:103-105`; `app/checkout/page.tsx:58`; `app/confirmation/page.tsx:89` |
| Radius scale | UUI | same names and values, no `--radius-none` | `app/globals.css:65-67` |
| Shadows | UUI `xs` to `3xl` | two dark-theme shadows, `--shadow-card` and `--shadow-float`, plus inline ones (calendar `0 22px 52px`, modal `0 28px 70px`) | `app/globals.css:99-100`, `:376`, `:507` |
| Breakpoints | 768, 1024 | 560, 767/768, 1023 | `app/globals.css:518`, `:103`, `:328` |
| 16px inputs below 1024px | yes | promo 16px; checkout fields `text-md` (17px) | `app/globals.css:490`; `components/CheckoutFlow.tsx:748-755` |
| `overflow-x` | `clip` on `html` and `body` | `clip` on both | `app/globals.css:154`, `:163` |

## Header

### Desktop
`components/SiteChrome.tsx:26-34`: a plain `<header class="ss-header">` holding the brand name as text
and a "Primary" nav of Stays plus up to six property names (`getStays().slice(0, 6)`, `:30`). No logo
image, no Book Now, no dropdown or mega menu, and no CSS for `.ss-header` anywhere, so it renders as
unstyled inline links in normal flow: not fixed, not transparent, no scroll behaviour. Yet the listing
and checkout pages open with a 66px spacer for a fixed header (`app/property/[slug]/page.tsx:148`,
`app/checkout/page.tsx:57`), Saluda's header height. The footer (`:38-45`) links `/terms` and
`/privacy-policy`, routes the template does not have.

### Phone
None: no breakpoint, no menu button, no sheet. The same links wrap at their text size; tap targets are
the text line (25px at 17px). Not measured.

## Homepage order

None. There is no `app/page.tsx` at `1e7d192` (`app/` holds `admin`, `api`, `checkout`,
`confirmation`, `property`, `stays`, `globals.css`, `layout.tsx`), so `/` has no route. Live: no live site.

Against the README's 13-step skeleton all 13 are missing, and the components for most of them too
(hero, search pill, Featured In, offers, map, reviews, Instagram, newsletter, thank-you). The gauntlet's
Stage 1 still tells a clone to delete Saluda's `app/local-favorites`, `guidebook`, `add-ons` and
`about-us` (`docs/NEW-SITE-GAUNTLET.md:60`), which are already gone. Every clone therefore builds its
homepage from scratch or from Saluda, which is why Saluda, Inspired Retreats, Little River Landing and
Aranya each differ.

## Results page

`/stays`, `app/stays/page.tsx:86-126`, using `StayCard`. An H1 "Stays", a count line ("N of M
properties", then "available <checkin> → <checkout>" and "(N hidden by your filters)", `:90-94`), collection links
when there is more than one group (`:95-104`), then one section per collection with a `stays-grid`
(`:107-118`). Dates and guests come from the address (`checkin`, `checkout`, `guests`, `category`,
`:38-43`); there is no search bar on the page to set them. No map, sort, filter chips or list/map
toggle. States: results; empty ("No properties match those filters. Clear filters", `:120-124`); no
loading or error file (no `loading.tsx`, no `error.tsx`). Phone: no rules; the grid has no CSS.

## Listing page

`/property/[slug]`, `app/property/[slug]/page.tsx`. Order (`:157-311`): `BookedBanner`; gallery band
(`PhotoGallery`, a stub that prints up to 12 `<img>` in an unstyled `.pg-grid`, no lightbox,
`components/PhotoGallery.tsx:8-13`); then two columns `minmax(0, 1fr) 380px`, gap 56 (`:166-169`).
Left: title block (eyebrow "<type> in <city>", H1, guests, beds, baths with 15px icons, `:173-187`),
facts strip (check-in, check-out, minimum stay, `:190-196`), About this place with a Lora italic
subhead (`:199-209`), Quick Tour (`QuickTour`, six unstyled images, `:213-218`), What this place
offers (`:221-224`), Availability (`AvailabilityCalendar` and `MobileBookingSummary`, `:227-235`),
Where you'll be (a live 360px OpenStreetMap or Google iframe, not click-to-activate, `:238-266`),
Things To Know (accordion, `:269-276`). Right: `BookingWidget` (`:281-288`), hidden below 1024px
(`app/globals.css:328-333`). Then `MobileBookingBar` (`:292`) and You May Also Like (three
`StayCard`s, `:296-311`). No reviews block, though `.bk-rev-*` is styled (`app/globals.css:560-578`).

Booking card (describe only, `components/BookingWidget.tsx:218-450`, `app/globals.css:430-491`): sticky
at 96px, 26px padding, `3xl` radius, a price line, Check In and Check Out side by side over a Guests
stepper (32px buttons, 44px on phones), a one-month calendar inside the card, banners (available,
unavailable, note), Reserve, "Book direct & save 10–15% vs. Airbnb/VRBO", price lines, promo code.
Book bar below 1024px (`components/MobileBookingBar.tsx:57-87`): "$X / night" and Check Availability
(a jump to `#availability`), or the total and nights with Reserve; "…" while pricing.

## Checkout page

Reference only (booking and money flow). `/checkout`, `app/checkout/page.tsx:55-72` and
`components/CheckoutFlow.tsx:341-490`. The site header stays, with the 66px spacer. "← Back to <stay>"
and an H1 "Confirm your stay" (`clamp(var(--display-sm), 4vw, var(--display-md))`). Two columns
`minmax(0, 1fr) 380px`, gap 40 (`:353-354`): left, one panel with Your details then Payment (Stripe
Elements); right, a summary sticky at 96px (16:10 photo, name, "<city>, NC", check-in, check-out,
guests, price lines, Total, payment schedule, promo). States: "Preparing secure payment…", "Fetching
your price…", whole-panel "Those dates just got away" and "Checkout hit a snag" (`:307-331`), a
canceled-payment notice (`:343-350`). Below 1024px one column, form first (`app/globals.css:359-361`).

## Against stays.md

| Component | Match / Partly / Miss / n/a | What differs |
| --- | --- | --- |
| Search pill | Miss | none in the template |
| Range calendar | Partly | `AvailabilityCalendar` on the listing: two months, 52px days (64 on phones), selected `--b1-950`, range band `#C8D6C0`, booked pink, legend; no today mark. `RangeCalendar.tsx` ships unused |
| Guest picker | Partly | one "Guests" stepper in the booking card; `GuestsPanel.tsx` (adults, children, pets) ships unused |
| Phone sticky search | Miss | none |
| Desktop header and mega menu | Miss | unstyled text links, no Book Now |
| Phone header and menu sheet | Miss | none |
| Listing card | Miss | stub: photo, H3, "Starting at $X", facts; no frame, ratio or states |
| Search results page | Partly | count and collection links; no search bar, map, sort or styling |
| Listing page | Partly | the stays.md order with Quick Tour and a facts strip; no reviews; gallery unstyled |
| Booking card | Partly | the same parts and states; 26px padding, `3xl`, no `--field-h` fields |
| Book bar | Partly | below 1024px with safe area; Check Availability jumps instead of opening a sheet; does not slide away at the footer |
| Photo tour | Miss | no gallery grid, tour or viewer |
| Checkout | Partly | the same columns and summary; keeps the site header; form before summary on phones |
| Confirmation | Partly | centred title and buttons in a 760px column; no details table or dark bar; links `/local-favorites`, which the template lacks (`app/confirmation/page.tsx:214`) |

## Phone differences

- Below 768px: type tokens shrink (display 22 to 32px) and `xs`/`sm` lift to 16px
  (`app/globals.css:123-141`); `.section` drops to 64px (`:273`); container padding 16px; calendar
  months stack, day cells 64px, arrows and steppers 44px (`:394-401`, `:498-501`); `.card-nav` 48px
  (`:309-316`); gallery and modal grids fall to one column (`:364-366`, `:518`).
- Below 1024px: listing and checkout columns stack (`:328-333`, `:359-361`); the booking card hides and
  the mobile summary and book bar show (`:336-356`, `:550-558`); the listing page pads `body` 84px
  (`app/property/[slug]/page.tsx:316`).
- README phone rules: meets 2 (small text 16px), 3 (inputs 16 and 17px), 8 (no homepage animations;
  `prefers-reduced-motion` stops every animation and transition, `app/globals.css:586-589`) and 9
  (`overflow-x: clip`). Partly 1 (16px sides, but listing sections 36px and the closing band 72/96),
  5 (book bar uses `env(safe-area-inset-bottom)`, `app/globals.css:552`, but `viewport` has no
  `viewportFit: "cover"`, `app/layout.tsx:35-39`, so the inset reads 0 on iPhones; `body` padding
  instead of `scroll-padding-bottom`), 6 (booking controls 44px, but the header links are bare text)
  and 7 (one column, but no rails; `.hscroll` is styled and unused). Breaks 4 (the listing H1 is a
  `vw` clamp with line height 1.12, not a pair).

## What to fix

### Front end (a fix card on this site)
1. Swap the +1px type scale for the UUI pairs: `app/globals.css:69-80` to `--text-*` and `--display-*`
   with their `--lh` pairs (tokens.css Type); drop the phone display overrides at `:123-130` and step
   headings by breakpoint instead; keep the 16px lift at `:136-141`.
2. Rename the ramps into the brand slot: `b1` to `--brand-*`, `s1` to `--secondary-*`, and set the
   button fill as `--accent: var(--brand-600)` (`:238`). Move the amber `--accent` (`:59`) to a role
   such as `--link`, so no clone fills a button with a 2.25:1 colour.
3. Ship a real shell: replace the stub header and footer (`components/SiteChrome.tsx:26-45`) with the
   stays.md desktop header, phone header and menu sheet on `--header-h`, and make the 66px spacers
   (`app/property/[slug]/page.tsx:148`) read `--header-h`. Drop or add the `/terms` and
   `/privacy-policy` footer links (`:44`).
4. Ship a homepage: add `app/page.tsx` in the README's 13-step order with the search pill, Featured In
   and the phone sticky search, so clones stop rebuilding it from Saluda.
5. Build the stubs from stays.md: listing card (4:3, `--radius-card`, states) in
   `components/StayCard.tsx:10-18`; gallery, photo tour and viewer in `components/PhotoGallery.tsx:8-13`
   and `QuickTour.tsx`; results page styles for `app/stays/page.tsx:86-126` (`.stays-grid` has no CSS).
6. Put headings on pairs: the listing H1 clamp (`app/property/[slug]/page.tsx:177`) to `--display-md`,
   `--display-sm` on phones; `h2Style` 24px (`:63-70`) to `--display-sm`; `.display` line height and
   -0.01em (`app/globals.css:203-211`) to the pair and `--display-tracking`.
7. Buttons and spacing on the grid: `.btn` `14px 28px` (`app/globals.css:228`) to `--button-h-md` 40px
   and `--button-h-lg` 48px; one label case for every button (`.btn-outline` uppercase, `:248`);
   `.section` to `--section-y` 64/96 switching at 1024px (`:272-273`); container to 1280px (`:83`).
8. Replace `--shadow-card` and `--shadow-float` (`:99-100`) and the inline shadows with the UUI scale;
   dark bands take no shadow (README, Radius and shadows).
9. Add `viewportFit: "cover"` to `viewport` (`app/layout.tsx:35-39`) and a `scroll-padding-bottom`
   rule in place of the 84px `body` padding (`app/property/[slug]/page.tsx:316`).
10. Clean the brand leftovers a clone inherits: `'${BRAND.name}'` and `'https://${BRAND.domain}'` in
    single quotes render literally (`app/layout.tsx:33`, `:44`, `:63-64`, `:73`, `:92`); Saluda's description, address and coordinates
    (`:48`, `:100-108`) and "Saluda, North Carolina" on every listing (`app/property/[slug]/page.tsx:241`);
    the eyebrow at `text-md` 5.28px (`app/globals.css:213-221`) to `--text-sm`, one tracking.

### Goes to AnhTuan and Leshan
- Booking card, availability calendar and book bar on the system (selected days in `--accent` not
  `--b1-950`, `--field-h` fields, 24px padding, `.bk-day-price` 11px to `--text-xs`, 32px steppers to
  40px, book bar button 15px): `components/BookingWidget.tsx`, `AvailabilityCalendar.tsx`,
  `MobileBookingBar.tsx`, `app/globals.css:369-491`, `:550-558`.
- Checkout: its own bar instead of the site header and spacer (`app/checkout/page.tsx:57-72`), the H1
  clamp (`:68`), the summary first on phones (Saluda already does this), "<city>, NC" hard-coded
  (`components/CheckoutFlow.tsx:398`) and "Hi this site" in the request-to-book email (`:304`).
- Confirmation's "/local-favorites" button points at a route the template deletes
  (`app/confirmation/page.tsx:214`).
