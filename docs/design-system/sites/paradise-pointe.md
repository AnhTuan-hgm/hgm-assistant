# Paradise Pointe

`hgmwebteam/paradise-pointe`, read only from `origin/main` at `8ff4881`
(2026-10-21); the working tree was not read. Live site
https://stayparadisepointe.com read 2026-10-30 at 23:19 America/Toronto: it
serves this Next.js build (homepage, `/listings/`, `/property/the-grotto/` and
`/property/al-gsc-the-summit/`, saved under `.wt-design-study/paradise-pointe/`).
PMS Guesty since the 2026-08 migration (was BoomNow), Stripe on the shared EUS
account; family 1, "Guesty + own Stripe" (`registry/ai-sites.md`). Only the
listing data layer is "ported from Treetop Escapes" (`lib/boom.ts:1-7`). The
front end is its own: a pixel clone of the old Elementor site, with the hero
search, results card, listing page and checkout later matched to Treetop on the
owner's word. Where it equals Treetop this file says so and points at
[treetop-escapes.md](treetop-escapes.md). Not checked: computed styles in a
browser, `app/HomeFidelity.css` (226 lines), `GOAL.md`, the footer, the
`/all-listings-map-view/` page, `app/confirmation/page.css`, sort option labels.

## Brand slot

| Token | This site | Source |
| --- | --- | --- |
| `--brand` ramp | `--blue-*` `#fbfcfe` (25) to `#030508` (975), 13 steps with an extra 850 and no 950; Elementor `--primary` navy `#162438` sits off it | `app/globals.css:19`, `:24-36` |
| `--secondary` ramp | `--warm-*` amber `#fefbf5` to `#090402` with extras 550 and 850, "the CTA + accent family"; Elementor `--secondary` gold `#d4ae40` off it | `app/globals.css:20`, `:39-52` |
| `--accent` | No single fill. Booking card and book bar use `--blue-600` `#2a6f9f` with `#fbfcfe`: 5.28:1, under white 5.42:1, and it is the lightest blue step that clears 4.5:1 (500 is 3.74:1). Hero SEARCH is `#1a1a1a` with gold `#d6b16e` (8.60:1); results Search `#000` with white; pills `#333438` with amber `#eea249` (5.86:1). No warm step works under white below 700 (4.88:1; 500 is 2.51:1) | `components/property/BookingWidget.css:297`; `app/globals.css:1309-1327`, `:322-337`; `components/ListingsBrowser.css:149-170` |
| `--font-display` | Lora 400 to 700, normal and italic | `app/globals.css:76`; `app/layout.tsx:20-29` |
| `--font-body` | DM Sans 400 to 700. The h1 asks for 800, which is not loaded, so it renders at 700 | `app/globals.css:77`, `:81`; `app/layout.tsx:31-37` |
| `--radius-button` | `full` (`.btn`, pills at 100px); results Search and phone hero fields 8px | `app/globals.css:363`, `:330`; `components/ListingsBrowser.css:165`; `app/globals.css:3431-3440` |
| `--radius-card` | 12px inline on the results card (Treetop's), `--radius-xl` 16 on mega cards | `components/property/PropertyCard.css:18`; `app/globals.css:844` |
| `--button-case`, `--button-tracking` | Mixed: hero SEARCH uppercase at 0; results Search uppercase 0.02em; sticky SEARCH uppercase 0.14em; Learn more uppercase; header Book Now and pills none | `app/globals.css:1324`, `:378`; `components/ListingsBrowser.css:160-161`; `components/MobileStickySearch.css:191-194` |

## Token drift from tokens.css

| Area | tokens.css | This site | Source |
| --- | --- | --- | --- |
| Neutrals | `#FCFCFC` to `#0A0A0A` | own ramp `#fafafa` to `#0a0a0a` with extra 450, 550, 650 steps; most steps differ (100 `#ededed`, 500 `#999999`) | `app/globals.css:55-70` |
| Type tokens | `--text-*`, `--display-*` | none in `globals.css` (README confirmed); named sizes instead. `--text-*` exist only in the checkout island | `app/globals.css:79-97`; `app/checkout/page.css:57-64` |
| Body | 16/24 | `--body-size` 17/24; `--copy-size`, `--small-size` 16/24 | `app/globals.css:94-96` |
| Smallest | 12/18 floor | `--xs-size` 14/16; calendar weekdays 11px, days and hint 13px, guest note 13px | `app/globals.css:97`, `:1432`, `:1657`, `:1671`, `:1697` |
| h1 | display-xl 60/72 | DM Sans 40/40, weight 800, +1px, at 74% opacity; 24/32 on phones | `app/globals.css:81`, `:1188-1191`, `:5173-5177` |
| h2 | display-md 36/44 | Lora 48/56 at -1px; 32/40 on phones | `app/globals.css:82`, `:3340-3341` |
| Other headings | display steps | 36/48, 30/40, 24/40, 24/32, title 20/32; listing h1 36/48 | `app/globals.css:83-88`; `app/property/[slug]/page.css:121-125` |
| vw headings | none | none found in `globals.css` | grep of `app/globals.css` |
| Spacing | 4px grid | an 8px grid whose names are legacy: `--space-1` and `--space-2` are both 8, `--space-3` and `-4` both 16; booking card padding 26 | `app/globals.css:103-121`; `components/property/BookingWidget.css:28` |
| Section padding | 64 / 96 | 80 on most bands, 96/160 Location, 96/144 Local Favorites, 56 Collections, 64 Thank you, plus `min-height` 704 to 1072px; on phones 64 for About, Collections, Location, Local Favorites only | `app/globals.css:1846`, `:1998`, `:2209`, `:2456`, `:2920`, `:3468-3496` |
| Container | 1280, pad 16 / 32 | 1120, `.container` pad 24; header pad 24 below 1200; every band 16 on phones | `app/globals.css:100`, `:272-277`, `:1025-1029`, `:5451-5479` |
| Radius scale | UUI | same names, other values: `sm` 8 (UUI 6), `lg` 16 (10), `xl` 16 (12), `2xl` 24 (16), plus `pill` 100 | `app/globals.css:125-132` |
| Shadows | xs to 3xl | `--shadow-card`, `--shadow-panel`, `--shadow-soft`, plus Treetop's two-layer shadow inline on the results card | `app/globals.css:136-138`; `components/property/PropertyCard.css:24` |
| Breakpoints | 768, 1024 | 359, 479, 640, 767/768, 899, 1023/1024, 1199 | `app/globals.css:931`, `:1071`, `:3323`, `:3336`, `:3602`; `components/ListingsBrowser.css:781` |
| Phone lift | xs, sm to 16 | body stays 17; `--xs-size` 14 not lifted; calendar lifted to 16 | `app/globals.css:3336-3350`, `:3454-3460` |
| 16px inputs | below 1024 | results fields 17px; the comment says inputs are pinned at 16; checkout not checked | `components/ListingsBrowser.css:99`; `app/globals.css:89-93` |
| Overflow | `clip` on html and body | `overflow-x: hidden` on body, nothing on html | `app/globals.css:184-200` |

## Header

### Desktop

Fixed, `rgba(22,22,22,0.8)` with an 8px blur from the top of every page, deeper
`rgba(16,16,16,0.92)` once scrolled past 40px or off the homepage; 8px padding
round a 56px row; no hide on scroll (`app/globals.css:691-709`;
`components/SiteHeader.tsx:96-101`, `:162`). Logo 168 by 40 (`:190`). Nav:
Home, Stays, Things to Do, About Us at 17/24 weight 400, 40px tall, 8px 16px
padding (`app/globals.css:752-760`). Right: a 48px phone glyph and Book Now as
a white outline pill, 18px weight 400, 8px 32px, sentence case
(`:387-392`, `:954-967`). Book Now is hidden on the homepage at every width,
on `/listings/` below 1024 and on listing pages at every width, where the phone
goes too (`:1038-1051`, `:1082-1085`). Stays and Things to Do open on hover and
on click, close when the pointer leaves the header and on Esc
(`components/SiteHeader.tsx:116-125`, `:165`, `:207-223`). The Stays panel:
four collection cards with photo (216px tall), name and stay count, then "View
all listings" (blue 850), "First time" text and the $100 offer
(`app/globals.css:800-929`); two across below 1200px (`:931-943`).

### Phone

The burger (48px) shows below 1024 and the nav hides (`app/globals.css:969-978`,
`:1093-1100`). From 768 to 1023 it opens an in-header drawer: Home, Stays,
Things to Do, About Us, the phone, Book Now (`components/SiteHeader.tsx:291-320`).
Below 768 it opens the "Book Your Stays" popup: logo, four cabin cards, View
all listings, Quick Menu (five 48px rows), Follow Us (48px socials), on a scrim
with a corner close tab (`components/popup/BookStaysPopup.tsx:9-31`). Phone
row: burger, logo at 125px, phone, Book Now (8px 16px below 480px)
(`app/globals.css:3531-3551`, `:1071-1075`); on listing pages the burger moves right (`:1086-1091`). No search
button.

## Homepage order

1. Hero: video over a cover photo, 224px emblem, h1 "PARADISE POINTE", a
   divider, a Lora line, `HomeSearch` (`app/page.tsx:90-141`)
2. About, copy beside a three-tile collage with a video (`:147-200`)
3. Our Cabin Collections: four collection cards (not stays) in a 2 by 2 grid and
   a Check Availability pill (`:205-220`)
4. What We Offer?: six experiences in a video carousel (`:226-262`)
5. Where Are We Located?: a two-slide carousel, map art with facts, then a live
   Google Maps iframe and the resort map (`:265-349`)
6. An empty 50vh parallax photo band (`:355`)
7. Local Favorites carousel (`:361-405`)
8. What Our Guests Are Saying: stats row and Elfsight (`:409-440`)
9. Benefits of Booking With Us (`:444-485`)
10. Follow Us On Instagram, Elfsight (`:488-498`)
11. Plan Your Stay With Us Today!, BOOK NOW pill and a photo marquee (`:501-528`)
12. Sign Up & Get $100 Off (`SignupBand`, `:530`)
13. Thank You! (`:536-552`); footer from the layout; `MobileStickySearch` (`:558`)

Live (https://stayparadisepointe.com, read 23:19): matches, same h1, 11
section h2s and footer heading in this order.

All 13 README steps are here and in order, closer than Treetop: Offers (What We
Offer?) and Local favorites as cards are present. Differs: step 3 shows four
collections, not up to six stays; an extra empty parallax band between Location
and Local favorites; no Featured In row in the hero; no Book Now in the homepage
header at any width.

## Results page

`/listings/`, `app/listings/page.tsx` with `components/ListingsBrowser.tsx`.
Same model as Treetop (instant filter in the browser, trip mirrored to the
address, Start Over, count, bottom sheet on phones). Different: a three-column
bar of grey `#dddfe0` fields at radius 8 and a black uppercase 14px Search
(`components/ListingsBrowser.css:73`, `:89-111`, `:149-170`); collection chips
with live counts (`components/ListingsBrowser.tsx:566-580`); a working sort
select (`:614-627`); a spacer where live had a map toggle (`:630-632`). The map
lives on a separate page, `/all-listings-map-view/`
(`app/all-listings-map-view/page.tsx:4`, `:32`). Grid three across, two at 1024
and below, one at 640 and below (`components/ListingsBrowser.css:407-409`,
`:723-725`, `:781-791`). Card: `PropertyCard`, restyled on the owner's word to
Treetop's card (ground, border, 12px radius, two-layer shadow, lift on hover,
name 18/28 500), but the photo is 345:350 and arrows 40px, 48 on touch
(`components/property/PropertyCard.css:5-49`, `:90-102`, `:205-212`, `:230-257`). States:
"Checking availability…" in the count (`components/ListingsBrowser.tsx:611`),
an unverified-availability note (`:635-640`), empty with three messages,
including PMS down (`:642-659`); no `loading.tsx` route, unlike Treetop.

## Listing page

`/property/[slug]/`, `app/property/[slug]/page.tsx`. Treetop's model, see
treetop-escapes.md. Different: gallery `578fr 534fr` (`components/property/PhotoGallery.css:8`),
1:1 swipe on phones with Show all removed (`:94-101`, `:135`); rail 336px, not
380 (`app/property/[slug]/page.css:72`); title block first in the left column,
h1 Lora 36/48, type, place, bare stat numerals (`page.tsx:548-594`; `page.css:121-125`);
no facts strip; About this place, Quick Tour, Amenities, Availability with the
mobile summary (`page.tsx:607-649`); "Location", a short paragraph and a live
400px map iframe (`:656-692`; `page.css:186-189`); "Good to know", a five-panel
accordion from PMS and site copy (`:727-744`); guest reviews removed by the
owner (`:746-765`); the event venue (The Grotto) gets "Request More
Information" instead of Reserve (`:802-822`). Booking card: `--neutral-900`,
26px padding, sticky under the header from 1024 (`components/property/BookingWidget.css:25-40`),
CTA blue 600 (`:297`). Book bar below 1024: `rgba(22,22,22,0.96)`, 72px, safe
area padding, a 48px blue 600 button (`components/property/MobileBookingBar.css:42-108`).
Then You May Also Like with `PropertyCard`s (`page.tsx:855-870`).

## Checkout page

Reference only. Treetop's flow, ported: the same sticky bar (Back, logo,
Secure) and screen-reader h1 (`app/checkout/page.tsx:78-131`), the same form
and summary sections and pay button (`components/CheckoutFlow.tsx:489`, `:582`,
`:962-988`, `:1109`, `:1183`, `:1277`). Different: the summary column is 384px
(`components/CheckoutFlow.css:36`); the cream island carries navy `#20415A` and
re-declares Treetop's tokens, including its +3px type scale (`--text-xs` 15,
`--text-sm` and `--text-md` 17) and radii, scoped to the page, because
`globals.css` has none of them (`app/checkout/page.css:20-64`). Confirmation is
Treetop's page too ("Reservation confirmed" or "Payment received", h1 on a
`clamp(var(--display-sm), 5vw, var(--display-lg))`; `app/confirmation/page.tsx:198-200`).

