# The Cohost Company

`hgmwebteam/cohost`, read on `origin/main` at `211f5f1` (2026-10-21) with `git show`
only; the local checkout (`~/Documents/Me/Personal 1/cohost`, `main` at `c216fde`,
2026-10-15) is 2 commits behind. Next 16.1.6, React 19.2.3, Tailwind 4 (`package.json:25,27,43`).
Live https://thecohostcompany.com read 2026-10-30, 23:14 to 23:18 America/Toronto
(homepage, `/listings`, `/property/the-outlaw`, `sitemap.xml`). PMS: Guesty Open API
(`src/lib/guesty.ts:1-11`) with the site's own Stripe (`src/lib/pricing.ts:1-22`). It is
the source of the Guesty direct-booking family (then Stay Saluda, Treetop, Paradise
Pointe, the Guesty template), not studied in `registry/ai-sites.md`; its booking files
are under Checkout page. Paths: a bare name is in `src/components/`, except `globals.css`,
`layout.tsx`, `page.tsx` (`src/app/`), `PropertyClient.tsx` (`src/app/property/[slug]/`)
and `PropertyMap.tsx` (`src/app/listings/`). Not checked: computed styles in a browser
(sizes here are from the CSS), the live `/listings` content (its HTML is the client-render
fallback only), the live Featured Stays count, admin pages, the commit Netlify serves.

## Brand slot

| Token | This site | Source |
| --- | --- | --- |
| `--brand` ramp | clay, 13 steps: 25 `#FCF9F6`, 600 `#A47864`, 700 `#8D5F52`, 975 `#2D1B1B`; 300 interpolated | `globals.css:60-72` |
| `--secondary` ramp | sand-olive, 13 steps: 25 `#FCFBF8`, 400 `#C4BD85`, 975 `#302318`; 300 interpolated | `globals.css:75-87` |
| `--accent` | No single fill. Header Book Now b-700 `#8D5F52` under `#FCF9F6`: 5.14:1 (white 5.40:1). Hero Search b-975 `#2D1B1B` under `#FAFAFA`: 15.67:1. Phone sticky Search and menu-sheet Book Now b-600 `#A47864`: 3.85:1 white, 3.67:1 `#FCF9F6`, both fail. `Button.tsx` primary and `--color-primary` are b-600, `--color-button` b-700. 700 is the lightest step that clears 4.5:1 | `Nav.tsx:565,678`, `globals.css:51,54,599-606`, `MobileStickySearch.tsx:155`, `Button.tsx:25` |
| `--font-display` | Playfair Display 400, 500, 600 and italic, `display: swap`, preloaded | `layout.tsx:11-18` |
| `--font-body` | Montserrat 400 to 700, swap, not preloaded; body 15px at 1.75 | `layout.tsx:20-29`, `globals.css:219-226` |
| `--radius-button` | `--radius-btn` (6px) feeds only the unused `.btn-*` classes. Built: `full` pills on header Book Now, hero Search, Reserve and every phone CTA; 6px on the About and What we offer CTAs; 4px on Plan Your Stay; 8px in `Button.tsx` | `globals.css:178,600`, `Nav.tsx:565`, `AboutCohost.tsx:56`, `PlanYourStay.tsx:75`, `Button.tsx:15` |
| `--radius-card` | `2xl` (16px) on stay, offer and benefit cards; Location tiles 8px | `globals.css:177`, `StayCard.tsx:95`, `Location.tsx:46` |
| `--button-case`, `--button-tracking` | Mixed: Book Now sentence case, 0; hero Search uppercase 0.06em; What we offer uppercase 0; Local Favorites 0.12em; Plan Your Stay 0.14em; Reserve 0.18em. README's `uppercase` / `0.12em` is the unused `.btn-primary` | `Nav.tsx:565`, `globals.css:261-264,602`, `WhatWeOffer.tsx:88`, `LocalFavorites.tsx:53`, `PlanYourStay.tsx:75`, `PropertyClient.tsx:946` |

