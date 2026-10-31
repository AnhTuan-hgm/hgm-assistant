# Hostaway template

`hgmwebteam/ai-website-template-hostaway`, read at `origin/main` `3e5b019` (2026-08-18) with
`git show` only, in `TEMPLATES /Ai Website - Template - Hostaway`; the local checkout is at the
same commit. No live site: the template has none, so there is no live check. It ships the
Taberg Falls engine pinned at `7238f0a` (`UPSTREAM.md:6`), Hostaway and Stripe, branded as
the placeholder "Lush Hollow" (`site.config.ts:27`). This is the baseline a new Hostaway site
starts from (AwayFrames is an earlier cut of it, `registry/ai-sites.md`), so every row below
is something a new site inherits and "What to fix" is what to fix here once. Not checked:
computed styles in a browser, a phone, `/home-1`, `/admin`, and anything in `public/`.

## Brand slot

As shipped, the slot holds Taberg's values under the Lush Hollow name.

| Token | This template | Source |
| --- | --- | --- |
| `--brand` ramp | `b1` green `#FAFBF9` (25) to `#090C09` (975), Taberg's | `app/globals.css:1610-1614` |
| `--secondary` ramp | `s1` tan/rust `#FDFBF6` to `#0F0705`; a third ramp `s2` taupe; `muddy-200` | `app/globals.css:1616-1628` |
| `--accent` | `#1F2A1F` (off the ramp), label `#FAFBF9`: 14.36:1, clears 4.5:1. Lightest step that clears it: `b1-500 #5F7059` (5.32:1); `b1-400` 4.14:1. Phone SEARCH is a gold gradient, menu Reserve `#D4B787`, checkout Pay `b1-500` | `components/SiteChrome.tsx:101-107`; `app/page.tsx:680-687`, `:996-1003`; `components/MobileMenu.tsx:187-191`; `app/checkout/page.tsx:257-259` |
| `--font-display` | Playfair Display from a Google Fonts stylesheet, not `next/font` | `app/layout.tsx:82-87`; `app/globals.css:13`, `:1653` |
| `--font-body` | Montserrat, same stylesheet; Cormorant Garamond 300 by name for the sign-off | `app/layout.tsx:85`; `app/page.tsx:870` |
| `--radius-button` | `full` on header, Search, Reserve; section outline CTAs square | `SiteChrome.tsx:104`; `page.tsx:580-589` |
| `--radius-card` | none on stay cards; `xl` and `2xl` on panels | `page.tsx:717`; `app/stays/page.tsx:131` |
| `--button-case`, `--button-tracking` | mixed: sentence case 0; Search uppercase 0.06em; phone SEARCH uppercase 0.16em; cream outline uppercase 0.18em | `SiteChrome.tsx:101-107`; `page.tsx:680-687`, `:1000`, `:589` |

`README.md:71-72` says a site is branded by `site.config.ts`, "the design tokens in
`app/globals.css`", photos and copy. That is not enough: 140 lines in 18 front-end files
outside `globals.css` hardcode Taberg's colours (`#1f2a1f`, `rgba(9,12,9,..)`, `#d4b787`,
`#f5f1e8`, `#2f3a2e`, `#ebe3d3`, `rgba(211,169,118,..)`): `page.tsx` 39 lines,
`PropertyView.tsx` 19, `HomeSections.tsx` 13, `MobileMenu.tsx` 10 (`git grep -c` at `3e5b019`).
Changing the ramps in `globals.css` leaves most of the site green and tan.

## Token drift from tokens.css

Same structure as Taberg: each page styles itself in an inline `<style>` block
(`app/page.tsx:563-1056`, `SiteChrome.tsx:70-127`, `stays/page.tsx:43-171`, `PropertyView.tsx`
from `:1756`), and `globals.css:61-1604` styles only `/home-1`. The front-end files that are
byte-identical to Taberg at `336ab85` (`MockupHeroSearch`, `MobileStickySearch`,
`RangeCalendar`, `StaysMegaMenu`, `StaysSearch`) keep Taberg's line numbers.