## Against stays.md

| Component | Match / Partly / Miss / n/a | What differs |
| --- | --- | --- |
| Search pill | Partly | Treetop's structure (Dates, Guests, SEARCH) in a 664px grey ring round a cream row; button 48px, black, gold 14px uppercase; phones stack 48px cream fields |
| Range calendar | Partly | Two months, 32px days at 13px, 11px weekdays; phones one month, 48px days, 16px, 40px arrows |
| Guest picker | Partly | Overnight Guests, Children, Pets yes/no; 13px notes; no Infants |
| Phone sticky search | Partly | Treetop's pattern, below 768 only; fields 14px, SEARCH 12px at 0.14em; no `viewportFit` |
| Desktop header and mega menu | Partly | Dark glass from the top, no hide; mega menu has places (collections) with counts and the offer, but no featured stays |
| Phone header and menu sheet | Partly | Burger below 1024, as stays.md; a drawer, not a full-screen sheet; two different menus by width; no search button |
| Listing card | Partly | Treetop's card values; photo 345:350; no badge; whole-card link not checked |
| Search results page | Partly | Chips with counts, count, sort, Start Over; map on another page; no filters dialog; no loading state |
| Listing page | Partly | Order close; no reviews; live map |
| Booking card | Partly | Treetop's model, dark, blue CTA |
| Book bar | Partly | Safe-area padding and 48px CTA; hide rules not checked |
| Photo tour | Partly | A lightbox viewer, not a two-column tour (`components/property/PhotoGallery.tsx:10`) |
| Checkout | Partly | Treetop's, 384px summary |
| Confirmation | Partly | Treetop's; dark bar and table not checked |