Against the README: ramps, faces, preload, card radius and the two primaries (clay Book
Now, espresso uppercase SEARCH) are confirmed. Missing: a third fill, b-600, on phone CTAs
(under 4.5:1), and a fourth, `#1A0F0C`, on Local Favorites and Plan Your Stay
(`LocalFavorites.tsx:53`, `PlanYourStay.tsx:75`). `.btn-*`, `.section-label` and `.card`
(`globals.css:254-347`) are used by no public page or component, so the README's "13px
28px at 12px" row is dead CSS. `Button.tsx` and `Chip.tsx` appear only on `/design-system`
(`src/app/design-system/page.tsx:1-57`): ten variants, four filled (b-600, b-700, b-500, b-975).

## Token drift from tokens.css

| Area | tokens.css | This site | Source |
| --- | --- | --- | --- |
| Neutrals | `--n-0` to `--n-975` | identical, plus unused `--color-menu-bg: #2D3100`; darks off both ramps hard-coded (`#2A1A16`, `#1A0F0C`, `#5E3D34`, `#1A1A1A`) | `globals.css:90-104`, `LocalFavorites.tsx:8,53`, `Footer.tsx:174`, `FeaturedStays.tsx:118` |
| xs | 12 / 18, the floor | `--text-xs: 11px`, never referenced; live 10px, 10.5px, 11px, 11.5px | `globals.css:161,595,597`, `GuestList.tsx:85`, `HeroSearch.tsx:264` |
| sm | 14 / 20 | `--text-sm: 13px`, never referenced; 13px set directly | `globals.css:160`, `Nav.tsx:565`, `MobileStickySearch.tsx:142` |
| md | 16 / 24 | body 15px / 1.75 (26.25px); sections set 16 / 24 by hand | `globals.css:225-226`, `AboutCohost.tsx:44` |
| xl, display-xs | 20 / 30, 24 / 32 | 20 / 28 on offer titles; 24 / 32 on benefit titles (matches) | `WhatWeOffer.tsx:68`, `Benefits.tsx:75` |
| Hero title | `--display-xl` 60 / 72, -2% | `clamp(28px, 7vw, 84px)` at 1.08; 84px is above `--display-2xl` | `Hero.tsx:224` |
| Section titles | `--display-md` 36 / 44 | `clamp(34px, 5vw, 60px)` and kin at 1.05 to 1.18; the `--text-hero` to `--text-h4` tokens are never referenced | `FeaturedStays.tsx:87`, `Location.tsx:38`, `AboutCohost.tsx:34`, `globals.css:153-157` |
| Tracking | -2% from display-md; one eyebrow value | headings -0.01em; H2s -1.2px; eyebrows 2.1px, 0.18em, 0.22em, 0.25em, 0.1em | `globals.css:246`, `FeaturedStays.tsx:84`, `Nav.tsx:614`, `Hero.tsx:322`, `Footer.tsx:101` |
| Spacing | 4px steps | off grid: `py-[3px]`, `py-[2px]`, `py-[7px]`, `mb-[22px]`, `px-[22px] pt-[18px]`, `p-[45px]`, `13px 28px`, `0 31px`, calendar `18px 22px 14px` | `FeaturedStays.tsx:54,58,95`, `Location.tsx:17,71`, `Benefits.tsx:61`, `globals.css:258,603`, `RangeCalendar.tsx:176` |
| Section padding | 64 / 96 | `--section-y` 96 and `--section-y-sm` 64 defined, never referenced; sections set 48 to 140 | `globals.css:164-165`, `FeaturedStays.tsx:78`, `Testimonials.tsx:6`, `Instagram.tsx:6`, `ThankYou.tsx:19` |
| Container | 1280; 16px, 32px from 768 | 1120 (footer 1280); 24px sides on phones (header 20px); 0 from 768 (header) and 1024 (sections), so content meets the screen edge up to 1120px wide | `Nav.tsx:526`, `FeaturedStays.tsx:79`, `Footer.tsx:66` |
| Radius | UUI scale | identical; off it 14px (phone search fields), 18px (confirmation card) | `globals.css:107-117,641-643`, `src/app/checkout/success/page.tsx:396` |
| Shadows | UUI xs to 3xl | no shadow tokens: hand-set warm shadows, `0 22px 44px -16px` card hover, `0 44px 90px` calendar, plus Tailwind's own `shadow-sm`, `-xl`, `-2xl` | `globals.css:390-391`, `StayCard.tsx:95`, `RangeCalendar.tsx:177` |
| Breakpoints | 768, 1024 | Tailwind 640, 768, 1024, plus 360, 720, 1023.98 and `max-width` 640 and 768, which overlap `sm` and `md` at exactly 640 and 768 | `Nav.tsx:548`, `RangeCalendar.tsx:216`, `globals.css:213,559,638` |
| Phone text lift | xs, sm read 16 below 768 | none; 11 to 13px stays on phones | `MobileStickySearch.tsx:123,142` |
| Inputs, overflow-x | 16px below 1024; `clip` | both match (README rule 3 comes from here) | `globals.css:207,227,235-241` |

