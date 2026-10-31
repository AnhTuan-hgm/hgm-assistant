# Little River Landing

Repo `Little River Landing LIVE` read at `origin/main` `4beae80` (2026-10-21);
the local checkout `0d11b39` (2026-10-08) is behind and was not read. Live
https://staylittleriver.com read 2026-10-30, 23:17 America/Toronto (home,
`/listings`, `/property/port-state-rooms`); headings match the code. Guesty
(three multi-unit room types), Stripe on the shared EUS account, cloned from
the Guesty template (`registry/ai-sites.md`). The front end is a static
marketing site's five stylesheets pasted in order, cascade order load-bearing
(`app/globals.css:1-21`), over the template's engine layer with its colours
re-pointed (`:3558-3580`). So it carries two token sets: its own (`--fs-*`,
`--space-*`, `--r-*`) and the template's (`--text-*`, `--display-*`,
`--radius-*`). Same as the template: the engine selectors (`bk-`, `ck-`,
`pg-`), the radius scale, the phone display shrink and 16px small-text lift
(`:3931-3944`). Different: everything else, and its xs/sm are 12/14, not the
template's 13/15. The marina shows only as homepage Amenities cards (Lodging,
Woods & Water Restaurant, Water Amenities, Ship's Store); the homepage links
no marina page, and the registry's `little-river-marina` entry was not read.
Not checked: computed styles in a browser, booking widget and book bar
internals, the confirmation page beyond its headings, `/local-favorites`,
`/about-us` and `/faq` beyond their links.

## Brand slot

| Token | This site | Source |
| --- | --- | --- |
| `--brand` ramp | teal `b1`: 25 `#FCFDFD`, 400 `#70D2D8`, 600 `#2997A3`, 800 `#2E6A74`, 950 `#1B4C54` (the dark ground), 975 `#09242A`; marketing names `--teal-900` to `--teal-200` | `app/globals.css:3595-3607`, `:39-60` |
| `--secondary` ramp | gold and bronze `s1`: 25 `#FDFBF6`, 300 `#E0B372`, 500 `#C68F45` (brand gold, 2.56:1 on cream, decorative only), 800 `#9C5F2B`, 975 `#1B130D` | `app/globals.css:3610-3622` |
| `--accent` (primary fill as built) | `--teal-500` `#2E6A74`: header CTA, hero Search, `.btn--accent`. White 6.12:1, its cream label 5.96:1. It is also the lightest teal step that clears 4.5:1 (`b1-700` `#30828D` is 4.46:1). `.btn--primary` (`#1B4C54`) exists but the homepage does not use it. The site's own `--accent` token is text bronze `#9C5F2B` (4.64:1 on cream) | `app/globals.css:386`, `:789`, `:1287`, `:383`, `:3793` |
| `--font-display` | Fraunces, variable, normal and italic | `app/globals.css:121`; `app/layout.tsx:32-39` |
| `--font-body` | Spectral 400, 500, 600 (serif body), plus Spectral italic 400 | `app/globals.css:122`; `app/layout.tsx:48-62` |
| `--radius-button` | pill (999px); phone hero fields and Search 14px | `app/globals.css:139`, `:370`, `:2813`, `:2827` |
| `--radius-card` | homepage stay card 14px (photo 10px); `/listings` card 16px; mega cards 20px | `app/globals.css:1685`, `:1700`, `:4038`, `:844` |
| `--button-case`, `--button-tracking` | none, 0 at 768px and up; uppercase, 0.04em on phones (sticky Search 0.06em) | `app/globals.css:363-378`, `:2754-2762`, `:2707-2708` |

## Token drift from tokens.css

