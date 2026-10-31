# Stay on 30a

`hgmwebteam/stay-on-30a`, read only from `origin/main` at `fbbb541` (2026-10-30). The local checkout sits at
`70e300d` (2026-10-08) and is behind, so no working-tree file was read. Paths below are repo-relative and under
`src/` unless they start with another folder. Live site https://stayon30a.com read 2026-10-30 from 23:13 to 23:17
America/Toronto (homepage, `/stays`, `/search-results/`, `/property/walton-rose`, saved under
`.wt-design-study/stay-on-30a/`). PMS Guesty (Open API for listings, Booking Engine API for quotes and the charge),
Guesty Pay, Sanity CMS; it stands alone, no template family (`registry/ai-sites.md:95`, `:524-537`; the registry
read main at `542d6b7`). Next 16, React 19, Tailwind 4 with an `@theme` block (`package.json:59`, `:61`, `:80`).
The site was rebuilt as a pixel copy of the old Elementor site, so many values are "measured off live" and owner
and client overrides are recorded in comments. Not checked: computed styles in a browser, the footer, contact and
newsletter forms, the lead popup's timing, `home/MobileSearchSheet.tsx` internals, the photo tour's grid, the phone
rail card width, and the `/holiday-homes`, `/the-grove` and `/your-30a-match` grids beyond their card calls.

## Brand slot

| Token | This site | Source |
| --- | --- | --- |
| `--brand` ramp | `b1` teal, 13 steps plus a half-step: `#FBFCF8` (25), `#3C9084` (500), `#327C72` (550, added for contrast), `#2E736A` (600), `#21403D` (900), `#060F0E` (975) | `app/globals.css:44-67` |
| `--secondary` ramp | `s1` sand `#FCFAF8` (25), `#AF7743` (500), `#0E0706` (975); a third ramp `s2` blush `#FCF8F8` to `#150A0A` | `app/globals.css:70-97` |
| `--accent` | Built as `b1-550` `#327C72` with a `b1-25` label: 4.78:1; under white 4.93:1. Passes. 550 is off the shared step names; the lightest full step that clears 4.5:1 is `b1-600` `#2E736A` (5.56:1); `b1-500` is 3.81:1 | `components/ui/Button.tsx:72-82`; `app/globals.css:51-61` |
| `--font-display` | Canela 400 only, a 74-glyph trial subset, falling back to sans-serif for `& : ( ) / + $`. Blooming Heart script for the hero title and eyebrows (`--font-script`) | `app/fonts.ts:14-47`, `:79-85`; `app/globals.css:208`, `:210` |
| `--font-body` | Proxima Nova 400, 500, 600. Checkout swaps to Montserrat, confirmation to Jost and Cormorant | `app/fonts.ts:49-60`; `app/globals.css:209`; `components/checkout/checkout-fonts.ts:11-31`; `app/confirmation/page.tsx:215` |
| `--radius-button` | `full` (`rounded-full`); a `--radius-pill` of 100px exists for other pills | `components/ui/Button.tsx:62`; `app/globals.css:241` |
| `--radius-card` | `2xl` (16px) on the card shell, 8px on the photo inside | `components/ui/Card.tsx:618`; `app/globals.css:243-244` |
| `--button-case`, `--button-tracking` | Mixed: `Button` none, 0; hero SEARCH uppercase at `tracking-widest` (0.1em); promo Apply uppercase 0.12em | `components/ui/Button.tsx:61-104`; `components/home/HeroSearch.tsx:373-377`; `components/property/BookingPanel.tsx:650` |

## Token drift from tokens.css