## Header

### Desktop
`Nav.tsx`, fixed, 64px (`:526`), always dark glass: `rgba(32,32,32,0.6)`, 8px blur, 0.88
past 60px (`:517`); never transparent. Hides on scroll only on `/extras` (`:353`). In
1120px: logo SVG 36px tall (`:543-550`); nav centred 28px apart, Stays, Things To Do, For
Hosts, About at 16px 400 `#FCF9F6` (`:106,297,554`); Book Now right: `#8D5F52` pill, 1px
`#C9A892` border, 16px 500 sentence case, about 46px tall by the CSS (`:565`). Stays opens
a mega menu on hover (120ms close delay) and click, closes on Esc or outside click
(`:70-93`): near-black `rgba(18,10,4,0.97)`, a 200px column of eight place pills, three
photo cards with the name over the photo (Playfair 17px), and Claim 10% OFF, Contact Us,
Join The Cohost (`:117-237`); no counts or prices. The other menus open on click only:
white, 176px, 6px radius, 16px items (`:293-327`). On property pages Book Now gets
`hidden` at every width (`:565`), though the comment says phones keep it (`:344-345`).

### Phone
Below 768: logo left (24px, 30px from 360), Book Now (13px, about 33px tall) and the menu
button (about 30 by 36px) right (`:530-568`). The menu is a full-screen cream sheet
(`:573-588`): close 40px (`:594`), logo, "Book Your Stays" with three stays as row cards,
View All Listings, a "Quick Menu" of six bordered rows about 58px tall, Book Now (b-600,
3.67:1) and Claim 10% Off (`:613-689`). Esc, Tab trap, scroll lock and focus return are
built (`:466-498`).

## Homepage order

1. `Nav`, `Hero`: two-slide carousel, 100svh, 7s autoplay that stops on interaction; "For
   Guests" (H1, lead, `HeroSearch`), "For Hosts" (a second H1), Featured In (`page.tsx:43-44`, `Hero.tsx:17-18,186-343`)
2. About: `AboutCohost` (`page.tsx:45`)
3. Featured Stays: up to 4 stays in each of 4 towns (`FeaturedStays.tsx:8,113`)
4. What we offer: `WhatWeOffer`, three cards and Book Your Stay (`page.tsx:47`)
5. Lifestyle strip: `LifestyleStrip`, a 60s photo marquee (`globals.css:547-559`)
6. Where are we located?: `Location`, static map images (`Location.tsx:50-58`)
7. Local Favorites: `LocalFavorites` (`page.tsx:50`)
8. What Our Guests Are Saying: `Testimonials`, Elfsight mounted near view (`Testimonials.tsx:52-56`)
9. Benefits Of Booking With Us: `Benefits` (`page.tsx:52`)
10. Let's Connect: `Instagram`, Elfsight (`Instagram.tsx:36`)
11. Plan Your Stay: `PlanYourStay`, separate desktop and phone art (`PlanYourStay.tsx:12,85`)
12. Sign Up & Get 10% OFF: `SignUp`, GoHighLevel form (`SignUp.tsx:36-50`)
13. Thank you!: `ThankYou` (`page.tsx:56`)
14. `Footer`, then `MobileStickySearch` (`page.tsx:57-58`)

Live (https://thecohostcompany.com, read 23:14): matches; both hero H1s are in the HTML,
so the page has two H1s.

Against the 13-step skeleton: all 13 are present and in order. Extra: the Lifestyle strip
between Offers and Location, and the host-pitch hero slide. Stays breaks "six, then View
all stays": town groups of up to four, up to 16 cards (README's 13 is Noah's live count;
not re-counted, the cards render client-side).

