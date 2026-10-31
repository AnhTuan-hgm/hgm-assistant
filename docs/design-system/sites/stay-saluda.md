# Stay Saluda

`hgmwebteam/stay-saluda`, local folder `Stay Saluda LIVE`, read on `origin/guesty-migration` at
`83582d1` (2026-10-21). The local checkout is on `initial-import` at `e8e4027` (2026-08-27), 98
commits behind `guesty-migration` (and one terms-copy commit ahead); it was not read. Live site
https://staysaluda.com, read 2026-10-30 at 23:14 (America/Toronto): homepage, `/listings` and
`/property/high-top-cabin-at-cabin-fever-in-nc`, saved in `.wt-design-study/stay-saluda/`. PMS Guesty
(was BoomNow), Stripe on the shared EUS account, family "Guesty + own Stripe": Saluda is the source the
Guesty template was cut from (`registry/ai-sites.md`). The live HTML matches `guesty-migration`, not
`main` or `initial-import` (evidence under Homepage order). Not checked: which branch Netlify builds,
computed styles in a browser (every value below is what the code sets), `/stays`, `/faq` and the other
content pages live, the Elfsight and GoHighLevel widgets' insides, the lead popup.

Where Saluda equals the template, this file says so and points at
[template-guesty.md](template-guesty.md). Saluda is that template plus a full front end: header, mega
menu, phone menu sheet, homepage, hero search, phone sticky search, a results page, a real listing
card and gallery, and a light-themed checkout.

## Brand slot

| Token | This site | Source |
| --- | --- | --- |
| `--brand` ramp | as the template: `b1` green `#FAFBF8` to `#090D08`, 600 `#4D7040` | `app/globals.css:22-26` |
| `--secondary` ramp | as the template: `s1` warm tan, plus `s2` slate | `app/globals.css:28-38` |
| `--accent` (primary fill) | `.btn-primary` `#4D7040` with `#FCF8F0` label: 5.66:1 under white, 5.35:1 under its label (b1-500 is 3.78:1). But the hero Search is sage `#A3C294` with `#090D08` text (9.98:1; 1.96:1 if it took white), the phone bar's Search a sage-to-green gradient, and the header Book Now a cream outline | `app/globals.css:238`; `components/HeroSearch.tsx:259-266`; `components/MobileStickySearch.tsx:99-107`; `components/SiteNav.tsx:75` |
| `--font-display` | Baskervville 400, roman and italic, digits in DM Sans (confirmed) | `app/layout.tsx:13-19`; `app/globals.css:90` |
| `--font-body` | DM Sans 400 to 700 (confirmed) | `app/layout.tsx:21-26`; `app/globals.css:91` |
| `--font-accent` (extra) | Lora 500 italic accents (confirmed): listing subheads, benefit titles | `app/layout.tsx:28-34`; `app/page.tsx:743` |
| `--radius-button` | `full` everywhere except the phone hero stack (14px fields and Search) | `app/globals.css:229`; `components/HeroSearch.tsx:338-341` |
| `--radius-card` | `2xl` (16px) on the stay card and mega menu cards | `components/StayCard.tsx:34`; `components/StaysMegaMenu.tsx:173` |
| `--button-case`, `--button-tracking` | mixed: sentence case on `.btn-primary`, Book Now and `/listings` Search; uppercase at 0.04em (hero Search), 0.1em (phone bar Search), 0.06em (Plan your stay, Local Favorites "Learn More") | `components/HeroSearch.tsx:262-263`; `components/MobileStickySearch.tsx:104`; `app/page.tsx:316`, `:427-430` |

## Token drift from tokens.css

Every `:root` token, the phone overrides, `.btn`, `.section`, `.display`, `.eyebrow`, radius, shadows
and `overflow-x: clip` are the template's (`app/globals.css:21-273` match it but for comments): see
[template-guesty.md](template-guesty.md), Token drift. Only what Saluda adds is below.