| Area | tokens.css | This site | Source |
| --- | --- | --- | --- |
| Neutrals | `--n-25` to `--n-975` | Same 13 hexes as `--color-nn-*`; body text is olive ink `#101708`, headings `b1-900` | `app/globals.css:100-112`, `:129`, `:192-193` |
| xs to xl | 12/18 to 20/30 | Same five pairs at desktop | `app/globals.css:213-217` |
| Display xs to xl | 24/32 to 60/72 | Same at desktop | `app/globals.css:218-222` |
| display-2xl | 72/90 | 72 at line height 1.05 (75.6px) | `app/globals.css:223-228` |
| Display by breakpoint | pairs kept | Every display step drops one pair at 1024 and again at 767: display-lg is 48/60, then 36/44, then 30/38; display-xs ends at 18/28; text-xl 18/28 from 1024 | `app/globals.css:315-346` |
| vw and one-off headings | step by breakpoint | Phone hero title `9.5vw` at `leading-snug` (37px on 1.375 at 390); phone section titles `1.625rem` (26/38); phone listing title 32/40; listing section titles 20/28 and 22/32 | `components/home/Hero.tsx:200`; `components/home/About.tsx:73`; `components/home/Collections.tsx:528`; `components/property/TitleBlock.tsx:68`; `components/property/ui.ts:47` |
| Script step | none | 36px on a 20px line, 5.4px tracking; phone sizes 22, 24, 36 | `app/globals.css:657-664`; `components/home/primitives.tsx:64-96` |
| Synthetic weights | real weights | Canela ships 400 but h3 asks 500 and h4 600; hero title asks 600 of a 400-only script; Benefits titles `font-[450]` | `app/globals.css:37-39`, `:462-473`; `components/home/Hero.tsx:82`; `components/home/Benefits.tsx:115` |
| Below 12px | `--text-xs` floor | 11px: results Filters button and Start Over, map card town; 10px map credit. Checkout and confirmation 11px are under the money list below | `components/listings/explorer.css:554`, `:910`; `components/listings/results-map.css:354`, `:477` |
| Off-scale sizes | tokens only | 13px sticky fields (unreachable), 15px combobox and map text, 17px book bar | `components/listings/explorer.css:451`, `:473`; `components/listings/results-map.css:106`, `:201`; `components/property/StickyBookingBar.tsx:261` |
| Tracking | -2% from display-md | px values: -2px (2xl), -1px (xl, lg, md), +0.5px on display-xs and text-xs, -0.5px on text-xl; Featured In eyebrow 0.18em, drawer headings 0.3em | `app/globals.css:306-311`; `components/home/Hero.tsx:63`; `components/shell/MobileMenu.tsx:85` |
| Off-grid spacing | 4px steps | Nav items 41px tall with 5px gaps; mega panel `pt-[17px]`, `-mt-[21px]`, `gap-[18px]`, `mt-[37px]`; button `py-2.5` (10px) and 5px icon gap; hero `mt-8.5` (34) and `pb-17.5` (70); Collections `mt-11.5` (46) and `mt-7.5` (30); `/search-results` gap 22.96px; book bar 15px sides | `components/shell/MegaMenu.tsx:103`, `:242-243`, `:298`; `components/ui/Button.tsx:102`, `:163`; `components/home/Hero.tsx:127`, `:132`; `components/home/Collections.tsx:537`, `:671`; `components/listings/explorer.css:106`; `components/property/StickyBookingBar.tsx:257` |
| Section padding | 64, 96 from 1024 | 64, 96 from 768, then per-section desktop values: 75, 93, 100, 103, 106, 124, 128, 142, 156, 172; `/stays` bottom 229.4px | `components/home/FinalCta.tsx:25`; `components/home/BeachTowns.tsx:93`; `components/home/Testimonials.tsx:62`; `components/home/ThankYou.tsx:36`; `components/home/Benefits.tsx:38`; `components/home/OurLocation.tsx:58`; `components/listings/explorer.css:112` |
| Container | 1280, pad 16 / 32 | 1120 (`--container-shell`); `shell` pads 16 / 32 from 768, but homepage `Container` pads 16 and 0 from 1025 | `app/globals.css:250`, `:507-516`; `components/home/primitives.tsx:50` |
| Radius | scale only | Same 2 to 24px scale, plus 100px pill, 5px and 7px widget radii, 28px top corners on the sticky search | `app/globals.css:238-247`; `components/home/StickySearchBar.tsx:185` |
| Shadows | UUI v8 in black, xs to 3xl | Five steps cast in ink `#090C08`: `02` (sm), `08` (md with 8px blur, -2px spread), `16` (lg, two layers), `xl` (two layers), `2xl` (one layer); no xs or 3xl. Ad hoc: hero capsule, sticky bar upward shadow, mega-menu inset | `app/globals.css:282-288`; `components/home/HeroSearch.tsx:328-329`; `components/home/StickySearchBar.tsx:195`; `components/shell/MegaMenu.tsx:110` |
| Breakpoints | 768, 1024 | 480, 768, 1025, 1200, 1440; media queries at 1024 and 767 | `app/globals.css:291-295`, `:315`, `:332` |
| Phone small-text lift | xs and sm at 16 below 768 | None: 12 and 14 stay | `app/globals.css:332-346` |
| 16px inputs below 1024 | yes | Met where checked: results inputs 16, hero fields `type-md`, checkout fields 16 | `components/listings/explorer.css:313-326`; `components/home/HeroSearch.tsx:357-360`; `components/checkout/ui.ts:185-192` |
| overflow-x | `clip` on `html`, `body` | Neither has it; sections clip locally; `.search-page` uses `overflow: hidden` | `app/globals.css:352-379`; `components/home/Collections.tsx:484`; `components/listings/explorer.css:81` |