## Phone differences

- Below 768px: h1 24/32, h2 32/40, smaller display steps, hero `100vh + 64px`
  with 120px top padding, collage stacked, carousels one slide per view with no
  peek, band gutters 16 (`app/globals.css:3336-3511`, `:524-528`, `:5451-5479`).
- Below 900px About and Collections go to one column (`:3323-3334`); below 1024px
  the burger, the book bar and 48px tap targets (also any coarse pointer)
  (`:1093-1100`, `:5085-5110`).
- Rules met: 3 (as far as checked), 6 in most places (48px pills, buttons,
  burger, arrows), 8 (no scroll-reveal entrances found; popups fade).
- Partly: 1 (16px gutters, but only four bands drop to 64px), 2 (body 17; xs 14
  not lifted; sticky search 14 and 12px), 4 (hero 24/32; h2 32/40, not 30/38),
  7 (one column and one slide per view, no edge of the next).
- Broken: 5 (`env(safe-area-inset-bottom)` with no `viewport` export at all in
  `app/layout.tsx`, so no `viewportFit`; no `scroll-padding-bottom`), 9
  (`overflow-x: hidden` on body, `app/globals.css:199`). Also below 44px: phone
  calendar arrows 40px (`:3464-3467`).

## What to fix

### Front end (a fix card on this site)