| Area | tokens.css | This site | Source |
| --- | --- | --- | --- |
| Headings by `vw` clamp | pairs stepping at breakpoints | every homepage H2 `clamp(var(--display-md), 4vw, var(--display-lg))` at line height 1.2 or 1.25 and -1px; group titles `clamp(var(--display-xs), 2.6vw, var(--display-md))`; `/listings` H1 `clamp(2.1rem, 3.6vw, 3rem)` at 1.342 | `app/page.tsx:143`, `:205`, `:225`, `:264`, `:285`, `:358`, `:414`, `:539`, `:668`; `app/listings/page.tsx:127` |
| Hard-coded sizes | scale tokens | stay card name `1.4rem` (22.4px) at 1.2, price 16px; hero lead 16px on 30px; benefit titles 30px on 38px (UUI values written as px, so they skip the +1px tokens); `/listings` `0.8rem`, `0.92rem`, `0.95rem` (16px on phones) | `components/StayCard.tsx:102`, `:115-125`; `app/page.tsx:103`, `:743`; `app/listings/page.tsx:137`, `:183-185`, `:212-215` |
| Below 12px | 12px floor | calendar weekdays `0.7rem` (11.2px) and hint `0.78rem` (12.5px), not lifted on phones; legal modal 11px; legal page `0.7rem` to `0.78rem`; `.bk-day-price` 11px (template) | `components/RangeCalendar.tsx:182`, `:192`; `components/LegalModal.tsx:138`, `:158`; `components/LegalDoc.tsx:109-128`; `app/globals.css:394` |
| Section padding | 64px, 96px from 1024px | homepage sections set their own: About 80/56, Featured 68/110, Offers 81/132, Local favorites 96, Benefits 80, Plan 88/84, Sign up 70/91. Only Featured and Offers drop to 64 on phones | `app/page.tsx:117`, `:185`, `:218`, `:278`, `:352`, `:400`, `:413`, `:613-614`; `components/SignupBand.tsx:16` |
| Off-grid sizes | 4px steps | header 66px; hero 855px tall; Offers 81px and 110px; About CTA `9px 41px`; card body `18px 20px 20px` | `components/SiteNav.tsx:102`; `app/page.tsx:58`, `:162`, `:185`, `:218`; `components/StayCard.tsx:97` |
| Containers | 1280px | 1184px (template), Offers 1336px, `/listings` 1120px and 1000px | `app/page.tsx:236`; `app/listings/page.tsx:125`, `:134` |
| Shadows | UUI scale | card `0 14px 36px` black 22%, pill bar `0 10px 28px` plus `0 1px 4px`, popovers `0 20px 48px` black 50%, all inline | `components/StayCard.tsx:39`; `app/listings/page.tsx:135`; `components/SiteNav.tsx:121` |
| Breakpoints | 768, 1024 | 380, 560, 639/640, 720, 767/768, 899, 919, 959/960, 1023/1024. The header, menu sheet and phone bar switch at 960 | `components/SiteNav.tsx:145`; `components/MobileMenu.tsx:70`; `components/MobileStickySearch.tsx:110` |
| 16px inputs below 1024px | yes | the site's own fields are 16 or 17px (promo, checkout); lead forms are GoHighLevel iframes, not checked | `app/globals.css:496`; `components/GhlForm.tsx` |

## Header

### Desktop
`components/SiteNav.tsx:31-143`. Fixed, 66px, always dark glass (`rgba(15,15,16,0.82)`, 12px blur, a
1px white 8% rule): it never goes transparent over the hero and does not hide on scroll (`:94-103`).
Logo 137 by 40px left (`:34`); nav centred, 30px apart: Home, Stays, Things to Do, About Us at
`text-md` (17px) weight 400, 6px 2px padding, the current page underlined (`:106-114`). Right: a 40px
round call button and Book Now as `.btn-pill`, a cream outline at 55% in sentence case, weight 500,
`10px 26px` at 17px, so 45px tall (`:69-76`, `:128-135`; `app/globals.css:255-262`). Stays is a link
to `/stays` that opens a mega menu on hover or ArrowDown, closes 120ms after the pointer leaves or on
Esc (`components/StaysMegaMenu.tsx:33-75`): full width under the header, black 97%, "Featured Stays",
three tiles (the first stay of each collection, 4:3 at `2xl`, and a "10% Off" offer tile that opens
the lead popup), then the collections with counts and View All Listings (`:49`, `:78-144`, `:150-218`).
Things to Do is a dropdown (Local Favorites, Guidebook) on hover, focus or click (`SiteNav.tsx:43-63`).