## Header

### Desktop

From 1025px. Logo SVG 40px tall. Nav, centred: Stays, Things To Do, About, Holiday Collection, Blog
(`components/shell/nav-data.ts:133-172`), each a 41px pill at `type-md` (16/24, 400) in `b1-25`; an open item fills
`b1-550` with an inset shadow (`components/shell/MegaMenu.tsx:96-110`). Book Now: `Button` primary `xl`, `b1-550`,
16/24 at 500, sentence case, 44px tall, 40px sides (`components/shell/Header.tsx:548-551`;
`components/ui/Button.tsx:82`, `:102`); dropped on `/property/`, `/stays` and `/search-results` (`Header.tsx:164-186`).
The bar is always dark glass, `#161616` at 80% with a white 20% hairline, never transparent over the hero; it gains a
100px blur once scrolled (`Header.tsx:331`, `:362-363`). 72px at rest, 56px past 24px of scroll; it hides scrolling
down past 100px and returns scrolling up (`Header.tsx:99-118`, `:254-274`, `:388-390`). Stays opens a full-width
`s1-25` sheet: a 210px vertical tab rail of eight collections (40px pills) beside three stay cards and a link row;
no offer card (`MegaMenu.tsx:223-340`; `nav-data.ts:209-218`). The other items open a 240px link column at 24px
radius with `shadow-16` (`MegaMenu.tsx:401-438`). Menus open on hover and on click, close 160ms after the pointer
leaves, on scroll or resize, and on Esc with focus back to the trigger (`MegaMenu.tsx:475-514`, `:559-566`).

### Phone

Below 1025px: menu on the left (painted 36 by 37, 44px hit area), the logo 32px tall, search on the right opening
the same sheet as the hero's Start your search; no Book Now. The bar is 52px with a 100px blur (`Header.tsx:120-123`,
`:388`, `:394-519`). The menu is a left drawer, at most 395px wide on `b1-950` over black 70%, sliding in over
1000ms (`components/shell/MobileMenu.tsx:325-343`): a 48px close disc, the logo, Quick menu links in two columns of
52px rows, "BOOK YOUR STAYS" with the eight collections as folding rows (count, chevron, two rails of 160px square
photos), a View All Listings pill in `b1-600`, then socials and legal (`MobileMenu.tsx:191-300`, `:351-470`). No
sticky Book now along the bottom. Focus trap, Esc and focus return come from `ui/Modal` (`MobileMenu.tsx:33-37`).

## Homepage order