| Area | tokens.css | This site | Source |
| --- | --- | --- | --- |
| Neutrals | `#FCFCFC` to `#0A0A0A` | engine `nn` 600 to 975 overwritten with brand tones (`#585858`, `#475B6E`, `#2F4146`, `#153338`, `#09242A`, `#05161A`); the marketing layer uses cream, teal and grey primitives | `app/globals.css:3624-3636`, `:62-83` |
| Marketing type (most of the site) | UUI pairs | xs 14/20, sm 16/24, body 18/28, lead 20/32, h4 20/28, h3 24/32, h2 48/56, hero sub 30/40, h1 68/76; at 1279px h1 60/68, h2 44/52; at 1023px h1 52/60, h2 40/48; phones h1 34/40, h2 32/40, h3 22/28, body and lead 17/26 | `app/globals.css:124-133`, `:150-184` |
| Engine type | UUI pairs | `--text-xs` 12 and `--text-sm` 14 share the marketing line heights, so they pair 12/20 and 14/24; `--text-p` 17/26 extra; display xs to 2xl match UUI | `app/globals.css:131-132`, `:3666-3687` |
| One-off sizes | scale only | amenity title 17.4px, mega meta 15.5px, mega and offer eyebrows 13px, offer title 34/42, hero Search 18px | `app/globals.css:1620`, `:869`, `:909`, `:561-566`, `:1291` |
| vw clamps | none | `/listings` H1 `clamp(--display-md, 5.2vw, --display-xl)` at 1.12; listing H1 `clamp(--display-sm, 4vw, --display-lg)` | `app/listings/page.tsx:162-163`; `app/property/[slug]/page.tsx:259` |
| Below 12px | none | search calendar weekdays `0.7rem` (11.2px), hint `0.78rem`, days `0.8rem`; booking calendar prices 11px; checkout glance labels 11px on phones up to 640px, over the 16px lift | `components/RangeCalendar.tsx:191`, `:194`, `:209`; `app/globals.css:4416`, `:5563-5576` |
| Tracking | one eyebrow value; -2% display | eyebrows 0.12em, 0.14em, 0.145em, 0.3em, 2.6px, and 0.33em on phones; h1 and h2 at 0 | `app/globals.css:133`, `:1475`, `:1667`, `:3241`, `:2750`, `:231-239`; `app/listings/page.tsx:150` |
| Off-grid spacing | 4px steps | margins 7, 9, 17, 22, 26 and 41px; search submit padding 13/11px; logo 197.19px; LF page 19.2 and 41.6px | `app/globals.css:1478`, `:1482`, `:1488`, `:1198`, `:1674`, `:1633`, `:1284`, `:720`, `:3389`, `:3393` |
| Section padding | 64 / 96 | `--section-y` 112, 96 at 1279px, 80 at 1023px, 96 on phones; most sections hard-code 96; odd ends 89, 97 and 137px | `app/globals.css:118`, `:155`, `:165`, `:180`, `:1466`, `:1880`, `:2372`, `:2257` |
| Container | 1280, 16 / 32px | 1200 plus 48px gutters (40 at 1279px, 16 on phones); header and sections 1120; engine pages 16/32px | `app/globals.css:142-145`, `:156`, `:181`, `:3688`, `:3910` |
| Radius | scale only | own `--r-sm` 8, `--r-md` 16, `--r-lg` 24 beside the UUI scale; off it: 14, 22, 30 and 32px | `app/globals.css:136-139`, `:3638-3648`, `:1685`, `:2793`, `:1442`, `:1447` |
| Shadows | xs to 3xl | own `--shadow-card` `0 8px 24px` teal 8% and `--shadow-float`, plus one-offs | `app/globals.css:101-102`, `:696`, `:810`, `:2870` |
| Breakpoints | 768, 1024 | 400, 560, 640, 767/768, 1023/1024, 1025, 1279 | `app/globals.css:150`, `:3383`, `:4376`, `:5563` |
| Header height | 72 / 64 | 72 / 68 | `app/globals.css:144`, `:182` |
| Phone small-text lift | xs and sm to 16 | engine tokens only; `--fs-xs` 14 is not lifted; 12px review dates and LF eyebrows stay 12 | `app/globals.css:3941-3944`, `:172-184`, `:2102`, `:3238` |
| 16px inputs below 1024 | yes | the inputs read are 16px at every width | `app/globals.css:451-461`, `:1251-1261`, `:5412` |
| overflow-x | clip | clip on `html` and `body` | `app/globals.css:204`, `:217` |

## Header