| Area | tokens.css | This template | Source |
| --- | --- | --- | --- |
| Neutrals | `--n-*` | `--color-nn-25` to `975` identical; components use raw hexes instead (above) | `globals.css:1630-1634` |
| Type tokens | 11 pairs | `--text-xs` to `--text-xl` in px with no line heights; `display-xs` 24/32 only | `globals.css:1655-1656` |
| Body sizes off scale | 12 to 20 | 15px hero fields, 17px leads, 19px travel values | `page.tsx:645`, `:705`, `:714`, `:737`, `:756`, `:741` |
| Headings by `vw` clamp | step pairs | section `clamp(2.1rem, 3.6vw, 3rem)` / 1.342 / +0.28px; story `clamp(2.2rem, 3.4vw, 3rem)`; listing `clamp(2rem, 4vw, 2.9rem)`; phones 1.5 to 1.7rem | `page.tsx:573-577`, `:699-702`, `:917-921`; `PropertyView.tsx:1772` |
| Below 12px | floor 12px | 85 lines outside `/admin` set 0.5 to 0.79rem or 10px; on live pages: card meta and links 0.72rem, phone SEARCH 0.7rem, results meta 0.72rem, mega 0.72/0.74rem, listing eyebrow 0.74rem, weekdays 0.7rem, legend 10px | `page.tsx:727`, `:729`, `:1000`; `stays/page.tsx:142`, `:148`, `:151`; `StaysMegaMenu.tsx:102`, `:120`, `:141`, `:144`; `PropertyView.tsx:1773`, `:1870`; `RangeCalendar.tsx:169` |
| Tracking | one eyebrow value | 0.3em, 0.53em, 0.18em eyebrows; 0.22em meta | `page.tsx:566-570`, `:727` |
| Off-grid spacing | 4px steps | hero gap 50px, cards top 42px, location gap 57px, travel rows 18/19px, cream button 14.5px 37px, phone sides 1.3rem (20.8px) | `page.tsx:615`, `:716`, `:739`, `:742`, `:589`, `:1008-1033` |
| Section padding | 64 / 96 | 96, 120/105, 120, 80, 76/84, 104/64, 96, 96, 104/34 | `page.tsx:693`, `:711`, `:734`, `:752`, `:776-779`, `:807-810`, `:823`, `:837`, `:855` |
| Container | 1280, 16/32 | 1136 home, 1120 header/results/listing, 1280 footer; 40px sides | `page.tsx:565`; `SiteChrome.tsx:79`, `:226`; `PropertyView.tsx:1756` |
| Radius | UUI scale | scale present; raw `100px`, `12px` beside it | `globals.css:1636-1638`; `PropertyView.tsx:1793` |
| Shadows | `xs` to `3xl` | none as tokens; every one by hand | `page.tsx:717`; `PropertyView.tsx:1953` |
| Breakpoints | 768, 1024 | 360, 720, 880, 900, 960, 1024, 1330 | `page.tsx:885`, `:890`, `:914`, `:1039`; `StaysMegaMenu.tsx:146`; `SiteChrome.tsx:110`, `:266` |
| Phone small-text lift | 16px | none | `globals.css:1655` |
| 16px inputs below 1024px | yes | `/stays` pills 0.95rem until 720px; hero fields 15px until 720px | `stays/page.tsx:81-86`, `:167`; `page.tsx:645` |
| overflow-x | `clip` | `clip` on `html` and `body` | `globals.css:41`, `:49` |
| Fonts | `next/font`, swap, preload display | render-blocking Google Fonts CSS, three families | `layout.tsx:82-87` |

## Header

### Desktop
Identical in layout to Taberg's (`SiteChrome.tsx` differs only in brand strings and the logo
path `/brand/logo.svg`, `:49`). Sticky 62px dark glass `rgba(22,22,22,0.8)` above the hero
(`:72-79`); logo 42px; nav Stays, Things To Do, About Us at 16px 400, 40px tall (`:91-96`);
"Reserve Your Stay" `#1F2A1F` pill 40px, sentence case (`:101-107`). No scroll state. Mega
menu as Taberg's (`StaysMegaMenu.tsx:20-146`): hover or focus, two stays, a hardcoded "$100
Off" tile with Taberg's photo `/home/story-firepit-dusk.webp` (`:60`), no Esc, click on Stays
navigates.

### Phone
At 960px (`SiteChrome.tsx:110-126`): burger left (42px, `MobileMenu.tsx:109`), logo centred
32px, "Book Now" right (about 38px). Full-screen `#1F2A1F` sheet: 40px close, stays as rows,
"View All Listings", Quick Menu, Reserve Your Stay and "Claim $100 Off" (`MobileMenu.tsx:49-99`,
`:118-199`). Esc and scroll lock only (`:21-31`).

## Homepage order

1. Hero: video with a poster, `/home/hero-lockup-v2.svg` as the H1, tagline, search pill
   (`page.tsx:151-179`)
2. Story (`:182`) 3. Featured cabins, three live cards (`:203`) 4. Location with travel
   times "From City #1 ..." and an illustrated map (`:231`) 5. Local favorites (`:274`)
6. Testimonials carousel with three placeholder reviews "Guest A/B/C"
   (`:296`; `TestimonialsCarousel.tsx:9-12`, `:20-40`)