1. `HeroDesktop` and `HeroMobile`, plus `StickySearchBar` (`components/home/Hero.tsx`, `StickySearchBar.tsx`;
   `app/page.tsx:102-109`). The title "Effortless Coastal Stays" is an `h2` in the script face; the real `h1` is
   visually hidden (`app/page.tsx:100`). Featured In is one AirDNA lockup, 24px logo (`Hero.tsx:58-80`).
2. `About` (`app/page.tsx:110`)
3. `Collections`: a sticky tab row over a two-up, then three-up grid, 9 cards per batch with Show More; on phones nine
   tinted rails of up to 12 cards (`components/home/Collections.tsx:98`, `:382`, `:476-799`; `app/page.tsx:111`)
4. `OurLocation` (`app/page.tsx:112`)
5. `BeachTowns`, a rail of eleven towns (`app/page.tsx:113`; `components/home/home-data.ts`)
6. `LocalFavorites` (`app/page.tsx:114`)
7. `Testimonials`, Elfsight reviews (`app/page.tsx:115`; `components/home/Testimonials.tsx:126`)
8. `Benefits` (`app/page.tsx:116`)
9. `InstagramFeed`, Elfsight (`app/page.tsx:117`)
10. `FinalCta` (`app/page.tsx:118`)
11. `ThankYou` (`app/page.tsx:119`)
12. `Footer` from the layout (`app/layout.tsx:143`)

