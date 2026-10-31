# Inspired Retreats

Repo `inspired-retreats LIVE` read at `origin/main` `5d6ef6b` (2026-10-29);
the local checkout `0bba894` (2026-10-08) is behind and was not read. Live
https://stayinspiredretreats.com read 2026-10-30, 23:14 America/Toronto (home,
`/listings`, `/stays`, `/property/the-pines`); headings match the code. Guesty,
Stripe on the shared EUS account, cloned from the Guesty template
(`registry/ai-sites.md`). It is a pixel-parity rebuild of the old Elementor
site: values are px measured at 1440, 768 and 390 (`app/page.tsx:476-477`) and
a parity gate holds them (`scripts/liveparity`, `app/globals.css:616`). Same as
the template (`1e7d192`): neutrals, radius scale, +1px text steps, 16px phone
lift, 16/32px container padding, `overflow-x: clip`, the `bk-` rule family
(not diffed line by line). Different: brand ramp, fonts, display steps, container, and all
homepage, header and footer rules (the template has no `app/page.tsx`). Not
checked: computed styles in a browser, booking widget and book bar internals,
the confirmation page beyond its headings, other interior pages.

## Brand slot

| Token | This site | Source |
| --- | --- | --- |
| `--brand` ramp | mauve `b1`: 25 `#FBF9FA`, 300 `#BDA9B7`, 500 `#937786`, 600 `#785E6E`, 950 `#1A1216`, 975 `#110D0F` | `app/globals.css:28-31` |
| `--secondary` ramp | `s1` warm tan `#FDFBF6` to `#1F0F09`, the template's, unchanged; `s2` slate also unchanged. The old site's secondary `#AD8862` lives only as `--brand-strong` | `app/globals.css:34-43`, `:82` |
| `--accent` (primary fill as built) | `#D7CAD3` (`--brand-solid`) with `#1A1216` ink, 11.63:1. Under white text it is 1.58:1; the lightest mauve step that clears 4.5:1 under white is `b1-600` `#785E6E` (5.79:1; `b1-500` is 4.02:1). Checkout already uses `#7A5F6E` with white (5.69:1). The site's own `--accent` token is gold `#BC9A53`, for titles and links | `app/globals.css:87`, `:89`, `:1199`, `:2575`; `components/HeroSearch.tsx:264` |
| `--font-display` | Playfair Display 400, 500 (next/font) | `app/globals.css:149`; `app/layout.tsx:33-41` |
| `--font-body` | DM Sans 400 to 700; Lora 500 italic as `--font-accent` | `app/globals.css:150`, `:154`; `app/layout.tsx:14-28` |
| `--radius-button` | full (999px / 100px) on desktop; the phone hero fields and Search are 14px | `app/globals.css:1186`; `components/HeroSearch.tsx:356`, `:359` |
| `--radius-card` | 16px (`2xl`) on the stay card; panels 24px, Local Favorites cards 12px on phones | `app/globals.css:2263`; `app/page.tsx:676`, `:1075` |
| `--button-case`, `--button-tracking` | mixed: header "Book Now" none, 0; hero "SEARCH" uppercase 0.04em; sticky "SEARCH" uppercase 0.1em; `/listings` "Search" none; "Learn more" uppercase, 0; Plan "BOOK NOW" typed in caps, 0.04em | `app/globals.css:517-526`; `components/HeroSearch.tsx:265-266`; `components/MobileStickySearch.tsx:124`; `app/listings/page.tsx:179`; `app/page.tsx:510`, `:420`, `:799` |

## Token drift from tokens.css