### Phone
Below 960px (`components/SiteNav.tsx:145-154`): menu button left (44px, `components/MobileMenu.tsx:180`),
logo 36px (32px below 380px), and a 38px call button right (`SiteNav.tsx:138`). No Book Now and no
search button. The menu is a full-screen dark sheet (`components/MobileMenu.tsx:111-170`, `:186-271`):
44px close, logo, "Book Your Stays" with four stays as rows (104 by 72px photo, name, guests and beds),
View All Listings (outline, about 43px), "Quick Menu" as boxed 55px rows, Book Now (primary, 46px) and
"Claim 10% Off" (amber outline), then the phone number. It locks scroll, keeps Tab inside, closes on
Esc and returns focus to the menu button (`:41-60`, `:77-85`).

## Homepage order

1. Hero: video over a 2 x 28% black scrim, the wordmark image as the H1 (text hidden), a rule, a 16px
   lead and `HeroSearch` (`app/page.tsx:57-110`). No Featured In row.
2. About: "Nestled in the heart of Saluda, North Carolina", Learn more, photo collage (`:112-179`).
3. Featured listings: a sticky left title and two groups of four `StayCard`s, two across, each with
   "View All Cabins" (`:181-215`, `:653-682`).
4. What We Offer: a 4 x 2 checkerboard of text tiles and videos (`:217-249`).
5. Where Are We Located: `LocationCarousel` with a Google map and `MapPopup` (`:251-275`).
6. Local Favorites: three cards, Map View, Learn More (`:277-321`).
7. Testimonials: Elfsight reviews, loaded near the viewport (`:323-349`; `components/Testimonials.tsx`).
8. Benefits of Booking With Us: three cards over a video (`:351-368`).
9. Instagram: Elfsight feed (`:370-396`).
10. Plan Your Stay: title, an uppercase ghost CTA, a photo marquee (`:398-503`).
11. Sign Up & Get 10% Off: `SignupBand` with the GoHighLevel form (`:506`).
12. Thank You: the founder's letter, signature, View All Listings (`:508-561`).
13. `MobileStickySearch` (`:565`), then the footer from `components/SiteChrome.tsx:73`.