7. Benefits (`:299`) 8. Instagram, Elfsight (`:337`) 9. Plan your stay CTA and marquee
   (`:365`) 10. Newsletter; with `ghlFormId` empty it shows "Email us to claim the offer"
   (`:380`, `:404-425`) 11. Thank you (`:432`) 12. Footer and phone sticky search (`:487-490`)

No live site to compare. Against the README's 13 steps: Offers (4) and the hero's Featured In
row are missing; the rest is in order. This is the README's "Hostaway template" row.

## Results page

`/stays`, `app/stays/page.tsx` and `components/StaysSearch.tsx` (identical to Taberg's). Dark
forest photo, centred "All Listings" head; a bar of 56px white pills (Select a Property,
Dates, Guests number input, Search); Start Over and the count; 3, 2, 1 columns; dark
square-cornered cards with 1:0.95 photos, 0.72rem uppercase meta, "View Details"
(`stays/page.tsx:69-151`; `StaysSearch.tsx:43-298`). States: skeletons, empty with the
reason, an error line without retry. No map, filters, sort or chips.

## Listing page

`/property/[slug]`, `app/property/[slug]/page.tsx` (header without Book Now, `:138`) and
`components/PropertyView.tsx`. Same order as Taberg: gallery (`:1250`, grid `:335`, phone
carousel `:311`, lightbox `:370`), title block (`:1264`), facts strip (`:1282`), About
(`:1295`), Quick Tour (`:1306`), amenities (`:1336`), Availability price calendar (`:1350`),
live map iframe (`:1483`, `:1917`), Things To Know folding rows (`:1503-1609`), Reviews when
rated (`:1611`), booking card on the right (`:1626-1637`; describe only: sticky at 104px,
`#E5E9E2` card, dates box, guests stepper, banners, Reserve, line items, promo, 50/50 note;
`:728`, `:1953-2010`), You May Also Like with a "$100 Off" tile (`:1643-1670`), book bar below
1024px (`:1683-1700`, `:2113-2116`). Columns `1fr 360px` (`:1759`). Taberg's `PromoBanner`
is not in the template.

## Checkout page

Reference only. `app/checkout/page.tsx`, `components/CheckoutFlow.tsx`: white 64px bar
with Back, logo and Secure (`page.tsx:83`); form and a 380px summary 72px apart (`:94`),
summary first below 1024px (`:326-328`). Contact information, Trip details, Special
requests, attribution survey, Payment details, policies, Pay at `b1-500` (`CheckoutFlow.tsx:286-475`,
`page.tsx:257-259`); summary with photo, dates strip, breakdown, schedule (`:826`); panels for
unavailable, unconfigured and error (`:747`). Confirmation as Taberg's.

## Against stays.md

Same components as Taberg, so the same verdicts.

| Component | Status | What differs |
| --- | --- | --- |
| Search pill | Partly | Frosted ring round a 56px ivory row; no labels; uppercase dark Search; phones stack three pills |
| Range calendar | Partly | 252px months, 34px days, 0.7rem weekdays, no today mark or Clear; one-month popover on phones |
| Guest picker | Partly | One row, 32px steppers, popover only; number input on `/stays` |
| Phone sticky search | Partly | Right show and hide rules and safe area, but only to 720px and the whole row, no scroll padding |
| Desktop header and mega menu | Partly | Dark glass, never transparent; 16px nav; hover-only mega, no Esc |
| Phone header and menu sheet | Partly | Book Now instead of search; 42px and 40px targets; no focus trap |
| Listing card | Miss | Square dark card, 1:0.9 or 1:0.95 photo, no photo track, View Details link instead of a whole-card link |
| Search results page | Partly | No map, filters, sort or chips; error without Try again |
| Listing page | Partly | Facts strip and Quick Tour added; Reviews after Things to know; live map iframe |
| Booking card | Partly | Same parts; "..." while pricing (`PropertyView.tsx:892-911`) |
| Book bar | Partly | `#1F2A1F` button on a `rgba(9,12,9,0.94)` bar, 1.32:1 against it |
| Photo tour | Partly | Viewer only; no two-column tour page |
| Checkout | Match | Own bar, 380px summary, summary first on phones, one-page form, states |
| Confirmation | Match | Same parts plus a timeline |

## Phone differences

- 1024px: two cards, stacked story and location, book bar for the booking card
  (`page.tsx:890-912`; `PropertyView.tsx:2107-2116`). 960px: phone header. 900px: benefits
  one column (`page.tsx:885`). 720px: titles 1.5 to 1.7rem, stacked hero pills, sticky
  search, one-column cards, 20.8px sides (`page.tsx:914-1037`).
- The hero video loads on phones too: the loader only checks reduced motion
  (`page.tsx:503`); Taberg later skipped it below 900px and on Save-Data.
- Rules met: 9 (`overflow-x: clip`). Partly: 3 (inputs 15 to 15.2px from 721 to 1023px),
  5 (safe area and `viewportFit: cover`, `layout.tsx:22-27`, but only to 720px and no scroll
  padding), 7 (cards stack instead of a rail), 8 (reduced motion honoured,
  `globals.css:1750-1767`; entrance animations on phones, `:1678-1696`). Broken: 1 (20.8px
  sides), 2 (no lift), 4 (image hero, 24 to 27.2px titles without pairs), 6 (targets 42, 40,
  38, 32, 30px).

## What to fix

### Front end (a fix card on this site)
1. Make the brand slot real: move the 140 hardcoded colour lines outside `globals.css` onto
   role tokens (`--bg-deep`, `--accent`, `--ink`, `--on-deep`), and rename `b1` / `s1` to
   `--brand-*` / `--secondary-*` (`globals.css:1610-1628`; `page.tsx`, `PropertyView.tsx`,
   `HomeSections.tsx`, `MobileMenu.tsx` first). Then `README.md:71-72` is true.
2. Section outline buttons fail AA: `#72816C` at 16px is 4.00:1 on `s1-25` and 3.85:1 on
   `s1-50` (`page.tsx:580-587`). Use `--ink-soft` (`b1-500`: 5.14 and 4.94:1); Taberg already
   moved to `#66755F`.
3. "Where We Are" eyebrow `s1-600` on `#EBE3D3`, 3.92:1 at 12px (`page.tsx:571`, `:734`):
   `s1-700` (5.51:1).
4. Everything under 12px to `--text-xs` 12/18, plus the phone lift (`page.tsx:727`, `:729`,
   `:1000`; `stays/page.tsx:142`, `:148`, `:151`; `StaysMegaMenu.tsx:102`, `:120`, `:141`,
   `:144`; `PropertyView.tsx:1773`, `:1870`; `RangeCalendar.tsx:169`).
5. One primary button from `--accent` with one case and `--radius-button`; outlines at
   `--button-h-lg` (`SiteChrome.tsx:101-107`; `page.tsx:580-589`, `:680-687`, `:996-1003`;
   `MobileMenu.tsx:187-191`).
6. Headings on `--display-*` pairs, not clamps (`page.tsx:573-577`, `:699-702`, `:917-921`;
   `PropertyView.tsx:1768`, `:1772`).
7. Load fonts with `next/font`, swap, preload only the display face; port Taberg's
   `app/layout.tsx:14-34` in place of `layout.tsx:82-87`.
8. Gate the "$100 Off" surfaces on `SITE.ghlFormId`: the mega tile (`StaysMegaMenu.tsx:53-71`),
   "Claim $100 Off" (`MobileMenu.tsx:91-97`) and the listing tile (`PropertyView.tsx:1652-1670`)
   fire `tf-open-lead-popup`, but the popup mounts only when `ghlFormId` is set
   (`layout.tsx:116`), and it ships empty (`site.config.ts:43`). On a new site they do nothing.
9. Phones: sticky search below 1024px with `scroll-padding-bottom` (`page.tsx:914`, `:945`);
   `/stays` inputs 16px below 1024px (`stays/page.tsx:81-86`); targets to 44px
   (`MobileMenu.tsx:109`, `:130`; `SiteChrome.tsx:115`); steppers, calendar arrows and days
   to 40/48px (`page.tsx:672-673`; `RangeCalendar.tsx:156`, `:171`; these feed availability,
   ask first).
10. Spacing on the 4px grid with `--section-y` 64/96 and 16px phone sides (`page.tsx:693`,
    `:711`, `:734`, `:776-779`, `:807-810`, `:855`, `:1008-1033`); one stay card with
    `--radius-card` and a 4:3 photo (`page.tsx:716-729`; `stays/page.tsx:131-151`).

`UPSTREAM.md:12-17` pins only the engine (`app/api`, `lib`, `netlify/functions`), so Taberg's
later front-end fixes (responsive AVIF hero poster, deferred posters, `next/font`, `#66755F`)
have no path into the template. A front-end pin beside the engine pin would carry them.

### Goes to AnhTuan and Leshan
- Booking card restyle and its "..." pricing state (`PropertyView.tsx:728`, `:892-911`,
  `:1953-2010`).
- Book bar button contrast against the bar (`PropertyView.tsx:1683-1700`, `:2113-2116`).
- Availability price calendar (`PropertyView.tsx:1350`).
- Checkout Pay at `b1-500` and its 0.7 / 0.72rem summary labels (`checkout/page.tsx:257-259`,
  `:271`, `:278`).
