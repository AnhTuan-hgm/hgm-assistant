# Taberg Falls

`hgmwebteam/taberg-falls`, read at `origin/main` `336ab85` (2026-10-30) with `git show`
only. The local checkout (`Taberg Fall VS/taberg-falls`) is at `ed238d4` (2026-06-23), 84
commits behind, so nothing came from its working tree. Live https://tabergfalls.com read
2026-10-30, 23:14 America/Toronto (HTML of `/`, `/stays`, `/property/the-bluff-at-taberg-falls`).
PMS Hostaway (six listings), own Stripe; the source of the Hostaway family, whose template
pins this repo's engine at `7238f0a` (`registry/ai-sites.md`). Not checked: computed styles
in a browser, a real phone, the GHL form and Elfsight feed, the lead popup, `/home-1`
(noindexed cinematic homepage), `/admin` and `/manual`.

## Brand slot

| Token | This site | Source |
| --- | --- | --- |
| `--brand` ramp | `b1` green, 13 steps `#FAFBF9` (25) to `#090C09` (975), plus `800-80` at 80% | `app/globals.css:1611-1615`, `design system/TOKENS.md:7-24` |
| `--secondary` ramp | `s1` tan/rust `#FDFBF6` to `#0F0705`; a third ramp `s2` taupe `#FBF9F8` to `#19130F`; `muddy-200 #DECBAA` | `app/globals.css:1617-1629` |
| `--accent` | `#1F2A1F` (off the ramp, between `b1-900 #272F25` and `b1-950 #151A14`), label `#FAFBF9`: 14.36:1. Clears 4.5:1. Lightest ramp step that clears it: `b1-500 #5F7059` (5.32:1); `b1-400` is 4.14:1. Other "primary" fills: phone SEARCH gold gradient `#E2C9A5` to `#C89057` under `#1F2A1F` (9.32 to 5.38:1), menu Reserve `#D4B787` (7.75:1), checkout Pay `b1-500` (5.12:1) | `components/SiteChrome.tsx:101-107`, `app/page.tsx:734-740`, `:1049-1056`, `components/MobileMenu.tsx:187-191`, `app/checkout/page.tsx:267-274` |
| `--font-display` | Playfair Display 400/500/600 and italics, `next/font`, swap | `app/layout.tsx:14-20` |
| `--font-body` | Montserrat 300 to 600, `next/font`; plus Cormorant Garamond 300 for the thank-you sign-off (not preloaded) | `app/layout.tsx:21-34`, `app/page.tsx:923` |
| `--radius-button` | `full` on header, hero Search, Reserve; section CTAs square (no radius) | `SiteChrome.tsx:104`, `page.tsx:736`, `:628-634` |
| `--radius-card` | none (0) on stay cards; `xl` 12px on mega cards and benefits; `2xl` on IG and newsletter panels | `page.tsx:771`, `components/StaysMegaMenu.tsx:106`, `page.tsx:847`, `:866`, `:893` |
| `--button-case`, `--button-tracking` | mixed: header and Reserve sentence case, 0; hero Search uppercase 0.06em; phone SEARCH uppercase 0.16em; "See all Villas" uppercase 0.18em at 12px | `SiteChrome.tsx:101-107`, `page.tsx:737`, `:1053`, `:637` |

## Token drift from tokens.css

Each page styles itself in an inline `<style>` block (`app/page.tsx:611-1108`,
`components/SiteChrome.tsx:70-127`, `app/stays/page.tsx:44-172`, `components/PropertyView.tsx`
from `:2035`). `app/globals.css:62-1605` styles only `/home-1` (`components/ScrollExperience.tsx`),
not the live homepage.

The hub README's row says Playfair Display / Montserrat, 12 to 20 type tokens, and "16 sizes
set between 0.6rem and 0.79rem". Fonts: confirmed (`app/layout.tsx:2`, `:14-26`;
`app/globals.css:1654-1655`). Tokens: confirmed, `--text-xs: 12px` to `--text-xl: 20px` plus
`--text-display-xs: 24px` (`app/globals.css:1657-1658`). The 16 does not reproduce at
`336ab85` (the README read the stale local checkout): public pages (admin and `/manual` left
out) set 81 font sizes from 0.6 to 0.78rem in 9 values (0.6, 0.62, 0.65, 0.66, 0.68, 0.7,
0.72, 0.74, 0.78rem), 59 of them under 12px; `globals.css` adds 9 from 0.5 to 0.58rem
(`/home-1` only); `PropertyView.tsx:2149` sets 10px.