### Desktop
Fixed, 72px, frosted `rgba(5, 22, 26, 0.80)` with a 20px blur; past 72px
(a sentinel) it turns `0.92` with a shadow; it never hides
(`app/globals.css:673-697`; `components/SiteNav.tsx:69-78`). Logo 197 x 32
left (`:720`). Nav centred: Stays (a button), Things To Do, About at 16/24,
400, cream, 48px tall, gold underline on hover and current page
(`app/globals.css:726-765`; `components/SiteNav.tsx:261-346`). Right: a 46px
ringed call disc and "Reserve Your Stay", `--teal-500`, 40px, 16px/400,
title case, dropped on `/listings` and `/property/*`
(`app/globals.css:767-795`; `components/SiteNav.tsx:51`, `:353-355`). Stays
opens the mega menu on click, or on hover with a mouse at 1024px and up,
closing 140ms after the pointer leaves, on Esc (focus back to Stays) or an
outside click (`components/SiteNav.tsx:38`, `:93-148`): a frosted 24px-radius
panel, three stay cards (5:4 photo, Fraunces 19/28 gold title, 15.5px meta)
and a "Book Direct 10% OFF" card that opens the signup popup; the page dims
behind (`app/globals.css:798-958`; `components/SiteNav.tsx:276-338`).

### Phone
Below 1024px: 48px burger, logo, 40px call disc; the desktop nav hides
(`app/globals.css:982-1003`). Below 768px the header turns `position:
absolute` and scrolls away, 68px (`:2777-2778`, `:182`). The menu is a
full-screen sheet inside the header: 44px close with a gold ring, logo, "Book
Your Stay" with the three stays as 104 x 72 rows, View All Stays, a Quick Menu
of seven 58px rows, Claim 10% Off (`:1010-1130`;
`components/SiteNav.tsx:361-452`). Esc closes and returns focus, page scroll
locks (`:122-182`); a Tab trap not checked. Sheet CTAs are 40px tall
(`app/globals.css:1116-1128`).

## Homepage order

1. `HeroSection`: video, 93px badge, H1 "Little River Landing" (Fraunces 68/76), tagline, `LrlSearch` (`app/page.tsx:73`; `components/home/HeroSection.tsx:24-46`)
2. `AboutSection`: "On the Shores of Weiss Lake", Learn More, collage (`:74`)
3. `AmenitiesSection`: Lodging, Woods & Water Restaurant, Water Amenities, Ship's Store, Book Your Stay (`:75`)
4. `StaysSection`: the three room types, Reserve Room on each (`:76`)
5. `LocationSection`: copy, drive-times card, Get Directions, a static Alabama map SVG (`:77`; `components/home/LocationSection.tsx:28-63`)
6. `FavoritesSection`: three places, Explore More, dark (`:78`)
7. `ReviewsSection`: Google stats and the site's own `ReviewRail` (`:79`)
8. `BenefitsSection`: three cards, dark (`:80`)
9. `PlanSection`: Book Now and a photo marquee (`:81`)
10. `SignupSection`: GoHighLevel form via `LazyFrame` (`:82`)
11. `ThanksSection` (`:83`)
12. `StickySearchBar` (`:88`); footer from `components/SiteChrome.tsx:65`

Live (https://staylittleriver.com, read 23:17): matches.

Against the README skeleton: Amenities is the Offers band (step 4) but sits
before Stays, so steps 3 and 4 swap; the code calls this order "the design"
(`app/page.tsx:25-27`). Missing: the Featured In row and Instagram (step 9).
Stays shows three rooms with no "View all stays". Reviews are the site's own
rail, not Elfsight.

## Results page

`/listings`, `app/listings/page.tsx`, a dark band (`SectionShell`,
`:315`). Eyebrow, H1 "All Listings", tagline (`:319-324`); then a second
search component, `components/home/HeroSearch.tsx`, not the homepage's
`LrlSearch`, plus its phone sticky variant (`:333-349`). A meta row: Start
Over once filtered and the count, "N Properties" (`:351-371`). Cards grouped
by collection, a group title only when there is more than one (`:374-394`),
`repeat(auto-fill, minmax(288px, 1fr))` at 28px gaps (`:219-226`), using
`StayCard` (`components/StayCard.tsx:96-137`): 1.053:1 photo, Fraunces name,
uppercase meta, "From $X / night", "View Details →", the whole card one link.
Server-rendered from the query, so no loading state; empty: "No properties
match those filters. Clear filters" (`:396-399`); no error state (fails open,
`:273`). No map, sort, filters or chips. Phones: one column, 32px gaps
(`:240-244`).

## Listing page