| Area | tokens.css | This site | Source |
| --- | --- | --- | --- |
| Neutrals | `n-0` to `n-975` | same ramp as `nn-*`, plus `#121212`, `#151515`, `#171215` aliases; the page roles are near-blacks (`--bg` `#121212`), not neutral steps | `app/globals.css:46-53`, `:64-69` |
| Text xs to xl | 12/18, 14/20, 16/24, 18/28, 20/30 | 13/19, 15/21, 17/25, 19/29, 21/31 ("+1px, owner request 2026-09-02") | `app/globals.css:107-115` |
| Display steps | xs 24/32 to 2xl 72/90 | xs 24/32 and sm 30/38 match; then `--display-tablet` 36/44, md 48/60, lg 60/72, xl 72/90, 2xl 90/108: every name above sm is one step bigger | `app/globals.css:116-122` |
| Display by breakpoint | pairs step down | 768 to 1023: md and lg 36/44, xl 48/60; phones: md 30/38, lg 36/44, xl 46/60, 2xl 60/72 (46 is off the scale) | `app/globals.css:177-183`, `:206-213` |
| Homepage headings | tokens | `.ir-h2` hard-coded 48/60; phones 34/44, "Where" 28/38, most others 30/38 with +0.2px; About H1 48/60, -1px | `app/page.tsx:499-503`, `:964`, `:1041`, `:562` |
| vw clamps | none | `/listings` title `clamp(2.1rem, 3.6vw, 3rem)` at line height 1.342; listing title `clamp(--display-sm, 4vw, --display-lg)` | `app/listings/page.tsx:138`; `app/property/[slug]/page.tsx:498` |
| Below 12px | none | search calendar weekdays `0.7rem` (11.2px), hint `0.78rem`, days `0.8rem` (12.8px); map credit 10px; booking calendar prices 11px. Dead rules at 10 and 11px: `.stay-card-trust`, `.ss-footer-dark-byline` | `components/RangeCalendar.tsx:184-189`; `app/property/[slug]/page.tsx:533`; `app/globals.css:1851`, `:1706-1719`, `:748-755` |
| Tracking | -2% from display-md | h1 -2px, h2 -1px, `.display` -1px and -0.01em; eyebrows 5.28px (0.33em), `/listings` eyebrow 0.3em, menu heads 0.15em | `app/globals.css:1555-1556`, `:1164`, `:1567`; `app/page.tsx:495`; `app/listings/page.tsx:137`; `app/globals.css:1027` |
| Off-grid spacing | 4px steps | header 65 / 95 / 69px tall; hero search at `top: 618px`; book bar `12px 14px`; signature 179.44px; Plan heading margin 8.722% | `app/globals.css:272`, `:546`, `:578`, `:2045`; `app/page.tsx:546`, `:850`, `:1149` |
| Section padding | 64 / 96, height auto | fixed heights (hero 1024, About 717, Where 1055, Local Favorites 1024, reviews 931, benefits 717, thanks 1024) with tops of 80 to 176px; 96px on phones | `app/page.tsx:528`, `:551`, `:594`, `:636`, `:654`, `:684`, `:725`, `:829`, `:1089`, `:1124`, `:1165` |
| Container | 1280, 16 / 32px | `--container-max` 1120; homepage `.ir-narrow` 1168 with 24px sides; header `max(24px, ...)` | `app/globals.css:125`, `:280`; `app/page.tsx:489` |
| Radius | scale only | scale identical; off it: mega panel `16px 16px 36px 36px`, phone search 22 and 14px | `app/globals.css:97-99`, `:373`; `components/HeroSearch.tsx:350-359` |
| Shadows | xs to 3xl | only `--shadow-card` and `--shadow-float` (dark-theme), plus one-off box-shadows per component | `app/globals.css:165-166`, `:2264`; `app/page.tsx:678`, `:731` |
| Breakpoints | 768, 1024 | 380, 540, 560, 600, 640, 720, 767/768, 959, 1023/1024, 1439 (an empty block) | `app/globals.css:536`, `:571`, `:828`; `components/MobileStickySearch.tsx:130`; `components/HeroSearch.tsx:347` |
| Phone small-text lift | xs and sm to 16 | same (template's) | `app/globals.css:219-224` |
| 16px inputs below 1024 | yes | only up to 767px | `app/globals.css:2166-2181` |
| overflow-x | clip | clip on `html` and `body` | `app/globals.css:1111`, `:1120` |

## Header

### Desktop
Logo SVG 167 x 34. Nav Home, Stays, Local Favorites, About Us at 16px/400
`#FAFAFA`, a 1px underline on the current page (`app/globals.css:310-323`,
`:478-486`). Right: a 46px call button and Book Now, a transparent pill with a
white ring, 46px, 18px/400, sentence case, mauve label `#BDA9B7`, to
`/listings`, hidden on listing pages (`app/globals.css:497-534`;
`components/HeaderBookNow.tsx:12-20`). The bar is `rgba(22, 22, 22, 0.8)` with
a white 20% rule, `position: absolute` over the hero, so it scrolls away: no
scrolled state (`app/globals.css:267-293`). Stays opens a mega menu on hover or
focus (a click goes to `/stays`), closing 180ms after the pointer leaves, on
Esc or outside click (`components/HeaderNav.tsx:57`, `:109-128`, `:155-156`):
four hand-picked stays (216px photo, name 16/400, meta 14/20), "View all
listings" and a 10% OFF offer row; no places column (`:50-55`, `:184-206`).
Local Favorites opens a three-region dropdown (`:169-177`).

### Phone
768 to 1023px: a 95px header with the actions first, Book Now wrapping to two
lines (66px), the logo, then the nav at 15px wrapping on the right
(`app/globals.css:539-570`). 600px and below: 69px, burger, logo 127 x 26, a
38px call button and a 45px Book Now (hidden on `/` and `/listings`)
(`:571-592`, `:2434`). The burger shows below 768px but the desktop nav only
hides at 600px, so from the CSS 601 to 767px shows both (`:579`,
`:1106-1108`); not seen in a browser. Burger paints 20 x 28 with a 44px hit
area; the call button 38px with a 44px hit area (`:983-993`, `:2134-2159`).
The menu is a full-screen dialog portalled to `body`: 44px close top right,
logo, "Book Your Stays" with the same four stays as 104 x 72 rows, View All
Listings, a Quick Menu of eight rows, Book Now and Claim 10% Off, the phone
number; focus trap, Esc, scroll lock (`components/NavDrawer.tsx:39-50`,
`:68-95`, `:163-221`; `app/globals.css:1002-1104`).

## Homepage order

1. Hero: video under a flat 48% scrim, logo image (no text H1), tagline,
   `HeroSearch`; 1024px tall (`app/page.tsx:231-252`, `:528-547`)
2. About: H1 "Inspired Retreats", Lora lede, Learn more, photo and Vimeo tile collage (`:254-293`)
3. Our Listings: sticky head with VIEW ALL beside all 12 `StayCard`s (`:296-319`)
4. Where Are We Located?: map iframe; a still that opens `MapDialog` on phones (`:322-337`, `:650`, `:1043-1055`)
5. Local Favorites: three region cards (`:340-361`)
6. Testimonial: Superhost badge, "+1500 Reviews", "2 Years Hosting", Elfsight reviews (`:364-384`)
7. Benefits of Booking With Us (`:387-401`)
8. Follow Us On Instagram: Elfsight (`:404-413`)
9. Plan Your Stay: BOOK NOW pill and a 30s photo marquee (`:416-440`, `:807-815`)
10. Sign Up & Get 10% Off: `components/SignupSection.tsx` (`:443`)
11. Thank You: founder letter card (`:446-470`)
12. `MobileStickySearch`; footer from `components/SiteChrome.tsx:121-230` (`:471`)

Live (https://stayinspiredretreats.com, read 23:14): matches.

Against the README skeleton the order holds, steps 1 to 3 and 5 to 13.
Missing: the Featured In row and a text H1 in the hero (the H1 sits in About),
and step 4, Offers. The stays band shows all 12, not six and "View all stays".
The review stats are copy facts to check with the client (README, Do).

## Results page

`/listings` (the hero search's target, `components/HeroSearch.tsx:119`):
`app/listings/page.tsx` and `components/ListingsBrowser.tsx`. Dark photo band,
H1 "Our Listings" (`app/listings/page.tsx:97-100`), then Dates and Guests as
56px cream pills and a 56px `#D7CAD3` Search (`:145-146`, `:179`;
`components/ListingsBrowser.tsx:322-376`); Start Over once searching and the
count, "12 Properties" (`:378-396`). `StayCard`s three across, two at 1024px,
one at 720px, 28px gaps (`app/listings/page.tsx:206-213`). It filters on the
client, so the only loading state is the Suspense line (`:102`); empty: "No
cabins match your search." with a reason and Start Over
(`components/ListingsBrowser.tsx:400-408`); no error state (fails open). No
map, sort, filters or chips. Phones: the bar stacks (52px pills, full-width
Search) and pickers open bottom sheets (`:432-460`). The nav's Stays goes to a
second list, `/stays`: region jump links, a date form to `/stays/search`, cards
by region two across (`app/stays/StaysView.tsx:123-188`, `:322`).

## Listing page

`/property/[slug]`, `app/property/[slug]/page.tsx`. Gallery (`:207`): desktop
`2fr 1fr 1fr`, `clamp(280px, 45vw, 480px)`, "Show all photos"; phones a swipe
carousel; both open a sliding lightbox (`components/PhotoGallery.tsx:14-19`,
`:255`). Two columns, `1fr` and 380px, 56px apart (`:479`). Left: eyebrow "House in City, ST", H1, guests,
bedrooms and baths with icons (`:220-231`); a facts strip, Check-in,
Check-out, Min stay (`:236-239`); About This Place, Quick Tour (260px square
tiles), What this place offers, Availability (calendar, plus a booking
summary on phones), Where you'll be (an OpenStreetMap tile map mounted near
the viewport), Things To Know as folding rows (`:243-317`). Section titles are
24px body face 500 (live HTML). Right: the sticky `BookingWidget`
(`:324-332`), described only. Below 1024px the rail hides and
`MobileBookingBar` is the book bar (`:335`; `app/globals.css:1788-1792`,
`:2045`). Then You May Also Like with `StayCard`s and VIEW ALL (`:341-355`).
No reviews block: the review summary only feeds the JSON-LD (`:184-186`).

## Checkout page

Reference only. `/checkout`, `app/checkout/page.tsx` and
`components/CheckoutFlow.tsx`, on a light skin (`checkout-light`). Its own
sticky 64px bar: Back (keeps the dates), the dark logo, a lock and "Secure"; no
site header or footer (`app/checkout/page.tsx:56-97`). Two columns,
`minmax(0, 1fr)` and a 380px summary, 40px apart, the summary sticky at 80px
(`components/CheckoutFlow.tsx:388-391`, `:459`); one column below 1024px with
the summary first (`app/globals.css:2509-2513`). Form: Your details, Trip
details, a survey question, Payment with the Stripe PaymentElement
(`components/CheckoutFlow.tsx:397`, `:809-815`, `:956`, `:1069`). States: a
canceled-payment banner, skeletons, and whole-panel "Those dates just got
away" and "Checkout hit a snag" (`:345-363`). Any change here goes to AnhTuan
and Leshan.

## Against stays.md

| Component | Status | What differs |
| --- | --- | --- |
| Search pill | Partly | Frosted 8px ring (black 10%, 4px blur) round a cream row: Dates, Guests, SEARCH (uppercase); 54px, not `--field-h` 56; no Where although the site spans four regions; below 640px a stacked card, not "Start your search" |
| Range calendar | Partly | Two 252px months, 34px days at 12.8px, 30px arrows, no Clear in the popover; one month and 44px days on phones |
| Guest picker | Partly | Adults, Children and a Pets yes/no in a 340px dark popover, bottom sheet on phones; no Infants |
| Phone sticky search | Partly | Dates, Guests, SEARCH bar up to 959px, hides at the footer, `inert` while hidden; not one button, shows over the stays band, no `scroll-padding-bottom` |
| Desktop header and mega menu | Partly | Dark bar that scrolls away, no scrolled state; nav 16/400; Book Now outlined, 46px; four stays plus an offer row, no places column |
| Phone header and menu sheet | Partly | Burger, logo, call and Book Now (no search button); sheet order close to the spec but stays as single rows and no sticky Book now |
| Listing card | Partly | Five-photo track, but arrows and dots are decorative spans; photo about 1:1 (326 x 330); name 20/400 body face; "Starting at $X/night"; stats 13px |
| Search results page | Partly | List, count, Start Over and empty state; no map, split view, sort, filters or chips |
| Listing page | Partly | Same order up to Things To Know; no reviews; rail 380px at 56px, not 360 at 64 |
| Booking card | Partly | Sticky at 96px, 20px radius; dates and guests box, calendar inside, banners, lines, promo (engine, described only) |
| Book bar | Partly | Fixed below 1024px with price and action and the safe area; its hide rules not checked |
| Photo tour | Partly | A sliding lightbox; no two-column tour |
| Checkout | Match | Own bar, form plus 380px sticky summary, summary first on phones |
| Confirmation | Partly | Display H1 and two section titles read; caption bar and table not checked |

## Phone differences

- Below 1024px: booking rail hides, book bar shows, columns stack, 95px
  tablet header (`app/globals.css:539-570`, `:1788-1792`). Below 960px the
  sticky search can show (`components/MobileStickySearch.tsx:130`).
- Below 768px: display steps shrink, small text lifts to 16px, the burger
  shows, the hero is a centred column 780px tall, sections go one column
  (`app/globals.css:206-224`; `app/page.tsx:963-1172`). Below 640px the hero
  search stacks, below 600px the phone header (`components/HeroSearch.tsx:347`).
- Rules met: 6 (44px hit areas, 50px section CTAs), 8 (no entrance
  animations; all motion stops under reduced motion, `app/globals.css:2079-2082`),
  9 (clip).
- Partly: 2 (tokens lift, but card stats stay 13px, `app/globals.css:2300`);
  3 (16px inputs only to 767px); 4 (no hero text title; section titles mostly
  30/38 but 34/44 and 28/38 remain); 5 (bar, safe area and `viewportFit`
  present, `app/layout.tsx:53`, but no `scroll-padding-bottom`); 7 (one
  column, but stays and Local Favorites stack instead of a rail,
  `app/page.tsx:1032`, `:1074`).
- Broken: 1 (16px sides, but sections 96px on phones, `app/page.tsx:1089`,
  `:1124`, `:1148`, `:1165`).

## What to fix

The parity gate seals most values: each fix card re-seals it for its pages.

### Front end (a fix card on this site)

1. One primary button: header Book Now (`app/globals.css:510-534`), hero
   SEARCH (`components/HeroSearch.tsx:262-276`), sticky SEARCH
   (`components/MobileStickySearch.tsx:119-127`), `/listings` Search
   (`app/listings/page.tsx:179`), Plan BOOK NOW (`app/page.tsx:791-802`). Move
   to `--accent` `#D7CAD3` with `--accent-ink` `#1A1216` (11.63:1), or
   `#785E6E` with white if the system keeps white ink; one `--button-case`;
   `--button-h-md` in the header, `--button-h-lg` for section CTAs.
2. Type onto the UUI pairs: text 13 to 21 back to 12 to 20
   (`app/globals.css:111-115`); display names back to their sizes
   (`:116-122`, `:177-183`, `:206-213`); `.ir-h2` and About H1 on
   `--display-md` / `--display-sm` (`app/page.tsx:499-503`, `:562`, `:964`,
   `:1041`); card stats to `--text-sm` (`app/globals.css:2300`).
3. Section rhythm: drop the fixed heights and 80 to 176px tops for
   `--section-y` 64/96 and `height: auto` (`app/page.tsx:528`, `:551`, `:594`,
   `:636`, `:654`, `:684`, `:725`, `:829`); 64px on phones (`:1089`, `:1124`,
   `:1148`, `:1165`).
4. Header: fixed, `--header-h` 72/64 instead of 65/95/69, `--bg-deep` once
   scrolled; nav `--text-sm` 500; hide the desktop nav and show the burger
   below 1024px, which also removes the 601 to 767px overlap
   (`app/globals.css:267-293`, `:310-323`, `:539-592`, `:1106-1108`).
5. Search calendar text: weekdays, days and hint to `--text-xs` and
   `--text-sm`, days 40px (`components/RangeCalendar.tsx:184-189`); map credit
   to `--text-xs` (`app/property/[slug]/page.tsx:533`).
6. Homepage stays: six cards and "View all stays" (`app/page.tsx:313-316`);
   stays and Local Favorites as scroll-snap rails on phones (`:1032`, `:1074`).
7. Hero: a text H1 and the Featured In row (`app/page.tsx:236-251`; README
   components). If Offers exist, add them after the stays.
8. Inputs: widen the 16px rule to 1023px (`app/globals.css:2166`).
9. Phone search: one "Start your search" button and sheet instead of the
   stacked card, sticky bar below 1024px, `scroll-padding-bottom` on `html`
   (`components/HeroSearch.tsx:347-360`; `components/MobileStickySearch.tsx:130`).
   It feeds availability, so it starts with AnhTuan's question (stays.md).
10. Dead CSS: the unused `DM Sans Numerals` face (`app/globals.css:12-19`),
    `.stay-card-trust` (`:1706-1719`), `.ss-footer-dark-byline` (`:748-755`),
    `.reveal` (`:1342-1350`), `.ir-rev*` and `.ir-ig*` (`app/page.tsx:694-767`).

Left out on purpose: the footer "10% OFF" pill is 3.06:1, a recorded owner
choice to match the old site (`app/globals.css:889-896`); it needs the owner's
yes first.

### Goes to AnhTuan and Leshan

- Booking calendar nightly prices at 11px on desktop (`app/globals.css:1851`).
- Card price wording "Starting at $X/night" against stays.md's "From $X /
  night" (`components/StayCard.tsx:148-149`): a price display.
- Checkout Pay button `#7A5F6E` with white (`app/globals.css:2575`) once the
  site primary is chosen, and the booking rail width and sticky offset
  (`app/property/[slug]/page.tsx:479`; `app/globals.css:1921`).