| Area | tokens.css | This site | Source |
| --- | --- | --- | --- |
| Neutrals | `--n-0` to `--n-975` | `--color-nn-25` to `975` identical, but pages use raw hexes: 187 lines in 18 files hardcode `#1f2a1f`, `rgba(9,12,9,..)`, `#d4b787`, `#f5f1e8`, `#2f3a2e`, `#ebe3d3` or `rgba(211,169,118,..)`, 141 outside `globals.css` | `globals.css:1631-1635`; `git grep -c` at `336ab85` |
| Type tokens | 11 pairs with line heights | `--text-xs` to `--text-xl` in px, no line-height pairs; only `display-xs` has one (24/32); no `display-sm` and up | `globals.css:1657-1658` |
| Body sizes off scale | 12/14/16/18/20 | 15px hero fields, 17px leads, 19px travel values and benefit titles, 0.85rem prices, 0.9rem amenities | `page.tsx:699`, `:759`, `:768`, `:791`, `:795`, `:854`, `:782`; `PropertyView.tsx:2103` |
| Headings by `vw` clamp | step pairs | section `clamp(2.1rem, 3.6vw, 3rem)` at line height 1.342, +0.28px; story `clamp(2.2rem, 3.4vw, 3rem)` / 1.15; benefits `clamp(2rem, 3.4vw, 2.75rem)`; reviews `clamp(2rem, 5.2vw, 3.6rem)` / 1.12; listing title `clamp(2rem, 4vw, 2.9rem)` / 1.12 | `page.tsx:621-625`, `:753-756`, `:840-843`; `TestimonialsCarousel.tsx:206-210`; `PropertyView.tsx:2051` |
| Hero title | `--display-xl` | an SVG lockup as the H1, `clamp(250px, 28.75vw, 414px)` wide | `page.tsx:196-198`, `:673` |
| Below 12px | floor 12px | card meta and links 0.72rem (11.5px), phone SEARCH 0.7rem (11.2px), mega labels 0.72 and 0.74rem, listing eyebrow 0.74rem, calendar weekdays 0.7rem, legend 10px | `page.tsx:781`, `:783`, `:1053`; `StaysMegaMenu.tsx:102`, `:120`, `:141`, `:144`; `PropertyView.tsx:2052`, `:2149`; `RangeCalendar.tsx:169` |
| Tracking | one eyebrow value; -2% from display-md | eyebrows 0.3em, 0.53em, 0.18em, 0.34em; meta 0.22em; section titles +0.28px | `page.tsx:616`, `:751`, `:837`, `:781`; `TestimonialsCarousel.tsx:201` |
| Off-grid spacing | 4px steps | hero gap 50px, cards top 42px, "more" 27px, location gap 57px, travel rows 18/19px, IG card 41/59px, newsletter 45px sides, cream button 14.5px 37px, phone sides 1.3rem (20.8px) | `page.tsx:665`, `:770`, `:785`, `:796`, `:793`, `:867`, `:895`, `:637`, `:1061-1086` |
| Section padding | 64 / 96 | story 96, cabins 120/105, location 120, local favorites 80, benefits 76/84, IG 104/64, CTA 96, newsletter 96, thanks 104/34; phones 64, but 72 on cabins (top) and location, 48 under Instagram | `page.tsx:747`, `:765`, `:788`, `:806`, `:831`, `:862`, `:876`, `:890`, `:908`, `:1061-1086` |
| Container | 1280, sides 16/32 | homepage 1136; header, results, listing 1120; footer 1280; sides 40px (2.5rem), 16px only on the listing page | `page.tsx:613`; `SiteChrome.tsx:79`, `:226`; `stays/page.tsx:65`; `PropertyView.tsx:2035` |
| Radius scale | UUI scale | identical scale, but raw `100px`, `12px`, `4px` used beside it | `globals.css:1637-1639`; `page.tsx:684`, `:762`; `PropertyView.tsx:2072` |
| Shadows | `xs` to `3xl` | no shadow tokens; each set by hand, e.g. card `0 14px 36px rgba(0,0,0,.25)`, popover `0 30px 80px rgba(9,12,9,.45)` | `page.tsx:771`, `:713`; `PropertyView.tsx:2240` |
| Breakpoints | 768, 1024 | 360, 720, 880, 900, 960, 1024, 1330 (768 only on `/home-1`) | `page.tsx:1092`, `:967`, `:938`, `:943`; `StaysMegaMenu.tsx:146`; `SiteChrome.tsx:110`, `:266`; `globals.css:1298` |
| Phone small-text lift | xs and sm render 16px | none | `globals.css:1657` |
| 16px inputs below 1024px | yes | `/stays` pill inputs 0.95rem (15.2px) until 720px; hero fields 15px until 720px; checkout inputs 1rem | `stays/page.tsx:84`, `:168`; `page.tsx:699`, `:987`; `checkout/page.tsx:123` |
| overflow-x | `clip` | `clip` on `html` and `body` | `globals.css:42`, `:50` |