## Results page

`/listings`, `src/app/listings/page.tsx`. From 1024 a split: list pane 50% on b-25,
Leaflet map right, each scrolling on its own (`:917-920,1311`). Top to bottom: "Find Your
Stay" (Playfair 24 to 26px) (`:923-926`); a bar with a typeable Where combobox (towns and
property names), Dates, Guests, a 44px Filters icon (Style, Sort) and Search (b-975,
uppercase) (`:929-1106`); town tabs as 12px uppercase underlines, no counts
(`:1112-1124`); Start Over and "N Stays" (`:1137-1154`); cards two across from 640
(`:1290`), a local copy of `StayCard` (`:141-301`). Sort sits in Filters, not beside the
count (`:1083-1091`). Pins: white pills, b-400 border, 12px 700, b-975 on hover; clusters
"$X+"; a Search as I move toggle (`PropertyMap.tsx:106-163`; toggle wired at `:1317` here). States: four
skeletons with a 240px photo, not 4:3 (`:1162-1173`); error with Retry (`:1174-1181`);
an empty state that says why, with Add a night, Try other dates, Show homes for N guests,
Clear all filters (`:1183-1266`). Phones: no map and no toggle; per-town rails, cards 78vw
up to 300px (`:390-392,1272`); a Refine pill after two screens opens a sheet
(`:525,1334-1346`). The page starts 80px down under a 64px header (`:917`). Trip:
`checkIn`, `checkOut`, `guests`, `pets` (`:431-438`). `/stays` (`src/app/stays/page.tsx`)
is a second browse page with its own card: 220px photo, Playfair 19px, meta in b-500
(`:15-85`). Live (23:18): the HTML is the client-render fallback, so nothing seen live.

## Listing page

`/property/[slug]`, `PropertyClient.tsx`. Order: gallery, title (Playfair 28 / 40px) and
facts, a check-in, check-out and min-stay strip, About this place, Quick Tour (photo
rail), What this place offers, Availability (page calendar; the phone booking widget sits
in it), Where you'll be, Things To Know; booking card right from 1024; You May Also Like
(`:2066-2729`). Columns `1fr 360px`, 56px apart (`:2078`); section titles Playfair 22px
(`:2136`). Gallery `2fr 1fr 1fr` over two rows, 6px gaps, up to 480px, 12px radius, Show
all photos (`:259-294`); phones a 1:1 swipe row, 44px arrows, "1 / N" (`:200-255`). Photos
open a single-photo lightbox, black 95% (`:298-314`); no tour grid. Amenities: two columns
of 16px rows, a dialog past seven (`:2195-2209`). Map: a Google Maps iframe, 300px, not
click-to-activate (`:2502-2514`). Things To Know folds, Cancellation open (`:2523-2553`).
No reviews block. Booking card (describe only): sticky at 100px, 24px padding, b-25, 16px
radius, "Starting at" at 32px, Check In and Check Out side by side (11px labels, 13px
values), Reserve (b-700 pill, 13px bold uppercase 0.18em), a checking state, "Best rate
guaranteed", coupon and lines (`:614-1019`). Book bar below 1024: fixed, white 80% blur,
safe area, price left, Check Availability or Reserve right at 12px (`:2735-2774`); hides
only under a dialog. You May Also Like: shared `StayCard`, three across (`:2703`). Live
`/property/the-outlaw` (23:18): same heading order, three related cards.

## Checkout page

Reference only. `src/app/checkout/page.tsx` (params `:69-78`) renders `CheckoutFlow.tsx`:
a sticky 64px bar with Back, the wordmark centred, a lock and "Secure" (`:1400-1417`); below
1024 the order summary first (`:1422-1437`); 1040px, `1fr 380px` 64px apart, summary
sticky at 80px (`:1440-1476`); one page: Contact information, Trip details, Special
requests, a survey question, Payment details (Stripe `PaymentElement`), Pay with the amount
due (`:506-761`); a skeleton until the PaymentIntent loads (`:182,1471`). Confirmation
(`src/app/checkout/success/page.tsx:255-365`): b-975 bar, eyebrow, title, a 540px card of
three tables under b-975 captions, a pending note, The Journey, Message Your Hosts.