Live (https://stayon30a.com, read 23:13): matches, section by section, with the nine phone collection panels and 128
stay cards in the server HTML.

Against the 13-step skeleton: Offers (4) and Newsletter (11) are missing (the code notes the old email capture as
hidden, `app/page.tsx:33`); Beach towns is extra, between Location and Local favorites. The rest is in skeleton
order. Stays shows 9 per tab and 128 cards in all, not six and "View all stays". Both Elfsight widgets load after
the first interaction, not as they near the viewport (`components/ui/ElfsightPlatform.tsx:35-53`).

## Results page

No per-collection route: collections and towns are filters on `/stays` (`?tag=`, `?location[]=`;
`components/shell/MobileMenu.tsx:439-442`; `app/stays/page.tsx:43-50`). Results-like routes:

- **`/stays`** (`app/stays/page.tsx:97-130`), the main one: `Explorer` with the map
  (`components/listings/Explorer.tsx:60-253`). List on the left, map on the right at 45%, sticky, `100vh`
  (`components/listings/explorer.css:161-187`); the site's own tile map with price pins, clusters, a hover card and
  search as the map moves (`components/listings/ResultsMap.tsx:28-80`). The bar: Where (a property-name typeahead,
  not places), When, Guests, a round Filters button with an 11px uppercase label, Search (`ExplorerForm.tsx:190-300`).
  Twelve town pills, Start Over, then the count ("128 Properties") and nights (`Explorer.tsx:143-198`). Sort sits only
  inside the Filters dialog, with price range, categories and amenities (`ExplorerForm.tsx:341-563`). Grid: one
  column, two from 768 (`explorer.css:976-1017`), compact card (`PropertyGrid.tsx:188`, `:233`), all 128 cards at
  once, no paging (live). States: no loading state (rendered per request, `app/stays/page.tsx:70`); empty states for
  map, filters and a generic one, each with a way out, plus "availability service is briefly unreachable"
  (`PropertyGrid.tsx:135-185`). Phone: the map is hidden below 768 with no Map button; Filters and Search share one
  row (`explorer.css:197-207`, `:251-275`).
- **`/search-results/`** (`app/search-results/page.tsx:66-93`): the same `Explorer` without map and pills, an eyebrow
  "FIND YOUR STAYS" and `h1` "All Listings" at display-lg in `b1-600`, the full card, two columns.
- **Homepage Collections** (above), and curated grids on `/holiday-homes` (`app/holiday-homes/page.tsx:187-190`),
  `/the-grove` (`components/grove/PropertyRail.tsx:179`) and `/your-30a-match` (`app/your-30a-match/page.tsx:190`).

Card (`components/ui/Card.tsx`): white shell, 8px mat, 16px radius, `shadow-08` at rest, up 4px with `shadow-xl` on
hover (`:618-621`); photo 1:1 by client request (`:51-57`, `:464`), plain arrows always on; badge `type-sm`
(`:727-730`); title body face 18/28 at 500 (`:770-772`); "from $X / night", or with dates "$X total · N nights" over
"plus fees & taxes" (`:817-838`); a rule, "type in town" and specs at `type-sm` (`:856-866`). One link per card.

## Listing page

`/property/[slug]` (`app/property/[slug]/page.tsx:267-430`; live `/property/walton-rose` matches). `HeroMosaic` on
tablet and desktop: four columns, a lead tile and square thumbnails, 6px gaps, 12px radius, "Show all photos" bottom
right (`components/property/HeroMosaic.tsx:115-174`). `MobileGallery` on phones: a 1:1.1 swipe row with a "1 / N"
pill (`MobileGallery.tsx:98-107`, `:182`). Then content at 68% beside the booking rail at 30% (`page.tsx:321-325`;
`BookingPanel.tsx:755`): title (`h1` display-md in `b1-600`, 32/40 on phones; `TitleBlock.tsx:68`), About this
place, Quick Tour, What this place offers (one column, two from 1025, Show All Amenities; `FeaturedAmenities.tsx:32`,
`:111`), Availability (two months, a real picker shared with the rail; `page.tsx:300-320`, `:357`), Where you'll be
(static tiles with zoom, no pan, so it never traps scroll; `LocationMap.tsx:7-25`), Things To Know (folding
Cancellation, Pet policy, Safety; `ThingsToKnow.tsx:251-309`), Stay on 30a Reviews (distribution, Show all N
reviews; `Reviews.tsx:218-262`), then You May Also Like, two then three across (`RelatedListings.tsx:374`). Section
titles are the body face, 20/28 and 22/32 at 500 in `b1-800` (`components/property/ui.ts:34-47`). Booking card
(described only): sticky under the header, Reserve a 48px `b1-550` pill at 16/600, idle, picking, priced and
unavailable states (`BookingPanel.tsx:18-65`, `:670-695`). Book bar below 1025: fixed, white, 64px plus the safe
area, price or total on the left, Check availability or Reserve on the right; it retires once You May Also Like or
the footer shows (`StickyBookingBar.tsx:29-33`, `:80-101`, `:230-261`). No header CTA here (`Header.tsx:169`).

## Checkout page

Reference only. `/checkout` (`app/checkout/page.tsx`): six message states (missing, invalid, unavailable, after a
decline, error, not bookable online; `:238-300`) and the priced page. Priced: `.checkout-bare` hides the site header
and footer (`app/globals.css:585-590`; `page.tsx:218-228`); a `CheckoutHeader` bar with Back to the stay; `h1`
"Checkout" in Montserrat; the form and a 380px summary, 64px apart, summary first below 1024 (`page.tsx:321-322`).
Form: guest details, trip details, add-ons, a survey, payment (Guesty Pay iframe), terms
(`components/checkout/GuestDetailsForm.tsx:703`, `:773`, `:858`, `:872`, `:877`, `:892`). Summary: the stay, lines,
coupon, expected charges (`OrderSummary.tsx:152`, `:390`, `:400`). Type: 18/28 section titles, 11px uppercase micro
labels, 13px field labels (`components/checkout/ui.ts:106-111`, `:169`). Changes: see Goes to AnhTuan and Leshan.

## Against stays.md

| Component | Status | What differs |
| --- | --- | --- |
| Search pill | Partly | Frosted ring (black 10%, 8px blur, own shadow) round a cream 56px bar, 632px; Dates, Guests, Search; no Where; Search uppercase 14px. Phone Start your search opens a sheet, as specified, but in `b1-600` at 18px |
| Range calendar | Partly | Two months, 40px round prev and next, 16/600 month titles, full-date labels, Clear Dates (`SearchDialogs.tsx:166`, `:348`; `search-dialogs.css:267-292`, `:341-352`); weekdays 12px 600; selected colour and today mark not checked |
| Guest picker | Partly | Guests, Children and Pets (a yes or no radio), no Infants (`HeroSearch.tsx:56-69`) |
| Phone sticky search | Partly | Below 768 only (not 1024); hides at the footer, `inert`, 420ms; pads the safe area but `viewportFit` is unset and no `scroll-padding-bottom` (`StickySearchBar.tsx:170-205`; `app/layout.tsx:66-70`) |
| Desktop header and mega menu | Partly | Dark glass, never transparent; nav 16px 400; Book Now 44px; hide on scroll matches; collection tabs and cards, no offer card |
| Phone header and menu sheet | Partly | Menu, logo, search match; a 395px dark drawer, not full screen; 1000ms slide; no sticky Book now |
| Listing card | Partly | 1:1 photo, not 4:3; white mat; title body face 18/500; `shadow-08` rest, `shadow-xl` hover; arrows always on |
| Search results page | Partly | Split list and map, pins, clusters, town chips, count; sort hidden in Filters; no Map button on phones; no loading skeleton |
| Listing page | Partly | Quick Tour added; Things To Know above Reviews; body-face section titles; four-column mosaic, not `2fr 1fr 1fr` |
| Booking card | Partly | Sticky rail at 30% width, not 360px; Reserve and states present (describe only) |
| Book bar | Match | Fixed, below 1025, price left, action right, safe area, retires at the related band and footer; 17px price text |
| Photo tour | Partly | Viewer with "3 / 12", arrow keys, Esc closes one layer at a time (`PhotoLightbox.tsx:90-101`, `:234`); the tour grid not checked |
| Checkout | Partly | Own bar, Back, 380px summary, 64px gap, summary first; Montserrat; 11px labels |
| Confirmation | Partly | Hero, reservation overview, journey timeline, support, recommendations (`app/confirmation/page.tsx:224-236`); Jost and Cormorant; 11px eyebrows; the dark bar not checked |

## Phone differences

- Below 768: `HeroMobile` replaces `HeroDesktop` (`Hero.tsx:98`, `:156`); the pill becomes Start your search; the
  sticky search bar appears (`StickySearchBar.tsx:180`); display steps drop a second time (`app/globals.css:332-346`);
  Collections become nine rails with square photos (`Collections.tsx:58-130`, `:799`); `/stays` hides its map
  (`explorer.css:197-200`); results go to one column; `Button` sm sides drop to 12px with a 44px hit area
  (`Button.tsx:67-70`, `:99`).
- Below 1025 (not 1024): the phone header, no Book Now (`Header.tsx:388-519`); display steps drop once
  (`app/globals.css:315-330`); the booking rail gives way to the book bar (`BookingPanel.tsx:755`;
  `StickyBookingBar.tsx:230`); the homepage container gains 16px sides (`primitives.tsx:50`).
- Phone rules. Meets 3 (16px inputs, where checked). Partly 1 (16px sides; sections 64px on About and Collections,
  but Location `pt-8 pb-0`, Final CTA `pb-8`, Thank you `pb-50`), 5 (bar and safe-area padding, no `viewportFit`,
  no `scroll-padding-bottom`, phones only), 6 (44px hit areas on controls; section CTAs are `lg`, 40 to 42px;
  `FinalCta.tsx:94-97`, `About.tsx:104-107`) and 7 (rails and one-column results; rail card width not measured).
  Breaks 2 (no small-text lift), 4 (hero `9.5vw`, section titles 26px, listing title 32/40), 8 (`Reveal` runs on
  phones and checks only reduced motion, `components/ui/Reveal.tsx:106`; reduced motion is honoured in
  `app/globals.css:358-366`) and 9 (no `clip` on `html` or `body`).

## What to fix

### Front end (a fix card on this site)

1. One primary button: hero SEARCH uppercase 14px at `tracking-widest`, Start your search `b1-600` at 18px, Final
   CTA `secondary` `b1-600`, About `outline`, drawer View All Listings `b1-600`, beside Book Now `b1-550` in sentence
   case. Move all to `--accent`, `--button-case: none`, 40 or 48px (`HeroSearch.tsx:281-284`, `:373-377`;
   `FinalCta.tsx:96`; `About.tsx:106`; `MobileMenu.tsx:467`). Label and fill only; the search form's GET to `/stays`
   stays as it is.
2. Phone small text and the 12px floor: add the `tokens.css` lift of `--text-xs` and `--text-sm` to 16 below 768
   (`app/globals.css:332-346`); move the 11px and 10px results text to `type-xs` (`explorer.css:554`, `:910`;
   `results-map.css:354`, `:477`).
3. Sticky search: `viewportFit: "cover"` (`app/layout.tsx:66-70`), `scroll-padding-bottom` of the bar plus 16px on
   `html` (`app/globals.css:353-356`), and show it below 1024, not 768 (`StickySearchBar.tsx:180`). Phone rule 5.
4. `overflow-x: clip` on `html` and `body` (`app/globals.css:352-379`); `.search-page` to `clip`
   (`explorer.css:81`). Phone rule 9.
5. Headings by pairs, not vw or one-offs: phone hero title to `--display-md` (`Hero.tsx:200`); phone section titles
   from 26px to `--display-sm` (`About.tsx:73`, `Collections.tsx:528`, `Benefits.tsx:49`, `OurLocation.tsx:80`);
   desktop section titles from display-lg to `--display-md`; phone listing title to `--display-sm`
   (`TitleBlock.tsx:68`).
6. Homepage stays: six, then "View all stays" to `/stays?tag=` (9 per batch at `Collections.tsx:382`, 12 per phone
   rail at `:98`; 128 cards in the HTML).
7. No entrance animation on phones: return early below 768 in `Reveal` (`components/ui/Reveal.tsx:106`). Rule 8.
8. Section padding to `--section-y`: 64, then 96 from 1024 (now from 768), dropping the per-section desktop values
   (`FinalCta.tsx:25`, `OurLocation.tsx:58`, `Testimonials.tsx:62`, `ThankYou.tsx:36`, `BeachTowns.tsx:93`,
   `Benefits.tsx:38`).
9. Header: nav at `--text-sm` 500 (`MegaMenu.tsx:103-104`), Book Now at `--button-h-md` (`Header.tsx:549`), the
   1025 breakpoint to 1024 (`app/globals.css:293`), and the dark glass as `--bg-deep` instead of the `#161616`
   literal (`Header.tsx:331`).
10. Listing page: section titles in the display face at `--display-sm` (`components/property/ui.ts:47`), and Reviews
    above Things To Know (`app/property/[slug]/page.tsx:382-404`).

Not listed: the 1:1 card photo is a client request (`Card.tsx:51-57`); 4:3 needs the client first.

### Goes to AnhTuan and Leshan

- Card totals: with dates, the card prints a total summed from the mirror's published nightly rates
  (`components/ui/Card.tsx:800-830`; `components/listings/catalog.ts:522-552`). `stays.md` says a total is the PMS
  quote only. Pricing, so their call.
- Checkout restyle: Montserrat instead of the body face, 11px micro labels, 13px field labels
  (`components/checkout/checkout-fonts.ts`; `components/checkout/ui.ts:111`, `:169`).
- Booking card and book bar type: Reserve at 16/600, promo Apply uppercase 0.12em, book bar 17px text
  (`BookingPanel.tsx:650`, `:670-695`; `StickyBookingBar.tsx:261`).
- Confirmation: Jost and Cormorant, 11px eyebrows (`app/confirmation/page.tsx:215`;
  `components/confirmation/ConfirmationHero.tsx:90`, `:100`; `ReservationOverview.tsx:106`; `SupportCta.tsx:85`).
- A Where field (town or collection) in the hero pill would change what the search sends to availability.