## Header

### Desktop
`SiteHeader` on the homepage, results and listing pages (`page.tsx:147`;
`SiteChrome.tsx:38-130`; its header comment still says "except home"). Sticky, 62px (6px
padding round a 50px row), near-black glass `rgba(22,22,22,0.8)` with an 8px blur and a
0.5px white-20% rule (`:72-79`). It sits above the hero, never transparent over it, and has
no scroll state or hide-on-scroll. Logo 42px tall, left (`:85`). Nav centred: Stays (mega),
Things To Do, About Us at 16px weight 400, 40px tall (`:91-96`). "Reserve Your Stay":
`#1F2A1F` pill, 16px 500, 40px tall, sentence case (`:61-64`, `:101-107`); the fill is
1.21:1 against the glass colour `#161616`, so the button reads by its label only. Listing pages pass `hideBookNow` (`app/property/[slug]/page.tsx:154`). Mega menu
(`StaysMegaMenu.tsx`): opens on hover or focus, closes 120ms after leaving (`:20-29`); the
Stays trigger is a link to `/stays`, so a click navigates; no Esc. Full-width panel fixed at
62px, `rgba(9,12,9,0.97)` (`:84-93`): "Featured Stays", two stays as 1:1 photo tiles, a "$100
Off" offer tile that opens the lead popup, "View All Listings" outline pill (`:38-78`).

### Phone
At 960px and below (`SiteChrome.tsx:110-126`): burger left, logo centred (32px), "Book Now"
right (0.85rem, `7px 1.1rem`, about 38px tall). Mega menu hidden from 880px
(`StaysMegaMenu.tsx:146`). The burger (42 x 42, `MobileMenu.tsx:107-111`) opens a
full-screen `#1F2A1F` sheet portalled to `body` (`:118-124`): 40px close top right, logo,
"Book Your Stays" with each stay as a row (104 x 72 photo, name, "2 Guests . 1 Bed"),
"View All Listings", "Quick Menu" (four rows, 14px padding at 16px), then Reserve Your Stay (`#D4B787`) and
Claim $100 Off (`:59-98`). Esc closes and the page stops scrolling (`:21-31`); no focus trap
or focus return in the code.

## Homepage order

1. Hero: photo with a desktop-only video, SVG lockup as H1, "Pause. Reconnect. Restore.",
   search pill (`page.tsx:152-204`, `components/MockupHeroSearch.tsx`)
2. Our Story: text and one square photo, "Learn our story" (`:207-225`)
3. Featured Villas: three live cards, "See all Villas" (`:228-263`)
4. Where We Are: copy, travel times, illustrated map SVG, Direction link (`:266-306`)
5. Local Favorites: one photo and copy (`:309-328`)
6. Testimonials: Google reviews carousel from `lib/reviews.ts` (`:331`, `components/TestimonialsCarousel.tsx`)
7. Benefits of booking with us over a looping video (`:334-369`)
8. Instagram, Elfsight feed loaded on approach (`:372-397`, `:576-606`)
9. Plan Your Stay: title, Book Now, photo marquee (`:400-412`)
10. Newsletter: "Sign Up & Get $100 Off" and the GHL iframe (`:415-463`)
11. Thank you, signed by Matt (`:466-514`)
12. Footer with a 160px fade into it; phone sticky search (`:519-524`, `SiteChrome.tsx:132-289`)