`/property/[slug]`, `app/property/[slug]/page.tsx`. Gallery: desktop `2fr 1fr
1fr`, `clamp(280px, 45vw, 480px)`, "Show all photos" into a lightbox; phones a
carousel (`:237`; `components/PhotoGallery.tsx:19-21`, `:119`). Two columns,
`1fr` and 360px, 56px apart (`:250`). Left: eyebrow "type in city", H1, stats
(`:256-262`); Check-in and Check-out facts (`:274-275`); About this place,
Quick Tour, What this place offers, Availability (calendar plus a phone
summary), Where you'll be (a live OpenStreetMap iframe, 360px, not
click-to-activate), Things To Know (`:282-374`). Section titles 24px display
face (live HTML). Right: `BookingWidget`, described only (`:377-382`). Below
1024px `MobileBookingBar` (`:387`; `app/globals.css:4793-4794`). Then You May
Also Like with `StayCard`s and a `PromoCard` (`:392-426`). No reviews block:
the summary feeds the JSON-LD only (`:161-173`, `:200`).

## Checkout page

Reference only. `/checkout`, `app/checkout/page.tsx:60-83` in
`components/CheckoutShell.tsx`: a sticky 64px dark bar with Back, the logo and
"Secure" (`:38-63`; `app/globals.css:5380-5382`). Two columns, form and a
380px summary 56px apart, the summary sticky at 88px; below 1024px one column,
summary first (`app/globals.css:5394`, `:5478`, `:5557-5559`). Form: Your
details, Trip details, a survey, Payment with the Stripe PaymentElement and an
accept box (`components/CheckoutFlow.tsx:389`, `:408`, `:622`, `:836`,
`:897`). States: "Those dates just got away", "Checkout hit a snag", Request
to Book by Email (`:343-353`). Any change here goes to AnhTuan and Leshan.

## Against stays.md

| Component | Status | What differs |
| --- | --- | --- |
| Search pill | Partly | 8px frosted ring (teal 42%, 16px blur), white bar, Dates and Guests (no Where, right for one place), Search with an icon at 18px, 48px; phones stack 52px fields, no "Start your search" |
| Range calendar | Partly | Two 252px months, 30px apart, 12.8px days, 11.2px weekdays; one month with 44px days on phones |
| Guest picker | Partly | Engine `GuestsPanel` in a 380px dark popover, a bottom sheet on phones (rows not checked) |
| Phone sticky search | Partly | Below 768px only; its fields scroll back to the hero form instead of opening the sheet; never hides at the footer; no `viewportFit: 'cover'`, so the safe-area padding is 0 |
| Desktop header and mega menu | Partly | Click and hover, 140ms close, Esc, offer card and no CTA on listing pages all match; but a dark bar always, never hides, nav 16/400, three stays (no places, right for one place) |
| Phone header and menu sheet | Partly | Burger, logo, call (no search button); sheet order close, stays as rows, no sticky Book now; 40px call disc and sheet CTAs |
| Listing card | Partly | Two cards: homepage 517:478 photo, 14px radius, no price; `/listings` 1.053:1 photo; no photo track, arrows or dots |
| Search results page | Partly | Search bar, count, Start Over, empty state; no map, split view, sort, filters or chips |
| Listing page | Partly | Same order; map always live; no reviews; 56px gap, not 64 |
| Booking card | Partly | Engine widget in the 360px rail (described only) |
| Book bar | Partly | Fixed below 1024px with price, action and safe area; hide rules not checked |
| Photo tour | Partly | A lightbox; no two-column tour |
| Checkout | Match | Own bar, form plus 380px sticky summary, summary first on phones |
| Confirmation | Partly | H1, "Your stay", "What happens next" read; caption bar and table not checked |

## Phone differences

- Below 1280px: smaller h1/h2, 40px gutters. Below 1024px: burger header,
  hero search in two columns with a full-width Search, stays two across, the
  booking rail and book bar swap (`app/globals.css:150-168`, `:982-1003`,
  `:1439-1444`, `:1783`).
- Below 768px: header scrolls away, every `.btn` turns 48px uppercase, hero
  search stacks, Amenities stack, stays and Local Favorites become rails, the
  sticky search shows (`:2743-2915`, `:2952-2967`, `:2625-2713`).
- Rules met: 3 (16px inputs), 7 (one column, stays and favorites rails at
  `:2883-2896`, `:2952-2967`), 9 (clip).
