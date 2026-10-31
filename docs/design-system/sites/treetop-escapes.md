# Treetop Escapes

`hgmwebteam/treetop-escapes`, read only from `origin/main` at `fa611b6`
(2026-10-21). The local checkout sits at `7a84fc0` (2026-10-08) and is behind,
so no working-tree file was read. Live site https://staytreetopescapes.com read
2026-10-30 at 23:15 America/Toronto (homepage, `/listings`,
`/property/autumn-blaze`, saved under `.wt-design-study/treetop-escapes/`).
PMS Guesty since 2026-08-18 (was BoomNow), Stripe on the shared EUS account;
family 1, "Guesty + own Stripe", ported from Stay Saluda (`registry/ai-sites.md`).
A dark site. Not checked: computed styles in a browser, Testimonials,
InstagramFeed, LeadPopup, `/stays`, `app/error.tsx`, checkout inputs, "today".

## Brand slot

| Token | This site | Source |
| --- | --- | --- |
| `--brand` ramp | `--b1-*` green, `#FAFBF8` (25), `#658E54` (500), `#4D7040` (600), `#090D08` (975); 13 steps plus `--b1-800-80`. The site's own `--brand` is sage `#9BBA9E`, off the ramp | `app/globals.css:27-30`, `:64` |
| `--secondary` ramp | `--s1-*` warm tan `#FDFBF6` to `#1F0F09`; a third ramp `--s2-*` slate `#F8FAFC` to `#101419` | `app/globals.css:33-42` |
| `--accent` | Built as `--brand-solid` `#4F7A56` (off the ramp) with a `#FCF8F0` label: 4.66:1; under white 4.94:1; hero Search label `#F2F7F2` 4.56:1. Passes by a thin margin. The ramp step that clears 4.5:1 is `--b1-600` `#4D7040` (5.66:1; 500 is 3.78:1). The site's own `--accent` is gold `#DFCCA9`, 1.57:1 under white, used for titles and links on dark | `app/globals.css:66-67`, `:250` |
| `--font-display` | DM Serif Display 400, normal and italic, behind a digits-only "DM Sans Numerals" face so numbers render in DM Sans | `app/globals.css:16-23`, `:105`; `app/layout.tsx:13-19` |
| `--font-body` | DM Sans 400, 500, 600, 700 | `app/globals.css:106`; `app/layout.tsx:21-26` |
| `--radius-button` | `full` on `.btn` and the hero pill; the phone hero Search is 8px | `app/globals.css:241`; `components/HeroSearch.tsx:345` |
| `--radius-card` | 12px set inline, not a token (the scale's `xl`) | `components/StayCard.tsx:55` |
| `--button-case`, `--button-tracking` | Mixed: `.btn` and header Book Now none; hero SEARCH uppercase at 0; phone sticky SEARCH uppercase at 0.16em; `.btn-outline` and Local Favorites outline uppercase | `app/globals.css:235-263`; `components/HeroSearch.tsx:260-261`; `components/MobileStickySearch.tsx:108`; `app/page.tsx:683` |

## Token drift from tokens.css

| Area | tokens.css | This site | Source |
| --- | --- | --- | --- |
| Neutrals | `--n-0` to `--n-975` | Same 13 hexes as `--nn-*` (no `--nn-0`) | `app/globals.css:45-48` |
| Pair names | `--text-xs--lh` | `--lh-xs`, `--lh-display-xs` | `app/globals.css:85-95` |
| xs / sm / md | 12/18, 14/20, 16/24 | 15/21, 17/23, 17/26 | `app/globals.css:85-87` |
| lg / xl | 18/28, 20/30 | 21/31, 23/33 | `app/globals.css:88-89` |
| Display xs to 2xl | 24/32 to 72/90 | +3px: 27/35, 33/41, 39/47, 51/63, 63/75, 75/93. The comment says "+1px per request"; only md is +1 | `app/globals.css:84`, `:90-95` |
| Display on phones | pairs kept | xs to lg shrink to 24/30, 27/34, 29/36, 34/42 | `app/globals.css:135-142` |
| Homepage h2 | step by breakpoint | inline `clamp(1.875rem, 2.5vw, 2.25rem)` on line height `clamp(33px, 3.06vw, 44px)`; 48px at 1.1 from 768 to 1024 | `app/page.tsx:278-288`, `:1041-1054` |
| Other vw headings | none | property h1 `clamp(var(--display-sm), 4vw, var(--display-lg))`; `/listings` h1 `clamp(2.1rem, 3.6vw, 3rem)` at 1.342; Benefits h2 `min(1.75rem, 7vw)` on phones | `app/property/[slug]/page.tsx:182`; `app/listings/page.tsx:170`; `app/page.tsx:1004` |
| Hard-coded sizes | tokens only | 14, 15, 16, 18, 20, 21, 24px inline on the homepage, header, card and footer | `app/page.tsx:109`, `:584`; `components/SiteNav.tsx:178`; `components/StayCard.tsx:129`, `:149` |
| Small text on phones | floor 16 | sticky search fields 14px, its SEARCH 12px | `components/MobileStickySearch.tsx:86`, `:108` |
| Tracking | display -2%, one eyebrow value | `.display` -0.01em; h2 -0.02em; `.eyebrow` 5.28px; `/listings` eyebrow 0.3em; menu titles 0.15em | `app/globals.css:219`, `:231`; `app/listings/page.tsx:169`; `components/MobileMenu.tsx:217` |
| Off-grid spacing | 4px steps | `.btn` 14px 28px; header Book Now 9px 41px; header 66px tall; nav gap 30; phone circle 46px; widget padding 26; card body 16px 17px 20px; hero row 54px | `app/globals.css:240`, `:594`; `components/SiteNav.tsx:171-204`; `components/StayCard.tsx:124`; `components/HeroSearch.tsx:240` |
| Section padding | 64 / 96 | `.section` 96 / 64 matches, but homepage bands are inline 80px (64 to 96 elsewhere) and 48px on phones | `app/globals.css:284-285`; `app/page.tsx:408`, `:547`, `:712`, `:987-1021` |
| Container | 1280, pad 16 / 32 | 1184, pad 16 / 32; homepage bands cap at 1120 and 1168; footer 1322 | `app/globals.css:98-117`; `app/page.tsx:425`, `:477`; `components/SiteChrome.tsx:142` |
| Radius scale | UUI | identical values | `app/globals.css:80-82` |
| Shadows | xs to 3xl | only `--shadow-card` and `--shadow-float` (dark), plus many inline `box-shadow`s | `app/globals.css:111-112` |
| Breakpoints | 768, 1024 | 380, 560, 640, 720, 767/768, 900, 959, 1023/1024, 1025, 1250 | `components/SiteNav.tsx:225`; `app/page.tsx:955`, `:1027`; `components/MobileStickySearch.tsx:114`; `app/globals.css:801` |
| Phone lift | xs, sm to 16 | xs, sm to 17/23 and 17/25 | `app/globals.css:148-153` |
| 16px inputs | below 1024 | results pills and promo field 16px; checkout not checked | `app/listings/page.tsx:180`; `app/globals.css:658` |
| Overflow | `clip` on html and body | `clip` on both | `app/globals.css:166`, `:175` |

## Header

### Desktop

Fixed, 66px, a dark glass band `rgba(19,20,19,0.85)` with a 12px blur on every
page, never transparent over the hero (`components/SiteNav.tsx:158-171`).
Logo 34px tall left (`:111`); nav centred: Home, Stays, Things to Do, About Us
(`:116-122`) at 16/24 weight 400 in ivory, active in sage (`:176-182`). Right:
a 46px phone circle and Book Now as a sage outline pill (`#C3D7C4` on the band,
12.27:1), sentence case, weight 500, 9px 41px padding, 46px tall (`:197-204`;
`app/globals.css:267-273`). Hides on scroll down past 88px, back on scroll up,
over 0.35s (`components/SiteNav.tsx:74-91`, `:163-167`). Stays is a link to
`/stays` that opens the mega menu on hover or focus with a 120ms close delay
and Esc (`components/StaysMegaMenu.tsx:41-62`): four stays at 4:3, radius 10,
name 18px, then "View all listings" and "Get $100 OFF" (`:70-103`, `:123-138`).
No places column. Things to Do and About Us open on hover, focus and click
(`components/SiteNav.tsx:43-51`). From 768 to 1024 the full nav stays with
tighter gaps (`:211-214`).

### Phone

Below 768px: burger 44px left, logo 22px, then a 40px phone circle and a Book
Now pill 42px tall at 15px (`components/SiteNav.tsx:215-224`;
`components/MobileMenu.tsx:183-188`). Book Now is hidden on `/`, `/listings` and
`/property` (`components/SiteNav.tsx:101-105`). No search button. The menu is a
full-screen forest sheet `#1E2F22` (`components/MobileMenu.tsx:192-198`): 44px
close, logo, "Book Your Stays" with four stay rows (two per collection), View
All Listings, "Quick Menu" with nine links as cards, Book Now (primary, 46px)
and Claim $100 Off, the phone number (`:97-171`, `:246-266`). Esc, focus trap,
scroll lock, focus returns to the burger (`:42-93`).

## Homepage order

1. Hero: video, the emblem logo, h1 "Escape the Ordinary" as a 20px body-face
   tagline, `HeroSearch` (`app/page.tsx:314-395`); `MobileStickySearch` (`:396`)
2. About Treetop Escapes, copy beside a video collage (`:399-471`)
3. Our Listings: every stay (13 live) in a 3-up snap rail, no View all (`:474-544`, `:515`)
4. Where Are We Located?: Georgia map image, distances, live Google Maps iframe (`:547-637`)
5. Local Favorites: video beside copy and an outline button (`:640-700`)
6. Testimonials, Elfsight (`:703-709`)
7. Benefits of Booking With Us, three cards (`:712-734`)
8. Follow Us On Instagram (`:738-744`)
9. Plan Your Stay With Us Today!, View All Listings and a photo marquee (`:747-762`)
10. Sign Up & Get $100 OFF, GHL form (`:765-805`)
11. Thank You!, the founder's note (`:807-835`)
12. Footer: logo, Quick Menu, all 13 stays (`components/SiteChrome.tsx:98-323`)

Live (https://staytreetopescapes.com, read 23:15): matches, same h1 and 11 h2s
in this order, 13 stay cards.

Against the README's 13 steps the order holds: Hero, Story, Stays, Location,
Local favorites, Reviews, Benefits, Instagram, Plan, Newsletter, Thank-you,
Footer. Missing: the Featured In row in the hero and step 4, Offers. Off the
rules: 13 stays instead of six and no "View all stays" under them, and Local
favorites is a promo band, not cards.

## Results page

`/listings`, `app/listings/page.tsx` with `components/ListingsBrowser.tsx`.
A video band behind eyebrow "Find Your Stay" and h1 "All Listings"
(`app/listings/page.tsx:130-137`). The bar: Dates and Guests as 56px ivory
pills and Search (primary, 56px) in a `5fr 5fr 2fr` grid (`:176-210`;
`components/ListingsBrowser.tsx:288-342`). Then Start Over and a count, "13
Properties" (`components/ListingsBrowser.tsx:347-361`). No map, no filters, no
place chips. Sort exists in state and code but no control renders
(`components/ListingsBrowser.tsx:90`, `:175-193`); its CSS is unused
(`app/listings/page.tsx:228-231`). Cards are `StayCard` as h2, three across, two
at 1024 and below, one at 720 and below (`app/listings/page.tsx:241-250`).
Filtering is instant in the browser from embedded availability (`:53-58`) and the
trip is mirrored to the address (`components/ListingsBrowser.tsx:210-221`).
States: loading skeleton of six 4:5 blocks (`app/listings/loading.tsx:5-48`);
empty, "No treehouses match your search." with Start Over
(`components/ListingsBrowser.tsx:363-372`); error not checked. Phones: the bar
stacks and Dates and Guests open a bottom sheet (`app/listings/page.tsx:251-254`;
`components/ListingsBrowser.tsx:381-399`).

## Listing page

`/property/[slug]`, `app/property/[slug]/page.tsx`. A 66px spacer, the booked
banner, then the gallery (`:153-165`): `2fr 1fr 1fr` over two rows, 6px gaps,
radius 12, `clamp(280px, 45vw, 480px)` tall, "Show all photos"
(`components/PhotoGallery.tsx:176`, `:226`); at 720 and below a full-bleed 1:1
swipe carousel with 48px glass arrows (`:254-261`). Two columns,
`minmax(0, 1fr) 380px`, 56 apart (`page.tsx:171-173`). Left: the title block
("Treehouse in Wildwood, GA", h1, guests, beds, baths) (`:178-192`), check-in
and check-out facts (`:195-201`), About this place with a modal (`:204-214`),
Quick Tour (`:218-223`), What this place offers (`:226-229`), Availability, a
light two-month calendar (`:232-240`), Where you'll be, an OpenStreetMap
iframe 360px tall, live, not click-to-activate (`:243-271`), Things To Know
accordion (`:274-281`). Section titles are 24px, not `--display-sm`
(`:65-71`). No reviews: `components/PropertyReviews.tsx` exists but the page
does not use it. Right: the booking card, sticky at 96px, radius 20, 26px
padding, own scroll when taller than the window (`app/globals.css:582-595`);
price line, two date buttons, an inline calendar, a 32px guest stepper,
banners, Reserve or Request to Book, the "Book direct & save" line, price lines
folded under "Price details", promo code (`components/BookingWidget.tsx:227-479`;
`app/globals.css:596-690`). Book bar below 1024px: fixed, dark, price or total
and nights on the left, Check Availability (jumps to `#availability`) or Reserve
(`app/globals.css:750-760`; `components/MobileBookingBar.tsx:56-86`); it never
hides; the body gets 84px bottom padding (`page.tsx:329-330`). Then You May Also
Like, `StayCard`s in an auto-fit grid (`:303-318`).

## Checkout page

Reference only. `/checkout`, `app/checkout/page.tsx` and
`components/CheckoutFlow.tsx`. A light island on the dark site
(`app/globals.css:432-487`). Its own sticky bar: Back, the dark logo, Secure
(`app/checkout/page.tsx:62-85`); a screen-reader h1 (`:90`). Two columns,
`minmax(0, 1fr) 380px`, 40 apart (`components/CheckoutFlow.tsx:407-408`), one
column below 1024 (`app/globals.css:376-379`); summary sticky at 80px
(`:479`). Form: Your details two up (`:1143-1147`), Special requests (`:1161`),
Trip details (`:416`), a survey question (`:1049`), Payment details with Stripe's
tabs (`:832-854`), the cancellation policy and its tick box (`:909`, `:944`), and
"Pay $X Deposit & Book" (`:964`). Summary: name, a three-cell glance strip,
Price details, Payment schedule (`:494-563`). States: skeleton (`:472`), "Those
dates just got away" and "Checkout hit a snag" (`:365`), a pay error (`:823`).
Confirmation: "Reservation confirmed" or "Payment received", "See you in the
treetops.", details, auto refresh while pending (`app/confirmation/page.tsx:172-255`).

## Against stays.md

| Component | Match / Partly / Miss / n/a | What differs |
| --- | --- | --- |
| Search pill | Partly | Frosted ring (8px, black 10%, 8px blur) round a grey `#DDDFE0` row: Dates, Guests, SEARCH; 54px, not `--field-h`; no Where; phones stack white fields, no "Start your search" sheet |
| Range calendar | Partly | Two 252px months, 34px days, 30px arrows; one month and 44px days on phones, in a bottom sheet, not full screen |
| Guest picker | Partly | Adults, Children steppers (40px) and a Pets yes/no; 340px popover; bottom sheet on phones; no Infants |
| Phone sticky search | Partly | Shows past the hero until the footer, `inert` when hidden; below 959px, not 1024; a pill of fields, not one button; 14px and 12px text; no `viewportFit` or `scroll-padding-bottom` |
| Desktop header and mega menu | Partly | Always dark glass, 66px, nav 16/400, outline Book Now; mega menu has four stays and the offer, no places |
| Phone header and menu sheet | Partly | Phone and Book Now on the right, no search; sheet puts stays before Quick Menu; no sticky Book now |
| Listing card | Partly | Photo 342:312 inset 8px; bare 34px chevrons; 7px dots; name in the body face 18/28 500; no badge or skeleton; radius 12 |
| Search results page | Partly | Bar, count, Start Over, empty and loading; no map, filters, chips or sort |
| Listing page | Partly | Order close; title block inside the left column; adds facts and Quick Tour; no reviews; live map |
| Booking card | Partly | Described above; stepper 32px; days 34px |
| Book bar | Partly | Right content and states; never hides; Check Availability scrolls instead of opening a sheet |
| Photo tour | Partly | A one-at-a-time lightbox (95% black, 1100px, 85vh, 48px arrows), no two-column tour |
| Checkout | Partly | Own bar, two columns, sticky 380px summary, sections as described; light theme |
| Confirmation | Partly | Eyebrow, title, line, details; the dark bar and details table not checked |

## Phone differences

- Below 768px: burger header, display steps shrink, small text to 17px, homepage
  bands to 48px top and bottom, About photos hidden (`app/globals.css:131-153`;
  `app/page.tsx:979-1025`).
- Below 900px the splits stack; below 640px the stay rail shows one card at
  `100vw - 30px`; below 959px the sticky search shows; below 1024px the book bar
  replaces the booking card (`app/page.tsx:955-977`, `:1027-1031`;
  `components/MobileStickySearch.tsx:114`; `app/globals.css:346-351`).
- Rules met: 3 (16px inputs, as far as checked), 7 (one column, the stay rail),
  8 (reveals only from 1025px, none under reduced motion,
  `app/globals.css:801-821`), 9 (`clip`).
- Partly: 2 (17px, not 16; the sticky bar's 14 and 12px break it), 4 (30px
  section titles but on a 33px line, not 38).
- Broken: 1 (48px sections), 5 (`env(safe-area-inset-bottom)` without
  `viewportFit: "cover"`, `app/layout.tsx:30-34`, so it reads 0; no
  `scroll-padding-bottom`), 6 (phone circle 40px, Book Now 42px, stay rail arrows
  32px, `app/page.tsx:521`, `:531`).

## What to fix

### Front end (a fix card on this site)

1. One primary style: header Book Now (outline) and hero and sticky SEARCH
   (uppercase) become the same filled, sentence-case button
   (`components/SiteNav.tsx:132`, `:204`; `components/HeroSearch.tsx:256-261`;
   `components/MobileStickySearch.tsx:103-108`). Rule: one primary; `--accent`
   `--b1-600` with a white label (5.66:1).
2. Add `viewportFit: "cover"` and `html { scroll-padding-bottom }` so the sticky
   search and book bar clear the home indicator (`app/layout.tsx:30-34`;
   `app/globals.css:166`). Phone rule 5.
3. Tap targets to 44px: phone circle, Book Now pill, stay rail arrows
   (`components/SiteNav.tsx:207`, `:223`; `app/page.tsx:521`, `:531`). Rule 6.
4. Sticky search text to `--text-sm` (16 on phones) at tracking 0, and show it
   below 1024px (`components/MobileStickySearch.tsx:86`, `:108`, `:114`). Rule 2.
5. Type scale to the UUI pairs and the 16px phone lift
   (`app/globals.css:84-95`, `:148-153`). Ask AnhTuan first: the comment says the
   bigger type was requested.
6. Homepage h2 from the inline clamp and the 48px tablet override to
   `--display-md`, `--display-sm` on phones (`app/page.tsx:278-288`, `:1041-1054`).
7. Section padding to `--section-y`: inline 80px bands and 48px on phones
   (`app/page.tsx:408`, `:547`, `:712`, `:738`, `:765`, `:807`, `:987-1021`).
8. Six stays, then "View all stays" (`app/page.tsx:485-488`, `:515`).
9. Make both maps click-to-interact so they never trap scrolling
   (`app/page.tsx:627-633`; `app/property/[slug]/page.tsx:263-268`). README,
   Location map.
10. Render a labelled sort on `/listings` from the existing state
    (`components/ListingsBrowser.tsx:90`, `:175-193`; CSS at
    `app/listings/page.tsx:228-231`). stays.md, results page.

### Goes to AnhTuan and Leshan

- `.btn-primary` (`app/globals.css:250-252`) also fills Reserve, Request to Book,
  the book bar's Reserve and the checkout: any change to its fill or label
  restyles the booking card and checkout (`components/BookingWidget.tsx:457-476`;
  `components/MobileBookingBar.tsx:66`).
- Booking card targets: guest stepper 32px and inline calendar days 34px on
  desktop (`app/globals.css:611-627`).
- Book bar: Check Availability scrolls to the calendar instead of opening it, and
  the bar never hides near the footer (`components/MobileBookingBar.tsx:85`).
- "Book direct & save 10–15% vs. Airbnb/VRBO", a pricing claim in the booking
  card, to check with the client (`components/BookingWidget.tsx:479`).