Live (https://tabergfalls.com, read 23:14): matches, heading for heading.

Against the README's 13 steps: Offers (4) is missing, and the hero has no Featured In row.
Everything else is present and in order; Local Favorites is one photo and a link rather than
cards. Same order as the Hostaway template row in the README.

## Results page

`/stays`: `app/stays/page.tsx`, `components/StaysSearch.tsx`. Dark forest photo behind
everything (`stays/page.tsx:52-56`); centred head: "Find Your Stays", H1 "All Listings",
lede (`:30-34`). A bar of white 56px pills: Select a Property (a `<select>` that sends you
to that stay), Dates (opens the shared range calendar), Guests (a number input), Search
(`#1F2A1F`, disabled until valid dates or a property) (`StaysSearch.tsx:188-241`). A toolbar:
Start Over and "N Properties" (`:244-254`). Grid 3 across, 2 at 1024px, 1 at 720px
(`stays/page.tsx:131`, `:155-162`). Card: dark `#1F2A1F`, square corners, photo 1:0.95, name
1.45rem, meta 0.72rem uppercase gold, price ("From $X / night", or "$1,437 . 4 nights" with
dates), "View Details" (`StaysSearch.tsx:43-72`; `stays/page.tsx:132-153`). With dates,
stays that are not open are dropped, not greyed (`StaysSearch.tsx:167`). States: three
pulsing skeleton cards (`:259-264`); "Loading stays..." as the server fallback (the live
HTML shows it); empty "No villas match your search." with the reason and Start Over
(`:286-296`); error line "Could not load stays. Please try again." with no retry button
(`:119`, `:256`). No map, filters, sort or place chips. Phone: the bar stacks, 52px pills
(`stays/page.tsx:164-169`).

## Listing page

`/property/[slug]`: `app/property/[slug]/page.tsx`, `components/PropertyView.tsx`. Order:
gallery (`:1484-1488`); title block, eyebrow "Villa in {city}, {state}", H1, guests, beds, baths,
rating (`:1496-1512`); facts strip: check-in, check-out, minimum stay, cleaning fee
(`:1515-1524`); About with Show More dialog (`:1527-1535`); Quick Tour rail of photos 6 and
up (`:1538-1566`); amenities, two columns, seven shown, "Show All N Amenities" dialog
(`:1569-1581`); Availability, a two-month price calendar with its own Reserve
(`:1584-1753`); Where you'll be, a live Google Maps iframe 300px tall, not click-to-activate
(`:1756-1770`, `:2204`); Things To Know folding rows, Cancellation open first, then security
deposit, house rules, safety, neighbourhood, plan your stay (`:1776-1883`); Reviews, stars
and score only, shown when Hostaway has a rating (`:1886-1896`); You May Also Like with an
offer tile in the empty slot (`:1917-1952`). Columns `1fr 360px`, 56px apart (`:2038`).
Gallery: `2fr 1fr 1fr` over two rows, 6px gaps, 12px radius, `clamp(280px, 45vw, 480px)`
tall, "Show all photos" (`:335-366`, `:2072`); a photo opens a black-95% lightbox with
arrows, counter and arrow keys (`:369-389`, `:2082`). Phones (720px): a 4:3 carousel with a
"1 / 12" counter (`:312-332`, `:2422`). Booking card (describe only): sticky at 104px, light
`#E5E9E2` card on the dark page, 16px radius, price "Starting at", a box with Check In / Check
Out and a Guests stepper, the calendar inside the card, Available or not-available banners
with the PMS reason, Reserve, "Best rate guaranteed", line items, promo code, the 50/50 note
(`:780-1033`, `:2240-2300`). Book bar below 1024px: "$X / night" and Check Availability
(jumps to `#availability`), or the total and Reserve (`:1959-1980`, `:2409-2418`).

## Checkout page

Reference only. `/checkout`: `app/checkout/page.tsx`, `components/CheckoutFlow.tsx`. Own
white 64px bar: Back to the stay, logo centred, lock and "Secure" (`page.tsx:60-75`,
`:93-100`). Two columns, form and a 380px summary 72px apart, summary sticky at 96px
(`:104-106`); below 1024px one column, summary first (`:335-339`). One-page form: Contact
information, Trip details, Special requests, an optional attribution survey, Payment details
(Stripe Elements), cancellation, security deposit and house-rules notes, error line, Pay
with the amount due now, terms dialog (`CheckoutFlow.tsx:286-530`). Summary: 66px photo,
"Villa", name, place; a Check-in / Check-out / Guests strip; Price breakdown; Payment
schedule; promo code (`:642-733`). States: skeletons, and panels for unavailable,
unconfigured and error (`:748-824`). Confirmation (`app/confirmation/page.tsx:154-230`):
header, title and kicker, a "Reservation Details" table with a caption at 560px, a "The
Journey" timeline, "We're here, anytime." with Message Your Hosts.

## Against stays.md

| Component | Status | What differs |
| --- | --- | --- |
| Search pill | Partly | Frosted ring (8px, 4px blur, black 10%) round an ivory 56px row of Dates, Guests and Search; no labels over values; Search is `#1F2A1F` uppercase 48px; phones get three stacked pills, not Start your search and a sheet (`page.tsx:682-740`, `:979-994`) |
| Range calendar | Partly | Two 252px months 30px apart, 34px days at 0.8rem, 0.7rem weekdays, ends `b1-600`, no today mark, no Clear, closes on the second tap; phones get one month in a 320px popover, not a sheet; 30px arrows (`RangeCalendar.tsx:143-186`) |
| Guest picker | Partly | One Guests row with 32px steppers in a popover, capped at the largest stay; no Done; no bottom sheet; `/stays` uses a number input (`MockupHeroSearch.tsx:149-158`, `StaysSearch.tsx:224-236`) |
| Phone sticky search | Partly | Shows past the hero, hides after Thank you, `inert` while hidden, safe area kept; only up to 720px, holds the whole Dates / Guests / SEARCH row; no `scroll-padding-bottom` (`MobileStickySearch.tsx:14-53`, `page.tsx:998-1060`) |
| Desktop header and mega menu | Partly | Dark glass, never transparent; nav 16px 400; mega menu has two stays and the offer, opens on hover or focus only, no Esc |
| Phone header and menu sheet | Partly | Burger, logo, Book Now (no search button); stays as rows, quick menu, two CTAs; 42px and 40px targets; no focus trap |
| Listing card | Miss | Square-cornered dark card, photo 1:0.9 or 1:0.95, no photo track or dots, uppercase 0.72rem meta, a separate View Details link instead of one whole-card link |
| Search results page | Partly | Bar, count, Start Over, grid, skeleton, empty; no map, filters, sort or place chips; error has no Try again |
| Listing page | Partly | Same blocks, but a facts strip and Quick Tour are added, Reviews come after Things to know, the map is a live iframe, no title card over the photo on phones |
| Booking card | Partly | Same parts and PMS reasons; pricing shows "..." instead of skeleton lines (`PropertyView.tsx:963-982`) |
| Book bar | Partly | Right content and safe area; the button `#1F2A1F` on a `rgba(9,12,9,0.94)` bar is 1.32:1 against it; pricing shows "..." |
| Photo tour | Partly | Photos open a viewer directly; no two-column tour page; in-page Quick Tour rail instead |
| Checkout | Match | Own bar, two columns at 380px, summary first on phones, one-page form, skeleton and whole-panel states |
| Confirmation | Match | Same parts, plus "The Journey" timeline (header colour not checked) |

## Phone differences

- 1024px: homepage grids go to two cards, story and location to one column; the booking
  card gives way to the book bar (`page.tsx:943-964`, `PropertyView.tsx:2409-2418`).
- 960px: phone header; 900px: hero video off, benefits one column (`page.tsx:656`, `:938`).
- 720px: section titles 1.5 to 1.7rem, hero pills stack, sticky search on, cards one
  column, sections 64 to 72px with 20.8px sides (`page.tsx:967-1089`); listing carousel.
- Rule 1 (16px sides, 64px sections): breaks, 20.8px sides; 72px on two sections.
- Rule 2 (small text at 16px): breaks, no lift.
- Rule 3 (16px inputs below 1024px): partly, `/stays` and hero fields are 15 to 15.2px
  from 721 to 1023px.
- Rule 4 (hero `display-md`, sections `display-sm` with pairs): breaks, the hero is an image
  and section titles are 24 to 27.2px without pairs.
- Rule 5 (sticky bar, safe area, scroll padding): partly, safe area and `viewportFit: cover`
  (`layout.tsx:40`) are there, but only to 720px and no `scroll-padding-bottom`.
- Rule 6 (44px targets): breaks, burger 42, close 40, header Book Now about 38, steppers 32,
  calendar arrows 30, days 34.
- Rule 7 (one column, card rail): partly, homepage cards stack one per row instead of a rail.
- Rule 8 (no entrance animation on phones; none under reduced motion): partly, reduced
  motion is honoured (`globals.css:1752-1769`, `page.tsx:1104-1107`), but `/stays`, listing
  and checkout rise in at every width (`globals.css:1680-1698`).
- Rule 9 (`overflow-x: clip`): meets.

## What to fix

### Front end (a fix card on this site)
1. "Where We Are" eyebrow `s1-600` on `#EBE3D3` is 3.92:1 at 12px (`page.tsx:270`, `:619`,
   `:788`): use `s1-700 #8C4431` (5.51:1). Rule: AA contrast.
2. Lift every size under 12px to `--text-xs` 12/18 and add the phone lift: `page.tsx:781`,
   `:783`, `:1053`; `stays/page.tsx:143`, `:149`, `:152`; `StaysMegaMenu.tsx:102`, `:120`,
   `:141`, `:144`; `PropertyView.tsx:2052`; `RangeCalendar.tsx:169`. Tokens: `--text-xs`,
   the 767px block of `tokens.css`.
3. One primary button: header Reserve, hero Search, phone SEARCH gradient, menu Reserve
   `#D4B787` take one `--accent` (`b1-900 #272F25` keeps today's look at 13.82:1; `b1-500`
   is the rule's step), one case and `--radius-button` (`SiteChrome.tsx:101-107`,
   `page.tsx:734-740`, `:1049-1056`, `MobileMenu.tsx:187-191`). Section outlines (42px tall,
   square, `page.tsx:628-646`) become the secondary button at `--button-h-lg`.
4. Headings onto pairs: `page.tsx:621-625`, `:753-756`, `:840-843`, `:871`, `:898`,
   `:970-974`; `TestimonialsCarousel.tsx:206-210`; `PropertyView.tsx:2047`, `:2051`. Tokens:
   `--display-md` desktop, `--display-sm` phones, `--display-tracking`.
5. Tap targets to 44px: burger (`MobileMenu.tsx:109`), sheet close (`:130`), phone Book Now
   (`SiteChrome.tsx:115`); steppers 32px (`page.tsx:727`), calendar arrows 30px and days
   34px (`RangeCalendar.tsx:156`, `:171`) to 40px, 48px on phones. The calendar and
   steppers feed availability: ask first (`stays.md`).
6. Phone sticky search below 1024px, not 720px (`page.tsx:967`, `:998`), with `html`
   `scroll-padding-bottom`; on phones one Start your search button and the sheet instead of
   stacked pills (`:979-994`). Feeds availability: ask first.
7. Spacing on the 4px grid and `--section-y` 64/96: `page.tsx:665`, `:765`, `:788`, `:796`,
   `:831`, `:862`, `:908`; phone sides 1.3rem to `--container-pad` 16px (`:1061-1086`).
8. 16px inputs below 1024px on `/stays` (`stays/page.tsx:84`; the fix sits at `:168` for
   720px only). Rule 3.
9. Mega menu opens on click as well as hover and closes on Esc (`StaysMegaMenu.tsx:29-33`);
   the phone sheet keeps Tab inside and returns focus (`MobileMenu.tsx:21-31`).
10. One stay card everywhere: `--radius-card`, 4:3 photo, whole card one link, name
    `--text-lg` 600, shadows from tokens (`page.tsx:236-256`, `:771-783`;
    `StaysSearch.tsx:43-72`; `stays/page.tsx:132-153`).

### Goes to AnhTuan and Leshan
- Booking card restyle: Reserve onto `--accent`, skeleton lines for the "..." pricing state
  (`PropertyView.tsx:780-1033`, `:963-982`, `:2240-2300`).
- Book bar: its `#1F2A1F` button on the near-black bar (1.32:1 against it) and its "..."
  total (`PropertyView.tsx:1959-1980`, `:2415-2418`).
- The in-page Availability price calendar (`PropertyView.tsx:1584-1753`).
- Checkout: Pay is `b1-500`, not the site's primary; summary labels at 0.7 and 0.72rem
  (`checkout/page.tsx:267-274`, `:281`, `:285`, `:288`).