- Partly: 2 (engine tokens lift; `--fs-xs` 14px and the 12px dates and
  eyebrows do not); 4 (H1 34/40 and titles 32/40, near but off the pairs); 5
  (bar and padding present, but no `viewportFit`, no `scroll-padding-bottom`,
  nothing on tablets); 6 (48px burger and buttons, but the 40px call disc and
  sheet CTAs, and Reserve Room at `min-height: 0`, `:992`, `:1116-1117`, `:2915`).
- Broken: 1 (16px sides, but sections 96px, `:180`, `:2854`, `:2881`); 8
  (scroll reveals and the hero load animation run on phones, and reduced
  motion keeps 300ms fades, `:3430-3434`, `:3465-3478`, `:3543-3555`).

## What to fix

Cascade order in `app/globals.css` is load-bearing (`:5-12`); each fix card
edits rules in place and re-checks 390 and 768px.

### Front end (a fix card on this site)

1. Contrast: phone "Learn More" is `--teal-400` on cream, 3.33:1
   (`app/globals.css:2844-2845`); the sticky SEARCH gradient is 3.38:1 at its
   middle under cream (`:2700`); the search sheet Search and Apply gradients
   run 4.25 to 2.47:1 under white (`:1354`, `:1432`). All to `--accent`
   `#2E6A74` (6.12:1).
2. One type scale: retire `--fs-*` for the UUI pairs (h1 `--display-xl`
   stepping to `--display-md` on phones, h2 `--display-md` / `--display-sm`,
   body `--text-md`), and give 12 and 14 their own line heights
   (`app/globals.css:124-184`, `:131-132`, `:3666-3667`); one-offs onto the
   scale (`:869`, `:909`, `:1291`, `:1620`).
3. One primary button: one case at every width, weight 600, 40px header and
   48px section heights (`app/globals.css:363-378`, `:786-794`, `:1278-1295`,
   `:2754-2762`, `:2689-2708`).
4. One stay card per stays.md (4:3, `--radius-card`, price line, photo track)
   for the homepage and `/listings` (`app/globals.css:1679-1760`, `:4030-4130`;
   `components/StayCard.tsx:96-137`); add "View all stays" to the band
   (`components/home/StaysSection.tsx`).
5. Section rhythm: `--section-y` 64/96 for the hard-coded 96s and the 89, 97
   and 137px ends; 64px on phones (`app/globals.css:118-180`, `:1466`, `:1880`,
   `:2257`, `:2372`, `:2854`, `:2881`).
6. Motion: no reveals on phones and none under reduced motion
   (`app/globals.css:3430-3434`, `:3465-3478`, `:3543-3555`).
7. Phone header: call disc 44px, sheet CTAs 48px, Reserve Room 44px
   (`app/globals.css:992`, `:1116-1128`, `:2915`).
8. Sticky search: `viewportFit: 'cover'` (`app/layout.tsx:69-73`),
   `scroll-padding-bottom`, show below 1024px, open the search sheet, hide at
   the footer (`components/StickySearchBar.tsx:24`, `:68-81`;
   `app/globals.css:2626`); one search component instead of `LrlSearch` and
   `HeroSearch` (`components/home/`). It feeds availability, so it starts with
   AnhTuan's question (stays.md).
9. Small text: lift `--fs-xs` on phones; 12px review dates and LF eyebrows to
   `--text-xs` (`app/globals.css:172-184`, `:2102`, `:3238`); search calendar
   to `--text-xs` / `--text-sm` (`components/RangeCalendar.tsx:191-209`).
10. Homepage and listing: Stays before Amenities (`app/page.tsx:75-76`), a
    Featured In row, and a click-to-activate listing map
    (`app/property/[slug]/page.tsx:352`). Instagram only if the client has a feed.

### Goes to AnhTuan and Leshan

- Booking calendar nightly prices at 11px (`app/globals.css:4416`) and
  checkout glance labels at 11px on phones (`:5563-5576`).
- The card's "From $X / night" is the lowest night over ~183 days, which the
  code itself flags as $45 to $65 and implausible (`components/StayCard.tsx:64-76`):
  a public price claim to check in Guesty's rate rules.
- Any restyle of the booking widget, book bar or checkout to the system.