Booking and money files (file tree; only the heads of `guesty.ts` and `pricing.ts` read):
`src/lib/` `guesty.ts`, `guesty-booking-engine.ts`, `listing-calendar.ts`, `stripe.ts`,
`pricing.ts`, `quote.ts`, `coupons.ts`, `balance-recovery.ts`, `charges-cas.ts`,
`manual-collection.ts`, `guesty-autocharge.ts`; `src/app/api/guesty/*`, `api/stripe/*`
(payment-intent, webhook, process-pending), `api/balance/*`, `api/coupons/validate`;
`BookingWidget` at `PropertyClient.tsx:614`.

## Against stays.md

| Component | Status | What differs |
| --- | --- | --- |
| Search pill | Partly | Frosted ring, 56px cream row, 740px, Where / Dates / Guests at 4fr, Search 2fr (`globals.css:564-606`). No label over value; Search is b-975, not `--accent`. At 640 and below four 50px fields stack, no Start your search (`:638-645`) |
| Range calendar | Partly | Two 252px months, 36px days (46 on phones), edges b-700, nights b-100 (match). 30px arrows, no today mark, Clear dates, booked days or grid keys (`RangeCalendar.tsx:190-227`) |
| Guest picker | Partly | A scrolling 1 to 16 list plus a Dogs stepper, 32px buttons (44 on coarse pointers) (`GuestList.tsx:63-123`); only the sticky search has a guests stepper (`MobileStickySearch.tsx:113-117`) |
| Phone sticky search | Partly | Below 768 only; after the hero, gone at the footer, not hidden over stays (`MobileStickySearch.tsx:44,90`). Dark pill with Dates, Guests and a b-600 Search (3.85:1); safe area and `inert` built |
| Desktop header and mega menu | Partly | 64px, always dark glass; nav 16px 400; no counts, prices or offer card; dropdowns click only |
| Phone header and menu sheet | Partly | Logo left, Book Now and menu right, no search; sheet: stays, Quick Menu, Book Now; close 40px |
| Listing card | Partly | 4:3, five photos, dots, lift, name tint match. Montserrat 20px name, white 32px arrows, no badge or dated total. Three copies: `StayCard.tsx`, `src/app/listings/page.tsx:141`, `src/app/stays/page.tsx:15` |
| Search results page | Partly | Split, pins, clusters, Search as I move, empty and error states match. Tabs without counts, sort inside Filters, no map on phones |
| Listing page | Partly | Order close; no Reviews; Quick Tour added; iframe map; 22px titles; 56px gap |
| Booking card | Partly | Structure and states close; 11 and 13px text; booking flow, describe only |
| Book bar | Partly | Fixed, safe area, price left, action right; stays over You May Also Like and the footer |
| Photo tour | Partly | Viewer only, no grid of every photo |
| Checkout | Match | Own bar, form and 380px summary, summary first on phones, one page; adds a survey |
| Confirmation | Match | Dark bar, eyebrow, title, captioned tables, pending note, Message your hosts; 11.2 and 11.5px captions, 18px radius |

## Phone differences

- Below 1024: no results map, a Refine pill (`src/app/listings/page.tsx:1311,1334`); the
  in-flow widget and book bar replace the booking card (`PropertyClient.tsx:2301,2735`);
  16px inputs and 92px `scroll-padding-bottom` (`globals.css:213-241`); checkout summary
  above the form (`CheckoutFlow.tsx:1422`).
- Below 768: phone header, sticky search (`MobileStickySearch.tsx:90`), no hero video
  (`Hero.tsx:38`), offer and benefit cards in one column (`WhatWeOffer.tsx:59`).
- Below 720: one calendar month, 46px days (`RangeCalendar.tsx:216-227`).
- Below 640: the hero pill stacks and each field opens a bottom sheet (`HeroSearch.tsx:80`);
  stays one column (`FeaturedStays.tsx:62`); results as town rails; 1:1 listing gallery.