1. One primary style: hero SEARCH, results Search, sticky SEARCH, header Book
   Now and the amber pills become one filled, sentence-case button
   (`app/globals.css:1309-1327`, `:322-337`, `:387-392`;
   `components/ListingsBrowser.css:149-170`; `components/MobileStickySearch.css:184-194`).
   `--accent` `--blue-600` `#2a6f9f`, white label 5.42:1, which the booking card
   already uses.
2. `overflow-x: clip` on html and body instead of `hidden` on body
   (`app/globals.css:184-200`). Phone rule 9.
3. Add `export const viewport` with `viewportFit: "cover"` and
   `html { scroll-padding-bottom }` (`app/layout.tsx`; `app/globals.css:184-187`).
   Phone rule 5.
4. Lift text below the floor: calendar weekdays 11px, days and hint 13px, guest
   note 13px, `--xs-size` 14/16, sticky search 14 and 12px
   (`app/globals.css:97`, `:1432`, `:1657`, `:1671`, `:1697`;
   `components/MobileStickySearch.css:122`, `:191`). Moves to `--text-xs` and
   `--text-sm` with the 16px phone lift.
5. Add the type pairs and point the named sizes at them: body 17 to `--text-md`,
   h2 48/56 to `--display-md` (30/38 on phones), h1 to a loaded weight
   (`app/globals.css:79-97`, `:3336-3350`; `app/layout.tsx:31-37`).