Live (https://staysaluda.com, read 23:14): matches, the same 13 headings in this order.

Which branch is live: the About H2 is in `guesty-migration` `app/page.tsx:145` and not in `main`'s
`app/page.tsx`; the live `/listings` H1 "Cabins & Mountain Retreats" is `guesty-migration`
`app/listings/page.tsx:102`, where `main` has "All Listings" (`main:app/listings/page.tsx:78`); the live
page carries `ss-msticky` (`components/MobileStickySearch.tsx:41`, a file `main` lacks), `ss-hero`, the
"Avg." price label and the hidden "about Stay Saluda", none of which `main` or `initial-import` has.
Script chunk names (`app/layout`, `app/error`, `app/page`, `app/listings/page`,
`app/property/[slug]/page`) exist on every branch, so they do not tell them apart.

Against the 13-step skeleton: the order is the README's, step for step. Missing: the Featured In row
in the hero. Different: eight stays in two groups and no single "View all stays" after six; the hero
title is an image, not text at `--display-xl`.

## Results page

`/listings`, `app/listings/page.tsx:96-110` with `components/ListingsBrowser.tsx:270-380`, cards
`StayCard`. On a dimmed photo: eyebrow "Find Your Stay" and the H1, centred; a bar of separate 56px
cream pills (Dates, Guests with adults, children and pets) and a 56px `#4D7040` Search
(`app/listings/page.tsx:134-168`); Start Over (once searching) and "N Properties" (`ListingsBrowser.tsx:327-346`);
a grid three across, two at 1024px and below, one at 720px and below (`app/listings/page.tsx:195-202`).
Filtering is in the browser from availability embedded at render, and the address follows with
`history.replaceState` (`ListingsBrowser.tsx:203`). No map, sort, filters or place chips. States:
loading (`app/listings/loading.tsx`, six shimmer cards), empty ("No cabins match your search." and
Start Over, `:348-357`), error (`app/error.tsx`). Phone: the bar stacks at 720px, pickers open as
bottom sheets at 640px (`:106`, `:386-434`). `/stays` is the indexed hub: a 300px left rail and the
cards grouped by collection (`app/stays/page.tsx:164`, `:337-360`); live not fetched.

## Listing page

`/property/[slug]`, `app/property/[slug]/page.tsx:152-329`. The template's order and booking surfaces
(see [template-guesty.md](template-guesty.md), Listing page) with three differences. Gallery: `2fr 1fr 1fr`
over two rows, 6px gaps, `clamp(280px, 45vw, 480px)` tall at `xl`, "Show all photos", and a sliding
full-screen viewer with 48px arrows, a 44px close and "3 / 12" (`components/PhotoGallery.tsx:155-226`,
`:244-247`); at 720px and below a full-bleed 1:1 swipe carousel with a "1 / N" pill (`:254-263`). No
tour grid. Where you'll be: a live 360px Google embed, not click-to-activate (`:256-271`). Booking card
(describe only): the template's, plus "Avg. $X / night" and a folded "Price details"
(`components/BookingWidget.tsx:228`, `:489-493`; `app/globals.css:742-767`), and 29px day buttons on
desktop (`:706`). Reviews: none on the page; `components/PropertyReviews.tsx` is built and imported
nowhere. Live (the High Top page): the same blocks, no reviews.

## Checkout page

Reference only (booking and money flow). `/checkout`, `app/checkout/page.tsx:60-91` and
`components/CheckoutFlow.tsx:403-520`. The whole page turns light (`.checkout-light`,
`app/globals.css:640-663`) and the site header and footer are removed (`components/ChromeVisibility.tsx`).
Its own 64px sticky bar: Back (keeps the dates), the dark logo centred, a lock and "Secure". A hidden
H1. Two columns `minmax(0, 1fr) 380px`, gap 40: the form (Your details, Trip details as bordered
rows, Payment, a survey question) and a summary sticky at 80px (an 80px photo with "Cabin in <city>,
NC" and the name, a Check-in / Check-out / Guests strip, a folded "Price details", total, payment
schedule). Loading skeleton (`app/globals.css:600-612`), whole-panel errors, and below 1024px one
column with the summary first (`:360-363`).

## Against stays.md

| Component | Match / Partly / Miss / n/a | What differs |
| --- | --- | --- |
| Search pill | Partly | frosted ring and white row, 54px; Dates and Guests, no Where; Search sage uppercase; phones stack three 52px rows instead of one "Start your search" |
| Range calendar | Partly | two 252px months, 34px days, 30px arrows, 11.2px weekdays, no today mark; one month on phones |
| Guest picker | Partly | adults, children, pets (yes/no); 40px steppers on phones too; bottom sheet on phones |
| Phone sticky search | Partly | shows past the hero, hides at the footer, `inert`; a compact pill, not one button; switches at 960px |
| Desktop header and mega menu | Partly | always dark, 66px, no hide on scroll; Book Now an outline; menu has two stays and the offer, places only as foot links |
| Phone header and menu sheet | Partly | no search button; stays as a list of four; Book Now in the flow, not a sticky bottom |
| Listing card | Partly | 5:4 photo, 30px arrows (48 on phones), name 22.4px weight 400, own shadow |
| Search results page | Partly | count and Start Over; grid, no map, sort or filters |
| Listing page | Partly | the order, without reviews; map not click-to-activate |
| Booking card | Partly | the parts and banners; 26px padding, `3xl`, 29px days |
| Book bar | Partly | price and action with safe area; does not slide away at the footer |
| Photo tour | Partly | the viewer, but no two-column tour |
| Checkout | Match | own bar, light page, two columns, summary first on phones; gap 40 not 72, photo 80 not 64 |
| Confirmation | Partly | site header kept; eyebrow and title centred; no details table on `--bg-deep` |

## Phone differences

- Below 1024px: listing and checkout columns stack and the book bar shows (template); `/listings` goes
  two across; About stacks; Featured loses its sticky rail (`app/page.tsx:597-608`).
- Below 960px: phone header, menu sheet and the sticky search bar take over (see Header).
- Below 768px: the template's type shrink and 16px lift; Featured and Offers 64px; the About photo
  swaps for line art (`app/page.tsx:609-624`).
- Below 720px and 640px: `/listings` one column; gallery becomes the carousel; hero search stacks;
  pickers become bottom sheets; Featured cards and Offers one column (`:625-644`).
- README phone rules: meets 3 (fields 16 to 17px) and 9 (`overflow-x: clip`). Partly 1 (16px sides,
  but About, Local favorites, Benefits, Plan and Sign up keep 80 to 96px), 2 (tokens lift; calendar
  weekdays stay 11.2px) and 5 (a sticky bar with `env(safe-area-inset-bottom)`, but no
  `viewportFit: "cover"`, `app/layout.tsx:38-42`, and no `scroll-padding-bottom`). Breaks 4 (titles
  are `vw` clamps at 27px with fixed line heights), 6 (call button 38px, guest steppers 40px,
  "View All Cabins" 41px), 7 (cards stack in one column, no rail) and 8 (the hero fades up on phones,
  `app/page.tsx:97-106`; reduced motion is honoured).

## What to fix

### Front end (a fix card on this site)
The type scale, brand-slot names, `.btn` heights, `.section`, shadows and `viewportFit` are the
template's rows 1, 2, 6, 7, 8 and 9 in [template-guesty.md](template-guesty.md); make them here in the
same card. Saluda's own:
1. One primary button: hero Search (`components/HeroSearch.tsx:259-266`), phone bar Search
   (`components/MobileStickySearch.tsx:99-107`), header Book Now (`components/SiteNav.tsx:75`, `:135`)
   and Plan your stay (`app/page.tsx:417-430`) to `.btn-primary` on `--accent` (`#4D7040`, 5.66:1),
   one case, `--button-h-md` in the header and `--button-h-lg` in sections.
2. Headings on pairs: the `vw` clamps at `app/page.tsx:143`, `:205`, `:225`, `:264`, `:285`, `:358`,
   `:414`, `:539`, `:668`, `app/listings/page.tsx:127`, `components/SignupBand.tsx:50` to
   `--display-md`, `--display-sm` on phones.
3. Sizes onto the scale: card name `1.4rem` to `--text-lg` 600 (`components/StayCard.tsx:102`);
   calendar weekdays and hint to `--text-xs` (`components/RangeCalendar.tsx:182`, `:192`); legal
   eyebrows and numbers to `--text-xs` (`components/LegalModal.tsx:138`, `:158`;
   `components/LegalDoc.tsx:109-128`); hero lead to `--text-xl` (`app/page.tsx:103`).
4. Section rhythm: the inline paddings at `app/page.tsx:117`, `:185`, `:218`, `:278`, `:352`, `:400`
   and `components/SignupBand.tsx:16` to `--section-y` (64, 96 from 1024px).
5. Header: 66px to `--header-h` (`components/SiteNav.tsx:102`), transparent over the hero and solid
   once scrolled; nav to `--text-sm` 500 (`:109`); one breakpoint at 1024px instead of 960
   (`:145`, `components/MobileMenu.tsx:70`, `components/MobileStickySearch.tsx:110`).
6. Phone tap targets: call button 38px to 44px (`components/SiteNav.tsx:138`), guest steppers 40px to
   44px on phones (`components/GuestsPanel.tsx:39`), "View All Cabins" to the 48px button
   (`app/page.tsx:671`).
7. Phone layout: featured cards as a scroll-snap rail, not one column (`app/page.tsx:639`); no hero
   fade-up below 768px (`:97-106`); `scroll-padding-bottom` for the sticky bar.
8. Listing page: render `PropertyReviews` in its stays.md place, and make the map click-to-activate
   (`app/property/[slug]/page.tsx:256-271`).
9. Homepage stays: six cards, then one "View all stays", in place of two groups of four
   (`app/page.tsx:38-49`, `:211-212`). The groups were matched to the old site, so ask the client first.
10. Shadows and containers: inline card and popover shadows (`components/StayCard.tsx:39`,
    `components/SiteNav.tsx:121`) to the UUI scale; Offers 1336px (`app/page.tsx:236`) to the container.

Before any card: check which branch Netlify builds; the live site is `guesty-migration`, GitHub's
default is `initial-import`.

### Goes to AnhTuan and Leshan
- Booking card, availability calendar and book bar: the template's list (selected days in `--accent`,
  `--field-h`, `.bk-day-price` 11px at `app/globals.css:394`, 32px steppers at `:472`), plus Saluda's
  29px desktop days (`:706`).
- Checkout: the 11px "Check-in / Check-out / Guests" labels (`components/CheckoutFlow.tsx:1216`) and
  "Cabin in <city>, NC" hard-coded (`:487`).
- Adopting the stays.md search (a Where field, one "Start your search" button and sheet) and a results
  map, sort or filters: they feed availability, so the question comes first (stays.md, Booking and
  money flow).