- Nine rules. Meets 3 and 9. Partly 4 (hero 28px; section titles 34 to 37px, unpaired), 5
  (bar, safe area, `viewportFit: "cover"` at `layout.tsx:63`, but below 768 only) and 6
  (CTAs about 44px, not 48; Book Now about 33px, menu button 30px, menu close 40px,
  calendar arrows 30 to 34px, card arrows 32px). Breaks 1 (24px sides, sections 48 to
  96px), 2 (no lift), 7 (stays in one column, not a rail) and 8 (`Reveal` animates on
  phones, `Reveal.tsx:44-61`; it skips under reduced motion, `:37-42`).

## What to fix

### Front end (a fix card on this site)
1. One primary style off the booking path: hero Search (`globals.css:599-606`), sticky
   Search (`MobileStickySearch.tsx:155`), menu Book Now (`Nav.tsx:678`), Plan Your Stay
   (`PlanYourStay.tsx:75,136`), Local Favorites (`LocalFavorites.tsx:53,93`), `Button.tsx:25`.
   Moves to `--accent` b-700, `--radius-button`, `--button-case`; drop `.btn-*` and `.card`
   (`globals.css:254-347`).
2. Contrast: b-500 eyebrows on `#F8F5F2` are 2.90:1 (`WhatWeOffer.tsx:47`,
   `Testimonials.tsx:23`, `Instagram.tsx:21`); `/stays` card meta 3.15:1
   (`src/app/stays/page.tsx:85`). Moves to `--ink-soft` (b-700, 4.97:1 on b-50).
3. Side padding: `px-5 md:px-0` (`Nav.tsx:526`) and `px-6 lg:px-0` (`FeaturedStays.tsx:79`
   and the other 1120px wrappers) give 0px from 768 or 1024 up to 1120px. Moves to
   `--container-max` 1280, `--container-pad` 16 / 32.
4. Type: `--text-xs` 11, `--text-sm` 13, body 15 (`globals.css:159-161,225`) to UUI pairs;
   drop 10 to 11.5px (`GuestList.tsx:85`, `globals.css:595,597`, `HeroSearch.tsx:264`,
   `MobileStickySearch.tsx:123`). Moves to `--text-*` and the phone lift.
5. Headings: hero `clamp(28px, 7vw, 84px)` (`Hero.tsx:224`) and the section clamps to
   pairs stepped by breakpoint; drop `--text-hero` to `--text-h4` (`globals.css:153-157`).
   Moves to `--display-xl`, `-md`, `-sm`.
6. Featured Stays: up to 16 cards (`FeaturedStays.tsx:113`) to six, then View all stays,
   and a phone rail. README Stays, phone rule 7.
7. Tap targets to 44px: Book Now and menu button (`Nav.tsx:530,565`), menu close (`:594`),
   calendar arrows (`RangeCalendar.tsx:192,225`), card arrows (`StayCard.tsx:141`); section
   CTAs to `--button-h-lg`. Phone rule 6.
8. Section padding: the per-section 48 to 140px to `--section-y`, which the site defines
   and never uses (`globals.css:164`; `ThankYou.tsx:19`, `AboutCohost.tsx:7`). Rule 1.
9. One stay card: fold `src/app/listings/page.tsx:141` and `src/app/stays/page.tsx:15` into
   `StayCard.tsx`, name in the display face at `--text-lg` 600. stays.md Listing card.
10. Small faults: slide 2's H1 to H2 (`Hero.tsx:254`); `Reveal` off below 768
    (`Reveal.tsx:44`); Book Now hidden at every width on property pages (`Nav.tsx:565`);
    results page 80px offset under a 64px header (`src/app/listings/page.tsx:917`).

### Goes to AnhTuan and Leshan
- Reserve on the booking card and book bar (b-700, 12 to 13px bold uppercase, 0.05 to
  0.18em) to the one primary style (`PropertyClient.tsx:946-984,2745-2768`).
- Trip names: `checkIn` / `checkOut` run from search to checkout (`HeroSearch.tsx:158-159`,
  `src/app/checkout/page.tsx:71-72`); stays.md says `checkin` / `checkout`.
- Today mark, Clear dates, booked days and a guests stepper in search: they feed
  availability (stays.md, Booking and money flow).
- Confirmation 11.2 and 11.5px captions and 18px card (`src/app/checkout/success/page.tsx:389,396-397`);
  the availability colours (`globals.css:182-189`).