6. Radius names to UUI values; the card's inline 12px to `--radius-card`
   (`app/globals.css:125-132`; `components/property/PropertyCard.css:18`).
7. Section padding and the 704 to 1072px `min-height`s to `--section-y`
   (`app/globals.css:1120`, `:1845-1846`, `:1998`, `:2209`, `:2456`, `:2524`,
   `:2579`, `:2720`, `:2835`, `:2920`).
8. Container to 1280 with 16 / 32 padding (`app/globals.css:100`, `:272-277`).
9. Both maps click-to-interact (`app/page.tsx:322-330`;
   `app/property/[slug]/page.tsx:684-692`). README, Location map.
10. Phone calendar arrows to 44px (`app/globals.css:3464-3467`). Rule 6.

### Goes to AnhTuan and Leshan

- The booking card CTA, book bar CTA and the checkout island's navy are the
  booking flow; any change to the shared primary must leave them out or go
  through Leshan (`components/property/BookingWidget.css:297`;
  `components/property/MobileBookingBar.css:93-108`; `app/checkout/page.css:20-64`).
- Booking card text at 13 to 15px (`components/property/BookingWidget.css:97`,
  `:102`, `:134`, `:143`).
- The checkout runs on Treetop's +3px scale scoped to the page
  (`app/checkout/page.css:57-64`); moving it onto the shared scale restyles
  checkout.
