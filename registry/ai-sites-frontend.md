# AI client sites: front end map

The front-end companion to `registry/ai-sites.md`: for each AI client site and
template, its components, desktop header, mobile header and menu, homepage
section order, mobile differences and font and colour tokens, then what is
shared and what has drifted, and what a clean template front end should keep.
Hand-written, not generated. Lucas writes it; Noah reviews it against
`docs/design-playbook.md`.

- **As of 2026-10-30.** Each repo was fetched and read on the same remote ref
  `registry/ai-sites.md` used (`git show` / `git grep -n` against the ref,
  nothing checked out or edited). Two refs moved since that file was written:
  Stay on 30a `542d6b7` → `fbbb541` and Aranya `fb6a650` → `991b77c`. The rest
  are the same commits. Line numbers are for the commit named per site and
  drift as files change.
- File:line references are repo-relative inside that site's repo.
- "Front-end files" means `components/**`, `app/**` (without `api/`, `admin/`,
  `manual/`), `config/*`, `site.config.ts`, styles and fonts; `src/` for 30a.
  Byte-identity comes from comparing git blob hashes path by path. "+N lines"
  counts non-blank lines in the site's file that are absent from the file it is
  compared with.
- Per-site sections were read in six parallel read-only passes. 17 of their
  claims were re-checked against the code by hand; all held.
- **Nothing here was checked in a browser.** Breakpoints, sizes and behaviour
  are read from code. Where a section says something looks broken, it is a
  reading of the code.
- Booking, availability, checkout and payment are described as UI only (what
  the guest sees). The engine behind them is in `registry/ai-sites.md` and is
  off limits to the hub (`CLAUDE.md`, Write policy).
- Not covered: the Hostaway PMS template (empty repo), admin pages, the gated
  `/manual` pages, blog and landing-page designs beyond a list.

## At a glance

| Site | Ref, head | Styling | Fonts (display / body) | Desktop header | Phone switch | Phone menu | Home sections |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Guesty template | main `1e7d192` 08-13 | plain CSS | Baskervville / DM Sans, Lora accent | unstyled text wordmark + stay links | none | none | no home page |
| Stay Saluda | guesty-migration `83582d1` 10-21 | CSS variables + inline `<style>` | Baskervville / DM Sans, Lora accent | fixed 66px dark glass, mega menu, Book Now | 959px | full-screen sheet | 12 |
| Treetop Escapes | main `fa611b6` 10-21 | CSS variables + inline `<style>` | DM Serif Display / DM Sans | fixed 66px, hides on scroll down | 767px | full-screen sheet | 11 |
| Paradise Pointe | main `8ff4881` 10-21 | plain CSS, one file per component | Lora / DM Sans | fixed glass, collection mega menu | 1023px | left drawer (phone), dropdown (tablet) | 13 |
| Inspired Retreats | main `5d6ef6b` 10-29 | plain CSS + inline `<style>` | Playfair Display / DM Sans, Lora accent | 65px over the hero, scrolls away, mega menu | 767px burger, 600px nav hidden | full-screen sheet | 11 |
| Little River Landing | main `4beae80` 10-21 | plain CSS (5,007-line globals.css) | Fraunces / Spectral | fixed 72px glass, mega menu, Reserve Your Stay | 1023px | full-screen sheet | 11 |
| Aranya (client mockup, served at `/`) | main `991b77c` 10-30 | static HTML + mockup.css | Forum / Montserrat | 88px glass, 4 anchors + Contact | 768px | small `<details>` dropdown | 8 |
| Hostaway template | main `3e5b019` 08-18 | inline `<style>` + 1,550-line globals.css | Playfair Display / Montserrat (Google `<link>`) | sticky 62px glass, mega menu, Reserve Your Stay | 960px | full-screen sheet | 11 |
| Taberg Falls | main `336ab85` 10-30 | as the Hostaway template | same, via next/font | = Hostaway template | 960px | = Hostaway template | 11 |
| AwayFrames | main `b475a17` 08-06 | = Hostaway template | = Hostaway template | = Hostaway template | 960px | = Hostaway template | 11 |
| Flohom | main `3495214` 10-29 | inline `<style>` per component, tokens in globals.css | Source Serif 4 / Space Grotesk | fixed 68px glass, centred pills, hides on scroll down | 1040px | full-screen sheet | 12 |
| Stay on 30a | main `fbbb541` 10-30 | **Tailwind 4** `@theme` | Canela / Proxima Nova, Blooming Heart script | fixed 72→56px, 8-tab mega menu, hides on scroll down | 1025px | 395px left drawer | 11 |

Only 30a uses Tailwind (`package.json:72`, `:80`); no other repo lists it.

## Lineage of the front end

The money engine has three families (`registry/ai-sites.md`, Lineage). The
front end does not follow them cleanly.

- **No front-end file is byte-identical across families.** Every front-end
  blob in all 12 refs was compared; no blob is shared between the Guesty,
  Hostaway and 30a families.
- **The Guesty template has no front end to inherit.** It ships 29 front-end
  files, no `app/page.tsx`, no `public/` folder and a header that calls itself
  a "DESIGN-PASS TARGET" (`components/SiteChrome.tsx:3-8`). Every live Guesty
  site built its own home, header and menu.
- **The live Guesty-family look descends from Stay Saluda.** Treetop was ported
  from Saluda: same file names and structure, 7 of 67 shared paths still
  byte-identical. Paradise was then built from Treetop (Treetop is named as the
  design source in comments in about 35 of its files). Inspired took Saluda's
  search and listings pieces: its `HeroSearch.tsx` differs from Saluda's by 57
  of 345 lines, `ListingsBrowser.tsx` by 66 of 479. LRL drew its own.
- **Identical to the Guesty template's 29 front-end files**: Aranya 25 (all
  unlinked), LRL 6, Inspired 5, Saluda 4, Treetop 2, Paradise 0 (it lacks 18 of
  them and keeps its own `components/property/*`).
- **The Hostaway template has a full front end**, cut from Taberg Falls. Of its
  38 front-end files AwayFrames keeps 32 identical (it is an earlier cut),
  Taberg 12 (the other 25 differ mostly by brand strings), Flohom 0 (a separate
  rebuild).
- **Stay on 30a** stands alone: 259 front-end files under `src/`, Tailwind 4,
  none shared. For scale: Paradise 139, Flohom 107, LRL 93, Inspired 78,
  Treetop 74, Saluda 67, Taberg 40, Hostaway template 38, Aranya 37 (plus the
  static mockup), AwayFrames 36, Guesty template 29.
- Some names recur across families without shared code: `StaysMegaMenu`,
  `MobileStickySearch` and `MobileMenu` exist in Saluda, Treetop, the Hostaway
  template, Taberg and Flohom, each written separately.

Size of the shared shell and booking files, non-blank lines (and lines not in
the Guesty template):

| File | Guesty tpl | Saluda | Treetop | Inspired | LRL | Aranya | Paradise |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `components/SiteChrome.tsx` | 44 | 248 (+225) | 327 (+307) | 222 (+200) | 171 (+157) | 44 (+30) | none |
| `app/globals.css` | 533 | 698 (+152) | 767 (+299) | 2,576 (+1,848) | 5,007 (+3,978) | 768 (+244) | 4,932 (+3,893) |
| `components/BookingWidget.tsx` | 506 | 548 (+44) | 543 (+47) | 564 (+63) | 511 (+11) | 506 | own (`components/property/`) |
| `components/CheckoutFlow.tsx` | 709 | 1,206 (+515) | 1,198 (+483) | 1,077 (+365) | 887 (+359) | 709 | 1,326 (+642) |

The booking widget is the least drifted front-end piece in the Guesty family.

---

## Guesty family

### Guesty template

`hgmwebteam/ai-website-template-guesty` main `1e7d192` (2026-08-13).

- **Components**: Shell `components/` SiteChrome (header, footer, `<main>`),
  UtmCapture. Home: none. Listings `app/stays/page.tsx`, StayCard. Property
  PhotoGallery, AboutThisPlace, QuickTour, AmenityList, ThingsToKnow,
  AvailabilityCalendar, BookedBanner. Booking BookingProvider, BookingWidget,
  MobileBookingBar, MobileBookingSummary, CheckoutFlow; RangeCalendar and
  GuestsPanel are imported by nothing. Popups LeadPopup and SignupBand return
  `null` (`LeadPopup.tsx:5`); PopupOpener is unused.
- **Desktop header**: `components/SiteChrome.tsx:26-34`, mounted by
  `app/layout.tsx:141`. A text wordmark `{BRAND.name}` (`:27`), then "Stays"
  and the first 6 stay names (`:29-32`). No CTA, dropdown or scroll
  behaviour. `.ss-header`, `.ss-wordmark` and `.ss-footer` have no CSS rules
  (`app/globals.css:146-152` styles only the skip link), so it renders
  unstyled. Pages reserve 66px for it (`app/property/[slug]/page.tsx:148`).
  Footer: name · region, email, phone, "Terms · Privacy"
  (`SiteChrome.tsx:38-45`).
- **Mobile header and menu**: none; the link row wraps. The only bottom bar is
  `.bk-mobilebar` on the property page under 1024px (`globals.css:550-558`).
- **Homepage**: none. No `app/page.tsx`, no `middleware`, no `not-found`;
  `next.config.js:15` only redirects `/blog/*` to `/`, and `netlify.toml` has
  no redirects. `/` therefore falls to Next's default 404 (inferred; not run).
- **Mobile differences** (`app/globals.css`): container padding 16 → 32px at
  768 (`:84`, `:103-105`); at ≤767 display sizes shrink (lg 49 → 32,
  `:123-130`), small text floors at 16px (`:136-141`), section padding
  96 → 64 (`:272-273`), gallery one column (`:364-366`), calendar months stack
  (`:394-401`); at ≤1023 the property rail hides and checkout stacks
  (`:328-361`).
- **Fonts**: next/font (`app/layout.tsx:10-31`, on `<html>` at `:120`):
  Baskervville 400 normal and italic, DM Sans 400 to 700, Lora 500 normal and
  italic. Tokens `--font-display`, `--font-body`, `--font-accent`
  (`globals.css:90-95`). A self-hosted digits-only "DM Sans Numerals" face
  leads both serif stacks (`:12-19`), but the file it points to is not in the
  repo (no `public/`).
- **Colour tokens** (`app/globals.css`, dark theme): ramps b1 green, s1 tan,
  s2 slate, nn neutrals (`:23-44`). Semantic (`:47-62`): `--bg` #0F0F10,
  `--bg-alt` #121212, `--surface` #141414, `--surface-raised` #1A1A1A,
  `--panel` #1E1E1F, `--ink` #FAFBF8, `--ink-soft` #A3A3A3, `--brand` #A3C294,
  `--brand-strong` #C7DABC, `--brand-solid` #4D7040, `--accent` #DDA15E,
  `--accent-soft` #E7C18A, `--gold-sub` #F0DAB8, `--line`
  rgba(255,255,255,0.17). Radius 2 to 24 plus full (`:65-67`); type scale 13
  to 73 (`:70-80`); container 1184 (`:83-85`); two shadows (`:99-100`).
  `config/theme.ts` holds email and admin palettes only.
- **Booking and checkout UI**: property grid `minmax(0,1fr) 380px`, gap 56
  (`app/property/[slug]/page.tsx:166-169`). Left column: gallery band, title
  with guests · beds · baths, facts (check-in, check-out, min stay), "About
  this place", "Quick Tour" (over 5 photos), "What this place offers",
  "Availability" (2-month calendar with nightly prices and a legend), "Where
  you'll be" (360px map), "Things To Know" (`:158-276`). Right: sticky widget,
  top 96, radius 20: price, Check In / Check Out opening a mini calendar,
  guest stepper, "Reserve", "Book direct & save 10–15% vs. Airbnb/VRBO", price
  breakdown, promo field (`BookingWidget.tsx:218-525`). "You May Also Like"
  with 3 cards (`page.tsx:296-312`). Under 1024px: summary under the calendar
  and a fixed bar "$X / night" + "Check Availability", then total + "Reserve"
  (`MobileBookingBar.tsx:57-87`). Checkout: "← Back to {stay}", "Confirm your
  stay", grid `1fr 380px` with "Your details" and Stripe "Payment" left, sticky
  summary right (`CheckoutFlow.tsx:352-459`). Confirmation: centred 760px,
  "Reservation confirmed", "See you in Saluda.", "Your stay" and "What happens
  next" cards (`app/confirmation/page.tsx:114-218`).
- **Leftovers**: Saluda in the title, description, JSON-LD, geo tags,
  property copy and confirmation (`app/layout.tsx:44-129`,
  `app/property/[slug]/page.tsx:42`, `:123`, `:241`,
  `app/confirmation/page.tsx:123`, `:155`, `:215`). `'${BRAND.name}'` in
  single quotes prints literally (`app/layout.tsx:44`, `:63-64`, `:70`, `:74`,
  `:92`). References to `/favicon.svg`, `/images/og-card.jpg`, `/logo.svg` with
  no `public/`; links to `/terms`, `/privacy-policy`, `/local-favorites`, none
  of which exist. The stylesheet styles richer components (modal, accordion,
  reviews slider, `globals.css:503-578`) than the stubs render.

### Stay Saluda

`hgmwebteam/stay-saluda` guesty-migration `83582d1` (2026-10-21). The template
was cut from this repo; this is the design the rest of the family copied.

- **Components**: Shell SiteChrome (footer inline), SiteNav, StaysMegaMenu,
  MobileMenu, ChromeVisibility, CopyrightYear, ChatWidgetGate,
  ThirdPartyLoader. Home HeroSearch, LazyVideo, LocationCarousel, Testimonials,
  InstagramFeed, SignupBand, MobileStickySearch; FeaturedGroup, OfferText,
  OfferMedia, BenefitCard inline in `app/page.tsx`. Listings ListingsBrowser,
  StayCard, RangeCalendar, GuestsPanel. Property PhotoGallery, QuickTour,
  AboutThisPlace, AmenityList, ThingsToKnow, BookedBanner. Booking
  BookingProvider, BookingWidget, AvailabilityCalendar, MobileBookingBar,
  MobileBookingSummary, CheckoutFlow, ConfirmationAutoRefresh. Popups
  LeadPopup, PopupOpener, GhlForm, LegalModal. Unused: LeadSignup,
  PropertyReviews.
- **Desktop header**: `components/SiteNav.tsx:31-160`, from
  `SiteChrome.tsx:59-61`, from `app/layout.tsx:152`; hidden on /checkout,
  /admin, /revenue (`ChromeVisibility.tsx:18`). Fixed, 66px, grid
  `1fr auto 1fr` (`SiteNav.tsx:100-103`), rgba(15,15,16,0.82) with 12px blur
  (`:94-99`); not transparent over the hero, which pads 66px
  (`app/page.tsx:84`). Logo left at 40px (`:33-35`). Centre: "Home", "Stays"
  (mega menu), "Things to Do" ("Local Favorites", "Guidebook"), "About Us"
  (`:38-66`). Right: 40px phone circle, "Book Now" pill to /listings
  (`:69-76`). Mega menu (`StaysMegaMenu.tsx:77-145`): full-width panel at top
  66, "Featured Stays", 3-up 4:3 cards (one stay per collection) plus a promo
  tile "Book Direct & Save / 10% Off", collection links with counts, "View All
  Listings"; hover with 120ms grace, ArrowDown opens, Escape closes (`:33-68`).
- **Mobile header and menu**: ≤959px (`SiteNav.tsx:145`,
  `MobileMenu.tsx:176`). Bar: burger left, logo 36px, phone circle; "Book Now"
  dropped. Menu: full-screen portaled sheet #0F0F10 with a fade-up
  (`MobileMenu.tsx:110-111`, `:187-195`): logo; "Book Your Stays" with 4 cards
  (104×72 thumbnails); "View All Listings"; "Quick Menu" (Home, All Stays, the
  two collections, Local Favorites, Guidebook, About Us); "Book Now" and
  "Claim 10% Off"; phone (`:121-169`). Scroll lock, focus trap, Escape; closes
  on route change and at ≥960 (`:37-75`). Bottom bars: home MobileStickySearch
  at ≤959 (green glass pill, shows after the hero search scrolls away, hides at
  the footer; `MobileStickySearch.tsx:16-33`, `:48-110`); property
  MobileBookingBar.
- **Homepage section order** (`app/page.tsx`):
  1. Hero (LazyVideo + HeroSearch), `:58-110`: 855px video or poster, hero
     mark in a hidden h1, subtitle, frosted pill "Select Dates" · "Select
     Guests" · "Search".
  2. About, `:113-179`: "About Stay Saluda", copy, "Learn more", 3-photo
     collage.
  3. Featured listings (FeaturedGroup + StayCard), `:185-215`: sticky left
     rail "Our Featured Listings", two groups of 4 cards, "View All Cabins".
  4. What We Offer (OfferText / OfferMedia), `:218-249`: 4×2 checkerboard of
     text and video tiles.
  5. Location (LocationCarousel), `:252-275`: "Find Us", peek carousel.
  6. Local favorites teaser, `:278-321`: cards, "Map View →", "Learn More".
  7. Testimonials (Elfsight), `:325-349`.
  8. Benefits (BenefitCard), `:352-368`: "The Best Rates", "Premium Service",
     "Exclusive Offers".
  9. Instagram (Elfsight), `:372-396`.
  10. Plan your stay, `:400-477`: "Book Now →", 8-photo marquee.
  11. Signup (SignupBand), `:506`: video band with the GHL form.
  12. Founder letter, `:510-561`: "Thank You!", signature, "View All
      Listings".
- **Mobile differences**: hero video only at ≥1024, phones get the poster
  (`page.tsx:66`); hero search stacks at ≤640 with bottom-sheet pickers
  (`HeroSearch.tsx:195-230`, `:329-342`); About uses shorter copy
  (`globals.css:112-117`); About and Featured stack at ≤1023, cards one column
  at ≤639 (`page.tsx:597-639`); offer grid 2 then 1 column, reordered so text
  and video alternate (`:606`, `:625-635`); marquee 3 then 1 per view
  (`:495-496`); display sizes shrink and small text floors at 16px at ≤767
  (`globals.css:123-141`); footer one column at ≤959 (`SiteChrome.tsx:220-236`).
- **Fonts**: next/font (`app/layout.tsx:13-34`, on `<html>` at `:129`):
  Baskervville 400 normal and italic, DM Sans 400 to 700, Lora 500 normal and
  italic; `--font-display`, `--font-body`, `--font-accent`
  (`globals.css:90-95`) with the DM Sans Numerals face (`:12-19`). Lora italic
  on the property subtitle and benefit titles.
- **Colour tokens** (`app/globals.css:47-62`): the template's dark set:
  `--bg` #0F0F10, `--surface` #141414, `--ink` #FAFBF8, `--brand` #A3C294,
  `--brand-solid` #4D7040, `--accent` #DDA15E, `--gold-sub` #F0DAB8. Same
  ramps, radius and type scale as the template (`:23-80`); buttons
  `.btn-primary` / `-light` / `-outline` / `-pill` / `-ghost-light`
  (`:223-270`). Checkout switches to a light set: `--bg` #F4F1E8, `--ink`
  #23281B, `--brand` #3E5230, `--accent` #A03D20 (`:640-659`).
- **Booking and checkout UI**: gallery band, then grid `minmax(0,1fr) 380px`
  (`app/property/[slug]/page.tsx:162-173`); PhotoGallery `2fr 1fr 1fr` with
  "Show all photos", a swipe carousel on phones (`PhotoGallery.tsx:6-11`);
  left column as the template; sticky rail at top 96 with "Check In" / "Check
  Out", Guests, "Reserve" / "Request to Book", "Book direct & save 10–15% vs.
  Airbnb/VRBO", "Price details" (`BookingWidget.tsx:223-493`); calendar
  available #DFEBD7, booked #F5D8D2 (`globals.css:416-434`). ≤1023: rail
  hidden, bottom bar as the template. Checkout: sticky 64px "Back" · dark logo
  · "Secure" bar replaces the site chrome (`app/checkout/page.tsx:61-88`),
  `1fr 380px` with "Your details", "Trip details", optional survey, Stripe,
  sticky summary (`CheckoutFlow.tsx:402-474`); summary first at ≤1023.
  Confirmation: "See you in Saluda.", "Your stay", "What happens next"
  (`app/confirmation/page.tsx:164-265`).
- **Leftovers**: "Boom" in comments; "Enjoy Unique Stays" visible in an alt
  text and the email (`about-us/page.tsx:107`, `layout.tsx:106`); stale
  comments (`MobileMenu.tsx:7-8`, `page.tsx:61`); the hero overlay rendered
  twice (`page.tsx:72-73`).

### Treetop Escapes

`hgmwebteam/treetop-escapes` main `fa611b6` (2026-10-21). Ported from Saluda;
same file names and approach.

- **Components**: as Saluda, plus ChatWidgetOffset, Reveal, PodcastEmbed,
  `app/charity`, `app/podcasts`. Home sections inline in `app/page.tsx`
  (AmbientVideo, Eyebrow, ArrowPill). SignupBand only on inner pages. Unused:
  LeadSignup, LocationCarousel, MapPopup, PropertyReviews.
- **Desktop header**: `components/SiteNav.tsx:108-231`, from
  `SiteChrome.tsx:60-62`, from `app/layout.tsx:160`. Fixed, 66px, grid
  `1fr auto 1fr` (`:169-172`), rgba(19,20,19,0.85) with 12px blur; **hides on
  scroll down past 88px** and returns on scroll up (`:71-91`). Logo left at
  34px. Centre: "Home", "Stays" (mega), "Things to Do" ("Local Favorites",
  "Guidebook", "Charity", "Podcasts"), "About Us" ("About Us", "Podcasts")
  (`:18-28`). Right: 46px sage phone circle, "Book Now" pill. Mega menu
  (`StaysMegaMenu.tsx:64-106`): 4 stay cards with "View Listing", footer "View
  all listings", "First time being with us?", "Get $100 OFF".
- **Mobile header and menu**: ≤767px (`SiteNav.tsx:215`); 768 to 1024 keeps
  the full nav with tighter gaps (`:211-214`). Bar: burger, logo 22px, phone,
  "Book Now" (hidden on /, /listings, /property; `:101-105`). Menu:
  full-screen sheet in `--forest-deep` #1E2F22 with the same contents as
  Saluda plus Charity and Podcasts, and "Claim $100 Off"
  (`MobileMenu.tsx:116-171`). MobileStickySearch at ≤959
  (`MobileStickySearch.tsx:114`), so at 768 to 959 the full nav and the
  sticky search both show.
- **Homepage section order** (`app/page.tsx`; colours mostly hard-coded at
  `:56-63`):
  1. Hero, `:314-395`: 100vh video, emblem, h1 "Escape the Ordinary" in
     gradient text, search pill. MobileStickySearch at `:396`.
  2. About, `:399-471`: "About Treetop Escapes", "Wildwood, Georgia",
     collage of photo + video + photo.
  3. Our Listings, `:474-544`: 3-up scroll-snap carousel of all stays.
  4. Where Are We Located?, `:547-637`: Georgia map, distances, Google embed.
  5. Local Favorites, `:640-700`: framed video beside text.
  6. Testimonials, `:703-709`: ambient video band.
  7. Benefits, `:712-734`: 3 dark cards.
  8. Instagram, `:738-744`.
  9. Plan Your Stay, `:747-762`: 7-tile marquee.
  10. "$100 OFF" signup (GhlForm), `:765-802`.
  11. Founder letter, `:807-835`: fades into the footer.
- **Mobile differences**: hero video plays on phones too, 720p
  (`page.tsx:327-339`); About keeps only the video at ≤767 (`:982-986`);
  listings carousel 2-up at 768 to 1024, 1 per view at ≤640 (`:1028`,
  `:1062`); location stacks at ≤900 (`:955-969`); at 768 to 1024 every h2
  jumps to 48px, larger than the 36px desktop size (`:278-288`, `:1039-1054`);
  Reveal animation only at ≥1025 (`globals.css:801-816`); small-text floor
  17px (`:148-153`).
- **Fonts**: next/font (`app/layout.tsx:13-26`): DM Serif Display 400 normal
  and italic for display and accent, DM Sans 400 to 700 for body
  (`globals.css:105-108`); same Numerals face.
- **Colour tokens** (`app/globals.css:55-77`): `--bg` #0F0F0F, `--ink`
  #F2F7F2, `--brand` #9BBA9E, `--brand-strong` #C3D7C4, `--brand-solid`
  #4F7A56, `--accent` #DFCCA9; aliases `--forest-deep` #1E2F22, `--gold`,
  `--sage-light`. Ramps and radius identical to Saluda; type scale about 2px
  larger (xs 15 to display-2xl 75, `:85-95`). Light island for checkout and
  calendar: `--bg` #F7F4EF, `--ink` #1E2F22, `--brand` #456B4B (`:453-471`).
- **Booking and checkout UI**: same skeleton and grid as Saluda
  (`app/property/[slug]/page.tsx:173`); the widget caps its height and scrolls
  inside so the Total stays reachable (`globals.css:564-595`); checkout stacks
  form first on phones, not summary first (`:376-379`); confirmation "See you
  in the treetops." (`app/confirmation/page.tsx:180`).
- **Versus Saluda**: one serif family; sage and gold palette; auto-hiding
  header; switch at 767 not 959; mega menu of 4 stays plus "$100 OFF" instead
  of a promo tile and collection links; one all-stays carousel instead of
  featured groups and the offer mosaic; StayCard inset 342/312 photo with 8px
  radius instead of full-bleed 5/4 (`StayCard.tsx:70`); footer lists all 13
  stays, no legal links (`SiteChrome.tsx:98-253`).
- **Leftovers**: Saluda's `ss-` / `ssm-` class names (`SiteNav.tsx:108`);
  comments describing a light theme that no longer exists; "Podcasts" in both
  dropdowns and "About Us" inside "About Us" (`SiteNav.tsx:18-28`); hex
  colours on the home page instead of tokens; videos under `/wp-media/`.

### Paradise Pointe

`hgmwebteam/paradise-pointe` main `8ff4881` (2026-10-21). Built from Treetop
in its own structure: plain CSS, one `.css` per component and page, no
Tailwind.

- **Components**: Shell SiteHeader, MegaMenu, SiteFooter, ChromeVisibility,
  ChatWidget. Home HomeSearch, MobileStickySearch, CollectionCard, Carousel,
  LazyVideo, Elfsight, SignupBand, GhlForm, `app/HomeTriggers.tsx`,
  `app/HomeFidelity.css`. Listings ListingsBrowser, RangeCalendar,
  GuestsPanel, CollectionGrid, MapView, MapsBand, PageHero, GuidebookCards,
  `property/PropertyCard`. Property `components/property/` PhotoGallery,
  QuickTour, AboutThisPlace, AmenityList, ThingsToKnow, PropertyUI,
  InquiryForm, BookedBanner. Booking `property/` BookingProvider,
  BookingWidget, AvailabilityCalendar, MobileBookingSummary, MobileBookingBar,
  CheckoutFlow, ConfirmationAutoRefresh. Popups `components/popup/` Popup,
  PopupProvider, PopupHost, BookStaysPopup, SignupPopup, Claim10Popup,
  ExperiencePopup, ListingsPopup, MapPopup, VideoDrawerPopup. Four collection
  pages (`app/sunset-peak-cabins` etc.). Unused: Placeholder, StayCard,
  PropertyReviews.
- **Desktop header**: `components/SiteHeader.tsx:156-321`, from
  `app/layout.tsx:164-166`; removed on /checkout, /admin, /revenue. Fixed,
  rgba(22,22,22,0.8) with 8px blur, rgba(16,16,16,0.92) after 40px or off the
  home page (`globals.css:691-703`); about 72px tall while `--header-h` says
  64 (`:174`, `:695`, `:709`). Logo left, 168px. Centre: "Home", "Stays",
  "Things to Do", "About Us" (`lib/content.ts:68-73`), DM Sans 17/24, hover
  #eea249. Mega menu: 4 collection cards with counts ("6 Cabins →"), footer
  "View all listings", "Get $100 OFF" (`MegaMenu.tsx:95-119`). Right: 48px
  phone, "Book Now" outline pill, hidden on the home page at every width
  (`globals.css:1038-1040`) and on property pages.
- **Mobile header and menu**: ≤1023px (`globals.css:1093-1100`). Two menus:
  at ≤767 the burger opens a left drawer popup sliding in over 800ms, with
  "Book Your Stays" cards, "View All Listings", "QUICK MENU", "Follow Us"
  (`popup/PopupHost.tsx:291-323`, `BookStaysPopup.tsx:130-237`); at 768 to
  1023 it opens a dropdown panel inside the header (`SiteHeader.tsx:291-320`).
  Both lock scroll. Bottom bars: home sticky search at ≤767
  (`MobileStickySearch.css:15-75`); property booking bar at ≤1023.
- **Homepage section order** (`app/page.tsx`):
  1. Hero (LazyVideo + HomeSearch), `:90-141`: photo and video, emblem, h1
     "PARADISE POINTE", search pill (cream #fcf9f0, button #1a1a1a).
  2. About, `:147-200`: separate desktop and mobile copy, collage with a video
     tile that opens a video drawer.
  3. Our Cabin Collections (CollectionCard), `:205-220`: 2×2 grid, "Check
     Availability".
  4. What We Offer? (Carousel), `:226-259`: video slides with info popups.
  5. Where Are We Located? (Carousel), `:265-349`: illustrated map, Google
     embed, "View Map".
  6. Parallax band, `:355`: empty fixed-background photo.
  7. Local Favorites (Carousel), `:361-403`.
  8. Testimonial (Elfsight), `:409-439`: Superhost badge and stats.
  9. Benefits, `:444-483`: video background, 3 cards.
  10. Instagram (Elfsight), `:488-496`.
  11. Plan Your Stay, `:501-525`: marquee.
  12. Sign Up & Get $100 Off (SignupBand), `:530`: light #ededed band.
  13. Thank You!, `:536-550`.
- **Mobile differences** (`app/globals.css`): hero 100vh + 64 with cream
  stacked search cards (`:3383-3442`); mobile copy swaps in for About at ≤767
  (`HomeFidelity.css:182-193`); collections one column at ≤899
  (`:3331-3333`); carousels 2 per view at 768 to 1023, 1 at ≤767, arrows under
  the track (`:524-535`, `:3586-3595`); section padding 48px (`:3629-3636`);
  parallax becomes a 256px static image (`:3684-3687`).
- **Fonts**: next/font (`app/layout.tsx:20-37`): Lora 400 to 700 for display
  (h2 to h6), DM Sans 400 to 700 for body and h1. h1 asks for weight 800
  (`globals.css:81`) but DM Sans loads only to 700 (`layout.tsx:34`).
- **Colour tokens** (`app/globals.css`): `--primary` #162438, `--secondary`
  #d4ae40 (`:19-20`); blue ramp #fbfcfe to #030508, warm ramp with
  `--warm-550` #ea8b2c, neutrals (`:24-70`); one background token per band
  (`--bg-about` #1a1a1a, `--bg-coll` #0a1014, `--bg-signup` #ededed and so
  on, `:146-154`); pill #333438 / #eea249 (`:161-163`); headings #fefbf5,
  #c7dff0 (`:165-172`). Spacing `--space-1` to `--space-32` (`:108-121`),
  radius 8/16/24/full/pill (`:125-132`), content width 1120. Checkout light
  set: `--bg` #F6F1E8, `--ink` #15293C, `--brand` #20415A, `--accent` #A65A17
  (`app/checkout/page.css:19-47`).
- **Booking and checkout UI**: grid content + 336px rail, gap 24
  (`app/property/[slug]/page.css:67-99`); widget #1f1f1f, 24px radius, sticky
  and scrolling inside from 1024 up (`property/BookingWidget.css:24-61`);
  "Add dates for your total", "Reserve" or "Request to Book" for event venues.
  Below 1024 a 72px bar "Select dates to see your price" opens a bottom sheet
  holding the widget (`MobileBookingBar.css:34-105`). Checkout: sticky 64px
  "Back" · logo · "Secure", form + 380px summary with a three-cell dates strip
  (`CheckoutFlow.tsx:480-604`). Confirmation keeps the dark site chrome: "See
  you on the mountain." (`app/confirmation/page.tsx:197-201`).
- **Leftovers**: Treetop named in comments in about 35 front-end files; "Stay
  Saluda" in comments; "Claim 10% OFF" opens the $100-off popup
  (`popup/Claim10Popup.tsx:22-59`); two button systems (`globals.css:357-396`
  vs `checkout/page.css:120-130`); `HomeFidelity.css` meant to be merged and
  deleted; "Local Experiences" in the footer vs "Local Favorites" in the nav
  (`content.ts:141`).

### Inspired Retreats

`hgmwebteam/inspired-retreats` main `5d6ef6b` (2026-10-29). Cloned from the
template; search and listings taken from Saluda. Plain CSS, no Tailwind.

- **Components**: Shell SiteChrome, HeaderNav, HeaderBookNow, NavDrawer,
  ChromeVisibility, OfferLink, ChatLoader, ChatWidgetGate, ElfsightLoader,
  NearReveal. Home HeroVideo, HeroSearch, MobileStickySearch, StayCard,
  MapDialog, SignupSection, GhlSignupForm, LazyMount, LazyVideo, NearImg;
  sections inline in `app/page.tsx`. Listings ListingsBrowser, RangeCalendar,
  GuestsPanel, `app/stays/StaysView.tsx`. Property PhotoGallery, QuickTour,
  AboutThisPlace, AmenityList, ThingsToKnow, PropertyMap, BookedBanner.
  Booking as the template plus LegalModal. Other LocalFavoritesPage,
  local-favorites-shell, four region pages. Unused: PopupOpener,
  ListingsArrows.
- **Desktop header**: `components/SiteChrome.tsx:89-117`, from
  `app/layout.tsx:178`. **Absolute over the hero, 65px, scrolls away**; not
  sticky (`globals.css:267-294`). Fill rgba(22,22,22,0.8) with a 1px white
  hairline. Logo left 167×34. Centre (nudged 18px left): "Home", "Stays",
  "Local Favorites", "About Us" (`HeaderNav.tsx:36-41`). "Stays" mega menu:
  four hand-picked cards, footer "View all listings", "Get 10% OFF"
  (`HeaderNav.tsx:50-55`, `:199-205`), panel rgba(15,15,15,0.9) with 16/16/36/36
  corners (`globals.css:363-377`). "Local Favorites" opens a regions dropdown.
  Right: 46px phone, "Book Now" outline pill to /listings, hidden on property
  pages (`HeaderBookNow.tsx:12-21`).
- **Mobile header and menu**: 768 to 1023 a 95px header with phone and Book
  Now on the left (`globals.css:539-570`); burger at ≤767 (`:1106-1108`); nav
  hidden only at ≤600 (`:571-592`), so 601 to 767 shows both. Menu:
  full-screen sheet with "Book Your Stays" cards, "View All Listings", "Quick
  Menu" (Home, All Stays, regions, Guidebook, About Us, FAQ, Contact), "Book
  Now", "Claim 10% Off", phone (`NavDrawer.tsx:163-221`); scroll lock, focus
  trap, Escape (`:68-107`). Bottom bars: home sticky search at ≤959
  (`MobileStickySearch.tsx:130`); property booking bar at ≤1023.
- **Homepage section order** (`app/page.tsx`):
  1. Hero (HeroVideo + HeroSearch), `:231-251`: video under a 0.479 scrim,
     450×198 logo, "More than a stay, a retreat crafted to inspire and
     restore.", search pill.
  2. About, `:254-293`: "Inspired Retreats", "Crafted with comfort and
     intention.", collage of photo + Vimeo clip + photo.
  3. Our Listings (StayCard), `:296-319`: sticky heading left, card grid.
  4. Where Are We Located?, `:322-337`: Google My Maps embed.
  5. Local Favorites, `:340-361`: three region cards.
  6. Testimonial, `:364-384`: Superhost badge, "+1500 Reviews", Elfsight.
  7. Benefits of Booking With Us, `:387-401`.
  8. Instagram, `:404-413`.
  9. Plan Your Stay, `:416-438`: CSS marquee.
  10. Sign Up & Get 10% Off (SignupSection), `:443`.
  11. Thank You!, `:446-470`.
- **Mobile differences**: hero logo 230px (`page.tsx:971-987`); About keeps
  one 256px clip at ≤767 (`:1008-1010`); listings heading stacks at ≤767
  (`:1026-1032`); map iframe replaced by a static screenshot that opens a
  dialog (`:1043-1055`); video bands become posters (`:1088-1100`); chat bubble
  hidden while the hero shows (`globals.css:2439`).
- **Fonts**: next/font (`app/layout.tsx:14-41`): Playfair Display 400/500
  display, DM Sans 400 to 700 body, Lora 500 accent (`globals.css:149-154`);
  Numerals face.
- **Colour tokens** (`app/globals.css:64-92`), dark mauve: `--bg` #121212,
  `--panel` #31262c, `--ink` #FDFBF6, `--ink-soft-accent` #D7CAD3,
  `--ink-faint` #A68E9E, `--brand` #937786, `--brand-strong` #AD8862,
  `--accent` #BC9A53, `--accent-soft` #FFBC7D, `--gold-sub` #C4972E. b1 mauve
  ramp (`:28-31`). Home-only `--ir-*` (`page.tsx:479-487`). Same radius and
  container as the template. Checkout light set `--bg` #F6F2F4, `--ink`
  #1F1419, `--brand` #7A5F6E (`globals.css:2527-2545`).
- **Booking and checkout UI**: content + 380px rail, gap 56, sticky top 96
  (`app/property/[slug]/page.tsx:479-480`); widget `--surface`, 20px radius
  (`globals.css:1921`); mobile bar rgba(20,20,20,0.96) "Starting at $X/night"
  + "Check Availability", then "$total · N nights" + "Reserve"
  (`MobileBookingBar.tsx:67-109`). Checkout: light page, own 64px "Back" ·
  logo · "Secure" header (`app/checkout/page.tsx:61-97`), form + 380px summary,
  summary first at ≤1023. Confirmation dark with site chrome: "See you soon."
  (`app/confirmation/page.tsx:158-171`).
- **Leftovers**: Saluda's region and street address in `config/brand.ts:27`,
  `:45`, shown on the contact page (`app/contact/page.tsx:204`); geo meta
  "Saluda, North Carolina" (`layout.tsx:162-165`); `globals.css:1-4` still
  says Baskervville and green; `/local-favorites` in the nav redirects to the
  Blue Ridge page (`next.config.js:49-50`); breakpoints 600, 767, 959, 1023 all
  in use.

### Little River Landing

`hgmwebteam/Little-River-Landing` main `4beae80` (2026-10-21). Light theme of
its own; plain CSS in a 5,007-line `app/globals.css`.

- **Components**: Shell SiteNav, SiteChrome (footer), IconSprite,
  MotionObserver, JsonLd. Home (rendered) `components/home/` HeroSection
  (BgVideo, LrlSearch), AboutSection, AmenitiesSection, StaysSection,
  LocationSection, FavoritesSection, ReviewsSection (CountUp, ReviewRail),
  BenefitsSection, PlanSection (PhotoMarquee), SignupSection, ThanksSection,
  StickySearchBar. **Never rendered**: Hero, HeroVideo, FeaturedProperties,
  AboutSplit, AmenityCta, BenefitsGrid, EmailSignup, FoundersLetter,
  LocalFavoritesRow, LocationMap, LookoutMap, SignupPopup,
  TestimonialsCarousel, FooterNav. Listings `app/listings`, HeroSearch (only
  there), RangeCalendar, GuestsPanel, StayCard. Property PhotoGallery,
  Lightbox, QuickTour, AboutThisPlace, AmenityList, ThingsToKnow, HouseRules,
  BkModal, AvailabilityCalendar, BookedBanner, PromoCard. Booking
  BookingProvider, BookingWidget, BookDirectCard, ota-logos, MobileBookingBar,
  MobileBookingSummary, CheckoutShell, CheckoutFlow, LegalModal,
  AgreementClauses. Popups OfferPopup (site-wide `<dialog>`), GHL iframe.
- **Desktop header**: `components/SiteNav.tsx:216-463`, from
  `SiteChrome.tsx:61`, from `app/layout.tsx:307`. Fixed 72px glass
  rgba(5,22,26,0.80), 0.92 with a shadow once scrolled (`globals.css:673-697`);
  grid `1fr auto 1fr`, max 1120 (`:698-709`). Logo left 197×32. Centre:
  "Stays ▾", "Things To Do", "About" with a gold hover underline. Right: 46px
  ringed phone, teal pill "Reserve Your Stay", hidden on /listings and
  /property (`SiteNav.tsx:349-356`). Mega menu: 24px-radius glass panel, 3
  stay cards (5:4, Fraunces name) plus a "Book Direct / 10% OFF" tile that
  opens the offer popup; dims the page (`SiteNav.tsx:276-338`).
- **Mobile header and menu**: ≤1023 (`globals.css:982-1003`). Bar: burger,
  logo, phone. At ≤767 the header turns `position: absolute` and scrolls away
  (`:2777-2778`). Menu: full-screen #0B1F24 sheet: "Book Your Stay" with 3
  cards, "View All Stays", "Quick Menu" (Home, All Stays, Amenities, Things To
  Do, Location, About Us, FAQ), "Claim 10% Off" (`SiteNav.tsx:361-455`); locks
  html and body, Escape closes. Bottom bars: StickySearchBar "Dates" /
  "Guests" / "Search" at ≤767 (`StickySearchBar.tsx:85-107`); property bar at
  ≤1023.
- **Homepage section order** (`app/page.tsx:73-88`):
  1. Hero (HeroSection): video, round logo badge, pill Dates / "Add Guests" /
     "Search".
  2. About: "On the Shores of Weiss Lake", 3-photo collage.
  3. Amenities: "Your Weiss Lake Basecamp", marina, restaurant, fuel dock,
     store.
  4. Stays: "Choose Your Stay", "Reserve Room".
  5. Location: "Where Are We Located?", map, address, drive times.
  6. Local Favorites: dark video band "What's Nearby".
  7. Reviews: count-up stats and a review rail.
  8. Benefits: dark video band, badge cards.
  9. Plan: "Plan Your Stay With us Today!", photo marquee.
  10. Sign up: "Sign Up & Get 10% OFF", GHL form over video.
  11. Thank you: founders' letter.
- **Mobile differences**: tokens step at 1279, 1023, 767 (`globals.css:150-184`;
  h1 68 → 34, gutter 48 → 16); one 767 block placed last
  (`:2715-3106`): 48px uppercase buttons, frosted stacked hero search, stays
  and favorites as snap rails, location reordered (title, lede, map, card,
  CTA), reviews clamped to 5 lines with "Read More", thank-you collage dropped;
  property gallery full-bleed carousel (`:4259-4279`).
- **Fonts**: next/font (`app/layout.tsx:32-63`): Fraunces variable for display,
  Spectral 400/500/600 and italic 400 for body (`globals.css:121-122`); body
  18/28. The only sans is the mega-menu promo eyebrow in the system stack
  (`:908`).
- **Colour tokens** (`app/globals.css`): teal-900 #09242A to teal-200 #70D2D8
  (`:39-59`); gold-600 #B07B3E to gold-100 #F2E8CF (`:44-50`); cream-50 to
  cream-200 (`:64-67`); mint (`:61-63`); glass bar rgba(5,22,26,0.80)
  (`:53-55`). Semantic (`:86-102`): page cream-100 #F7F3EA, dark teal-600
  #1B4C54, footer teal-900, text teal-800, accent gold-500 #C68F45. Spacing on
  an 8pt grid (`:105-118`), radius 8/16/24/999, controls 48/40
  (`:136-147`). The template's b1/s1 ramps are remapped onto these
  (`:3582-3622`).
- **Booking and checkout UI**: gallery first, `2fr 1fr 1fr` with "show all"
  (`globals.css:4200-4255`); grid `minmax(0,1fr) 360px`; sticky widget with
  BookDirectCard and OTA logos (`BookingWidget.tsx:5`); "You May Also Like"
  with PromoCard "Save 10% on your first stay" (`PromoCard.tsx:142-169`).
  Checkout: CheckoutShell hides all site chrome, sticky teal "Back" · logo ·
  "Secure" bar (`CheckoutShell.tsx:28-63`), `1fr 380px`: "Trip details",
  payment, "Your details", survey pills, due-today box, cancellation policy,
  agree checkbox with Privacy and Terms modals; summary first at ≤1023.
- **Leftovers**: 13 home components never render, several with "CHANGE ME"
  copy (`AboutSplit.tsx:268-284`, `FoundersLetter.tsx:230-252`); two search
  bars sharing one CSS (`LrlSearch.tsx:7-10`); hard-coded #323232, #0B1F24,
  #12282E (`globals.css:849`, `:1018`, `:1041`); thank-you letter and drive
  times marked draft (`ThanksSection.tsx:6-8`, `LocationSection.tsx:6-8`); the
  phone "+1 (423) 500-7300" (`config/brand.ts:90`) is also in the Guesty
  template's Saluda JSON-LD (not checked whether it is a shared line);
  socials empty.

### Aranya Resorts

`hgmwebteam/Aranya-Stays` main `991b77c` (2026-10-30). Two front ends. Since
2026-10-30 `netlify.toml:30-46` sends `/`, `/mockup` and `/mockup/` to
`/mockup/index.html` with a forced 302, so the client mockup is the face of
the site.

#### Client mockup (`public/mockup/`)

Static HTML (`index.html`, `search.html`, `cabin.html`, `checkout.html`,
`confirmation.html`, `design-system.html`), `mockup.css`, `mockup.js`. All
figures and booking screens are samples; nothing books.

- **Desktop header**: home (`index.html:48-64`): fixed obsidian glass
  rgb(9 13 11 / 0.4) with 20px blur, solid after 8px, hides on scroll down
  (`mockup.css:129-138`, `mockup.js:4-12`); **no logo in the bar**; links
  "Cabins", "Amenities", "Gallery", "Location" (14/20 uppercase, 0.16em) and a
  ghost "Contact". Inner pages: sticky sand glass rgb(221 215 199 / 0.72),
  logo-26 at 150px, same links, a copper "Check availability" on the cabin
  page only (`cabin.html:54`). Height 88px (`--ar-hdr`, `mockup.css:37`).
- **Mobile header and menu**: ≤768: links hide, bar 72px, logo 120px
  (`mockup.css:42-44`, `:158-163`). Home: burger left, "Contact" stays. Inner
  pages: logo left, burger right. The menu is a native `<details>` dropdown
  (sand, 20px radius, 44px rows), not a drawer; no scroll lock
  (`mockup.css:148-157`).
- **Homepage section order** (`public/mockup/index.html`):
  1. Hero, `:66-92`: A-Frame photo with `hero.mp4`, logo-37, h1 "Retreat.
     Reconnect. Remember.", search pill "Check in" / "Check out" / "Guests" /
     "Check availability" to search.html.
  2. Intro, `:95-101`: "Welcome to your sanctuary."
  3. Cabins (forest), `:103-186`: 4 cards with 3-photo sliders, "Starting at
     $420/night", row arrows.
  4. Band, `:188-197`: "Sauna. Soak. Sleep. Repeat."
  5. Amenities, `:199-215`: 6 Lucide-icon items on copper rules.
  6. Gallery (forest), `:217-231`: 1 tall and 4 small photos.
  7. Location, `:233-250`: facts list, CSS map placeholder.
  8. Contact, `:252-268`: "Ask about your dates.", form that sends nothing.
- **Mobile differences** (`mockup.css`): type steps at 1080 and 768
  (`:75-82`, `:183-187`); `<picture>` swaps vertical crops and film
  (`index.html:67-75`); search pill becomes a 2-column card (`:219-226`);
  cabins 3 → 2 → stacked, arrows hidden (`:389-398`); amenities 3 → 2 → 1;
  gallery 2 columns with the first full width (`:428-433`); reduced motion
  hides the hero video (`:732`).
- **Fonts**: Google Fonts `<link>` (`index.html:26`): Forum for headings,
  Montserrat 300 to 600 for body; h1 60/72, h2 48/60, h3 24/32, label 14/20
  600 0.2em uppercase, lede 20/30 300 (`mockup.css:48-83`).
- **Colour tokens** (`mockup.css:14-20`): sand #DDD7C7, forest #3E5149,
  charcoal #2C3638, copper #A27B5A, sage #9CA08A, obsidian #090D0B, granite
  #606060. Radius control 8, photo 12, card 16, modal 20, chip 9999
  (`:26-30`); obsidian shadows (`:32-35`); max 1240, padding 20 → 40.
- **Booking and checkout UI (samples)**: 2-month range calendar popover,
  full-screen sheet with "Clear dates" / "Done" on phones
  (`mockup.css:228-315`). search.html: pill bar, bedroom chips, 2-up cards,
  map placeholder with price pins, hidden at ≤960 (`:595-673`). cabin.html:
  square photo grid with a lightbox `<dialog>`, `1fr 360px` with a sticky
  "Check availability" card, a bottom dock at ≤960 (`:551-585`). checkout.html:
  "Confirm your stay", guest details, a dashed "Payment / Placeholder" card,
  sticky summary, summary first at ≤960. confirmation.html: "See you at
  Aranya.", "Booking AR-0000".
- **Leftovers**: the header changes per page (no logo on home); privacy links
  `href="#"` (`index.html:265`, `:292`); "Marble Falls, TX" on cards vs
  "Address to confirm" in Location; the header, pill, cards and wave copy
  Flohom (`mockup.css:9-11`). `docs/mockup/` is an older copy (no search,
  design-system or JS; header inside the hero).

#### Coming-soon site (Next.js, no longer at `/`)

- `app/page.tsx`, `/collab`, `/more-info`, `/privacy`; `components/SiteHeader`,
  `HeroVideo`, `LeadForm`, `Rendering`. Header `SiteHeader.tsx:24-38`: fixed
  sand bar 64px; inner pages start 112px with a large logo and shrink after
  24px (`:12-17`); "Collaborate" and a copper "Get first word"; "Collaborate"
  hidden at ≤768; no menu. Home: hero, "Opening soon", four cabin renderings,
  band, "Designed to be felt.", "Get first word" form (`app/page.tsx:29-121`).
  Fonts next/font Forum + Montserrat (`app/layout.tsx:10-22`); same seven
  colours (`app/globals.css:6-12`), 2px radius on buttons and inputs.
- The template's 25 identical front-end files (property, stays, checkout,
  confirmation) still build with Saluda copy on the template's green tokens and
  nothing links them (`SiteChrome.tsx:6-7`). HeroVideo points at
  `public/media/`, which does not exist, so only the poster shows
  (`HeroVideo.tsx:4-5`, `:41-42`). `config/brand.ts` still has "CHANGE ME"
  region and collection and a 555 phone (`:27`, `:38`, `:61`).

---

## Hostaway family

### Hostaway template

`hgmwebteam/ai-website-template-hostaway` main `3e5b019` (2026-08-18). One
file is meant to brand a site: `site.config.ts`. No Tailwind; styles are
inline `<style>` blocks plus a 1,550-line `app/globals.css`.

- **Components**: Shell SiteChrome (SiteHeader, SiteFooter), StaysMegaMenu,
  MobileMenu. Home inline in `app/page.tsx` plus TestimonialsCarousel,
  MockupHeroSearch, MobileStickySearch. Listings StaysSearch, RangeCalendar.
  Property `components/PropertyView.tsx` (PhotoGrid, BookingWidget,
  PropertyCard inside). Booking CheckoutFlow; `app/checkout/success` only
  redirects to /confirmation. Popups LeadCapturePopup; the GHL newsletter
  iframe inline (`app/page.tsx:403-425`). Other LegalDoc, about-us, faq,
  local-favorites, share-card. Legacy `/home-1` (HomeSections,
  ScrollExperience) is noindex and unlinked; `/home-2` redirects to `/`.
- **Desktop header**: `SiteHeader`, `components/SiteChrome.tsx:38-130`. The
  layout does not mount it; each page does (`app/page.tsx:146`,
  `app/property/[slug]/page.tsx:138` with `hideBookNow`). Sticky, 62px,
  rgba(22,22,22,0.8) with 8px blur and a 0.5px hairline (`:72-78`); not
  transparent, nothing changes on scroll. Grid `1fr auto 1fr`, max 1120. Logo
  left at 42px. Centre: "Stays" (mega), "Things To Do", "About Us"
  (`:53-55`). Right: filled #1f2a1f pill "Reserve Your Stay" (`:61-64`). Mega
  menu (`StaysMegaMenu.tsx:38-93`): fixed full-width panel rgba(9,12,9,0.97),
  "Featured Stays", 3 square cards (2 stays plus a promo "Book Direct & Save /
  $100 Off / Claim your offer"), "View All Listings"; hover with 120ms delay.
- **Mobile header and menu**: ≤960px (`SiteChrome.tsx:110`,
  `MobileMenu.tsx:105`). Bar: burger left, logo centred 32px, "Book Now"
  right; on property pages logo left, burger right, no CTA. Menu: full-screen
  #1f2a1f sheet with a gold-ringed close (`MobileMenu.tsx:46-133`): logo,
  "Book Your Stays" cards ("N Guests • N Beds"), "View All Listings", "Quick
  Menu" (Home, Stays, Things To Do, About Us), gold "Reserve Your Stay",
  outline "Claim $100 Off". Escape and scroll lock (`:21-31`). Bottom bars:
  home `.mss` at ≤720; property bar at ≤1024.
- **Homepage section order** (`app/page.tsx`):
  1. Hero, `:151-179`: `max(640px,100svh)` video with scrim, SVG lockup h1,
     "Pause. Reconnect. Restore.", frosted pill "Select Dates" / "Select
     Guests" / "Search".
  2. Our Story, `:182-200`: "Built for Two", photo right.
  3. Featured Villas, `:203-228`: dark band, up to 3 cards "From $X / night".
  4. Where We Are, `:231-271`: topo background, travel times, map card.
  5. Local Favorites, `:274-293`.
  6. Testimonials (TestimonialsCarousel), `:296`: laurel heading, 3-card
     carousel, autoplay 5.5s.
  7. Benefits, `:299-334`: video background, 3 icon cards.
  8. Instagram, `:337-362`: Elfsight.
  9. CTA + marquee, `:365-377`: "Plan Your Stay With us Today!".
  10. Newsletter, `:380-429`: "Sign Up & Get $100 Off", GHL iframe or mailto.
  11. Thank you, `:432-480`: clip-path photo, letter, signature.
  Then SiteFooter (`:487`) and MobileStickySearch (`:490`).
- **Mobile differences**: ≤1024 story, location, favorites single column,
  cards 2-up (`page.tsx:890-910`); ≤900 benefits 1 column, testimonials one
  card (`TestimonialsCarousel.tsx:426-443`); ≤720 h2 1.5 to 1.7rem, hero
  search stacked white pills, cards 1 column, sticky search dock "Dates |
  Guests | SEARCH" (`page.tsx:917-1045`); footer 4 → 2 → 1 columns
  (`SiteChrome.tsx:266-285`); lead popup full-screen at ≤720.
- **Fonts**: Google Fonts `<link>`, not next/font (`app/layout.tsx:82-87`):
  Playfair Display 400/500/600 and italic, Montserrat 300 to 600, Cormorant
  Garamond 300 (sign-off only). `--font-display` Playfair, `--font-body`
  Montserrat (`globals.css:1653-1654`); body weight 300.
- **Colour tokens** (`app/globals.css:1606-1663`, "Figma Variables, June
  2026"): b1 green #FAFBF9 to #090C09 (`:1610-1614`); s1 tan to rust #FDFBF6
  to #0F0705 (`:1616-1620`); s2 taupe, muddy-200 #DECBAA, nn neutrals;
  aliases `--bg-dark` = b1-950, `--accent-gold` = s1-300 (`:5-19`). Radius 4
  to 24, spacing 2 to 160, container 1280, text 12 to 20, `--ease-soft`. Off
  token in the home CSS: #1f2a1f, #2f3a2e, #f5f1e8, #d4b787
  (`page.tsx:568-598`).
- **Booking and checkout UI**: property page on a dark forest photo; photo
  grid `2fr 1fr 1fr` (`PropertyView.tsx:1793-1799`); columns `1fr 360px`;
  left: location line, serif h1, facts, About ("Show More" modal), Quick
  Tour, amenities, Availability, map, Things To Know, reviews; right: sticky
  widget #e5e9e2, 16px radius, "Starting at $X / night", Check In / Check Out
  with its own calendar, "Reserve" (`:728-765`, `:1953-2006`); "You May Also
  Like" with a promo card. ≤1024: in-page booking panel in Availability and a
  bottom bar (`:1413-1475`, `:1683-1699`). Checkout: white 64px "Back" · logo
  · "Secure" (`app/checkout/page.tsx:50-90`), one page: contact, trip,
  special requests, "How did you hear about us?" pills, Stripe tabs, "Pay $X
  deposit", Terms popup; 380px sticky summary, above the form at ≤1024
  (`CheckoutFlow.tsx:286-700`). Confirmation: cream, "Your Lush Hollow
  getaway has been reserved.", "The Journey" timeline, "Message Your Hosts".
- **Leftovers**: Taberg content under the placeholder name: "Lush Hollow
  Falls" loader (`ScrollExperience.tsx:584`), "A note from the falls"
  (`LeadCapturePopup.tsx:186`), ZIP 13471 maps link (`page.tsx:263`), Matt's
  signature, Chittenango and Pixley Falls photos, Taberg's Elfsight id
  (`page.tsx:359`). Brand hard-coded outside `site.config.ts` in metadata,
  JSON-LD, header and footer; `info@example.com` in the footer. With
  `ghlFormId: ''` (`site.config.ts:43`) the popup never mounts, so every "$100
  Off" button fires an event nothing hears. Three date pickers; promo card
  built twice; dead `.cabins-section` and `.cs-*` CSS; placeholders "From City
  #1", "Guest A/B/C", "@yourbrand".

### Taberg Falls

`hgmwebteam/taberg-falls` main `336ab85` (2026-10-30). The source of the
Hostaway template; same structure.

- **Same as the template**: header, nav labels, mega menu, 960px switch,
  mobile sheet, 11-section home order, breakpoints, colour tokens (one line
  lower in `globals.css:1607-1639`), property and checkout layouts.
  Byte-identical: StaysMegaMenu, StaysSearch, RangeCalendar, MockupHeroSearch,
  MobileStickySearch, LegalDoc, `/home-1`, `/home-2`, `checkout/success`.
- **Different**: no `site.config.ts`; brand strings hard-coded per file
  (`app/layout.tsx:36-91`, `SiteChrome.tsx`, GHL form id at
  `LeadCapturePopup.tsx:23` and `page.tsx:447`, analytics ids in
  `SiteAnalytics.tsx`). Fonts self-hosted through next/font
  (`app/layout.tsx:14-34`) with an added `--font-quote`. Hero: an AVIF
  `<img>` with srcset is the LCP image and the video is desktop-only, hidden
  at ≤900 (`page.tsx:162-193`, `:656`). Featured cards get srcsets.
  Testimonials: a plain row of 3 Google-review cards with arrows and a counter
  (`TestimonialsCarousel.tsx:4-174`). PromoBanner under the header on property
  pages: "Promo code CODE saved…" with an off-token gold #c9a96e
  (`PromoBanner.tsx:53-125`). LeadCapturePopup always mounted. Confirmation:
  "Your Adirondack getaway has been reserved."
- **Leftovers**: brand spelled "Taberg" and "Tàberg" on the same page
  (`page.tsx:197`, `:211`); an internal `/manual` ships in the same app.

### AwayFrames

`hgmwebteam/awayframes` main `b475a17` (2026-08-06, one "Initial commit"),
still "Lush Hollow". An earlier cut of the Hostaway template: 32 of 38
front-end files identical. Missing three later additions: the testimonial
carousel (section 6 is a static "Pre-launch placeholder" quote,
`app/page.tsx:295-307`), the checkout survey pills, and the Terms popup
(terms inline in `app/terms/page.tsx`). Designing from the template covers it.

### Flohom

`hgmwebteam/flohom` main `3495214` (2026-10-29), 17 houseboats. A separate
Hostaway rebuild; no Tailwind. Every component styles itself with an inline
`<style>` string on tokens from `app/globals.css`. A standalone design-system
page is served at `/designsystem` (`public/designsystem.html`,
`next.config.js:19-20`).

- **Components**: Shell SiteChrome (SiteHeader, SiteFooter), StaysMegaMenu,
  FooterLocations, MobileStickySearch, ChatWidgetGate, Reveal, LazyVideo,
  CardWave, Waterline; internal SiteMenuRail, InternalNav, `lib/site-menu.ts`.
  Home HeroSlider, HeroSearch, FeaturedListings, HomeReposition,
  StoryVideoTile, ClickToInteractMap, ElfsightWidget, PlanCarousel,
  LeadConnectorForm, TeamPhoto. Listings `app/listings/` StaysExplorer,
  PropertyMap; RangeCalendar, GuestList. Property
  `app/property/[slug]/PropertyViewLive.tsx`. Booking CheckoutFlow (form,
  RequestToBookForm, summary). Popups LeadCapturePopup and page-local forms.
  Other CinematicHero, FeaturedIn, VetMinorityBadge, AddonsCards. Unused:
  PageShell, Testimonials, NewsletterForm, ContactForm, Accordion,
  OperationsGuide.
- **Pages**: public `/`, about, add-ons, contact, faq, flownership (+fleet,
  licensee, private, inquire, inquire-v2), marina-amenities,
  marina-placement, marina-inquire, invest-in-flohom, gift-cards,
  influencer-request, podcasts, the-current, guides, listings (`/stays` is an
  alias), property, checkout, confirmation, privacy, terms. Internal and
  login-gated, noindex: log, project-folder, prompt-library, updates/1-4
  (`lib/internal-gate.ts:32`). The public nav links none of them, and never
  links /faq.
- **Desktop header**: `SiteHeader` (`components/SiteChrome.tsx:47-470`); the
  layout does not mount it, 35 pages do; home passes `transparentOnTop`
  (`app/page.tsx:118`). Fixed, `--header-h` 68px (`globals.css:168`). Logo
  left 156×36; nav pills absolutely centred; teal-gradient "Book Now" pill
  right (`SiteChrome.tsx:152-361`). Nav: "Stays" (mega), "FLOwnership",
  "Marina" ("Marina Amenities", "Placement Partnerships"), "Invest", "About"
  (six items), "Shop" (external). Dropdowns open on CSS `:hover` only
  (`:327-347`). Mega menu: dark full-width panel, "Featured Stays", 3 boats
  plus a "$100 Off" promo card, "View All Listings"
  (`StaysMegaMenu.tsx:159-231`). "Transparent" is rgba(0,0,0,0.4) with blur,
  solid 0.55 after 40px; hides on scroll down past 140px
  (`SiteChrome.tsx:74-75`, `:299-302`).
- **Mobile header and menu**: ≤1040px (`SiteChrome.tsx:460-466`). Bar: burger
  left, logo centred, search icon right (opens the home wizard or /listings).
  Menu: full-screen sheet with a sticky round teal close, centred logo, "Quick
  Menu" in 2 columns, "Book Your Stays" city accordions with 2-up cards and
  "Guest Favorite" / "NEW" badges, "View All Listings", "Book Now", HiddenGem
  credit (`:203-295`); scroll lock, Escape, focus trap (`:100-123`).
- **Homepage section order** (`app/page.tsx`):
  1. Hero (HeroSlider + HeroSearch), `:123-151`: video under a 0.26 scrim,
     logo, h1 "A modern waterfront experience.", search pill, "Featured In"
     press logos.
  2. About, `:154-192`: dark, "Go With The FLO", "Our Story", 3-tile collage.
  3. Listings (FeaturedListings), `:195-202`: city chips, 3-column cards, 6 per
     page, "Show More".
  4. Everything We Create (HomeReposition), `:205`: 3 sticky stacking cards
     (Fleet, Licensee, Private).
  5. Enhance Your Stay, `:208-226`: 5 offer cards plus "Explore Our Offers →".
  6. Where Are We Located? (ClickToInteractMap), `:229-240`.
  7. Testimonials (Elfsight), `:243-251`.
  8. The Current, `:254-286`: dark, category chips, 3 articles.
  9. Instagram (Elfsight), `:289-297`.
  10. Plan (PlanCarousel), `:300-310`: 6-image carousel.
  11. Newsletter (LeadConnectorForm), `:313-322`: "Sign Up & Get $100 OFF".
  12. Founders (TeamPhoto), `:325-351`: "Thank you!" letter, team photo.
- **Mobile differences**: gutter 20 → 32 → 0 (`globals.css:152`, `:175-182`);
  reveal animations off at ≤767; phone hero video (`HeroSlider.tsx:60-65`); at
  ≤860 the 3-field search becomes one "Start your search" pill opening a
  full-screen wizard (`HeroSearch.tsx:313-319`, `:543-556`); listings become
  city accordions at ≤680 (`FeaturedListings.tsx:174-203`); The Current
  becomes an 82% swipe rail at ≤560 (`page.tsx:616-623`); footer 2 → 1 column.
  **The home sticky search bar never shows**: it waits for `.flo-hero` to
  scroll away, no element has that class (the hero is `.flo-hs`), so
  `heroOut` stays false (`MobileStickySearch.tsx:24-34`; code reading, not
  browser-checked).
- **Fonts**: next/font (`app/layout.tsx:15-28`): Source Serif 4 variable with
  opsz, normal and italic, for display; Space Grotesk variable for body, used
  at weight 345. `--font-display` / `--font-body` (`globals.css:97-98`);
  headings weight 400, -0.02em.
- **Colour tokens** (`app/globals.css`): teal scale `--b-25` #F9FBFB to
  `--b-975` #001112 (`:11-23`); sage `--s-50` #F3F6EF to `--s-975`
  (`:26-41`); neutrals (`:44-57`). Semantic: `--accent` #527173, `--ink` =
  b-950, `--heading` #3D4A4D, `--eyebrow` #576E42, `--paper` #ffffff,
  `--deep` = b-950 (`:60-87`); glass tokens (`:90-94`); type scale
  (`:104-114`, `--text-xs` equals `--text-sm`); radius 0 to 24 plus full;
  spacing on a 4px base; container 1120; Untitled UI shadows xs to 3xl
  (`:117-166`). Off token: CTA gradient #6E8C8E → #567173
  (`SiteChrome.tsx:359`); Stripe `colorPrimary` #5A7F80 vs `--accent`
  #527173 (`CheckoutFlow.tsx:27`).
- **Booking and checkout UI**: property `1fr 360px`
  (`PropertyViewLive.tsx:2257`); sticky white widget, 16px radius, shadow-xl:
  dates, guests, inline calendar, "Reserve", "Best rate guaranteed. Book
  direct & save on OTA fees", price breakdown, promo, chat link
  (`:1106-1114`, `:2603-2788`). Listings without Stripe keys keep "Reserve"
  with "No charge today, send your dates and we confirm personally…"
  (`:1115-1117`) and get a "Request to book" form at checkout
  (`CheckoutFlow.tsx:589-747`). ≤1024: inline card in Availability and a
  bottom bar "$X / night" + "Check Availability" opening a full-screen date
  sheet (`:2094-2119`). Checkout: no site chrome, sticky "Back" · dark logo ·
  "Secure" (`app/checkout/page.tsx:76-118`); one page: contact, trip, special
  requests, survey, Stripe; 380px sticky summary, above at ≤1024.
  Confirmation: dark header, "Reservation Details" table, "Message Your
  Hosts", "Back to FLOHOM".
- **Leftovers**: four stay-card styles and two search bars; the property page
  builds its own calendar; breakpoints 1040, 1024, 920, 900, 860, 767, 680,
  560; social URLs differ between `lib/site-menu.ts:86-88` and the footer
  (`SiteChrome.tsx:512-514`); "Book Now" on /listings links to itself.

---

## Stay on 30a

`hgmwebteam/stay-on-30a` main `fbbb541` (2026-10-30). Next 16, React 19,
**Tailwind 4** with `@theme` tokens; everything under `src/`.

- **Components**: Shell `src/components/shell/` Header, MegaMenu, MobileMenu,
  Footer, nav-data, footer-data, AirdnaModal, OtaCompare, CartStack. Home
  `src/components/home/` Hero (HeroDesktop, HeroMobile), HeroSearch,
  MobileSearchSheet, StickySearchBar, BackgroundVideo, About, Collections,
  OurLocation, BeachTowns, LocalFavorites, Testimonials, Benefits,
  InstagramFeed, FinalCta, ThankYou, primitives, home.css. Listings
  `src/components/listings/` Explorer, ExplorerForm, PropertyGrid,
  PropertyCombobox, SearchPopover, SearchDialogs, TagPills, ResultsMap.
  Property `src/components/property/` HeroMosaic, MobileGallery, TitleBlock,
  AboutBlock, QuickTour, FeaturedAmenities, AvailabilityCalendar,
  WidgetCalendar, LocationMap, ThingsToKnow, Reviews, RelatedListings,
  BookingPanel, StickyBookingBar, BookDirectCard. Checkout
  `src/components/checkout/` CheckoutHeader, GuestDetailsForm, AddOns,
  CouponField, PetsStepper, CheckoutSurvey, ExpectedCharges, OrderSummary,
  PaymentSection, GuestyPayForm. Confirmation ConfirmationHero,
  ReservationOverview, JourneyTimeline, SupportCta, Recommendations. Popups
  `src/components/popups/`. **UI kit** `src/components/ui/` Button, Card,
  Carousel, Icon (sprite), Modal, Reveal, Section, GuestyPicture,
  ElfsightPlatform, EmbedFrame.
- **Pages**: booking path `/`, `/stays`, `/search-results`, `/property/[slug]`,
  `/checkout`, `/confirmation`; marketing about-us, contact-us, concierge,
  local-favorites, invest-on-30a, holiday-homes, 30a-wedding-venue, the-grove,
  blog; landing pages influencers, your-30a-quiz, your-30a-match,
  owners/s3-paradise-homes; legal pages; internal admin, manual, log.
- **Desktop header**: `src/components/shell/Header.tsx:198-569`, from
  `src/app/layout.tsx:141`. Fixed, `bg-[#161616]/80` with a white/20 rule
  (`:331`); never transparent; home has no top padding, so it floats over the
  hero video. 72px at rest, 56px after 24px (`:99`, `:390`); blur once
  scrolled; hides on scroll down past 100px (`:110`, `:261-274`); publishes
  `--header-offset`. Logo `h-10`, centred MegaMenu, 200px CTA slot. Nav
  (`nav-data.ts:133-171`): "Stays", "Things To Do" ("Concierge", "Local
  Favorites"), "About" ("About Us", "Contact Us", "Property Management"),
  "Holiday Collection", "Blog". Stays mega panel: full-width `bg-s1-25`, 8
  collection pill tabs, 3 property cards, "Claim $100 OFF", "View All
  Listings →" (`MegaMenu.tsx:224-346`). CTA "Book Now" to /stays, none on
  property, stays or search pages (`Header.tsx:148-180`).
- **Mobile header and menu**: `lg` = 1025px (`src/app/globals.css:293`). Bar
  52px, always blurred: hamburger, logo `h-8`, magnifier opening
  MobileSearchSheet; no CTA (`Header.tsx:388-566`). Menu: `ui/Modal` drawer
  from the left over 1000ms, max 395px, `bg-b1-950`
  (`MobileMenu.tsx:325-342`): close, logo, "QUICK MENU" 2-column grid,
  "BOOK YOUR STAYS" collection accordions with card rails, "View All
  Listings", "FOLLOW US", trust badge (`:191-535`). Bottom bars: home
  StickySearchBar below 768 (`StickySearchBar.tsx:180`); property
  StickyBookingBar below 1025.
- **Homepage section order** (`src/app/page.tsx`; hidden h1 at `:100`):
  1. Hero: HeroDesktop (`:102`, ≥768: video, logo lockup, script "Effortless
     Coastal Stays", search capsule, "Featured in" AirDNA) and HeroMobile
     (`:103`, <768: own video, "Start your search" pill). StickySearchBar at
     `:109`.
  2. About (`:110`): "Luxury Vacation Rentals along Florida's 30a", 544px video
     panel.
  3. Collections (`:111`): 9 tabs ending in "All Listings", sticky tab row.
  4. Our Location (`:112`): 5 icon bullets, turtle line art, SVG map.
  5. Beach towns (`:113`): scroll-snap carousel, 3/2/1 per view.
  6. Local favorites (`:114`): video and copy split.
  7. Testimonials (`:115`): video, "Airbnb Superhost" row, Elfsight.
  8. Benefits (`:116`): sunset video, "The Best Rates", "Premium Service",
     "Exclusive Offers".
  9. Instagram (`:117`): Elfsight.
  10. Final CTA (`:118`): "Plan Your Stay With Us Today!", collage band.
  11. Thank you (`:119`): letter with signature and seal; the footer wave
      laps into it.
- **Mobile differences**: 768 to 1024 mixes the mobile header with the desktop
  hero and no sticky dock (`Header.tsx:411`, `Hero.tsx:98`/`:156`); Collections
  renders twice, tabs + grid (`hidden md:block`, `Collections.tsx:537`) and
  pill row + 9 swipe rails (`md:hidden`, `:799`); Local Favorites copy above
  video below lg; Final CTA collage becomes a 50s marquee below md
  (`FinalCta.tsx:49-87`); type scale steps at ≤1024 and ≤767
  (`globals.css:315-340`).
- **Fonts**: `next/font/local` (`src/app/fonts.ts:40-87`, on `<html>` at
  `layout.tsx:86`): Canela 400 display, Proxima Nova 400/500/600 body,
  Blooming Heart 400 script; `--font-display`, `--font-body`, `--font-script`
  (`globals.css:208-210`). Cormorant Garamond Italic as a raw `@font-face` in
  `home.css:23-32`. **Per-page fonts**: checkout Montserrat
  (`checkout-fonts.ts:41`), confirmation Jost + Cormorant
  (`confirmation-fonts.ts:58-76`), quiz Jost, S3 Fraunces + Libre Franklin,
  influencer Parisienne: 9 families site-wide. The Canela file is a 74-glyph
  trial subset, so `& : ( ) $` fall back and 500/600 are synthetic
  (`fonts.ts:14-24`, `globals.css:37-39`).
- **Colour tokens** (`src/app/globals.css:42-295`, `@theme`): b1 teal 25
  #fbfcf8 to 975 #060f0e with 550 #327c72 (`:44-67`); s1 sand #fcfaf8 to
  #321a16 (`:70-82`); s2 rose (`:85-97`); nn neutrals (`:100-112`); ink
  #101708, moss #465b40, bronze #93613b, footer #2a3340, focus-ring #5da49a
  (`:129-164`); semantic heading b1-900, link b1-600, surface s1-25
  (`:192-200`). Radius xxs 2 to 4xl 24, pill 100px (`:238-247`); shadows
  (`:282-288`); containers 1120 and 720; breakpoints 480 / 768 / 1025 / 1200 /
  1440 (`:291-295`); no spacing tokens. Confirmation uses its own literal
  palette (`confirmation/ui.ts:27-40`).
- **Booking and checkout UI**: content `lg:w-[68%]`; booking rail `hidden
  lg:block lg:sticky`, 30%, card `rounded-2xl bg-nn-25 shadow-xl`: "Add dates
  for prices", CHECK IN / CHECK OUT / GUESTS, inline calendar, "Reserve",
  total and "Price details"; BookDirectCard below
  (`BookingPanel.tsx:20-41`, `:755-768`, `:1609`). Mobile: white
  StickyBookingBar with a b1-600 pill opening a slide-up sheet (max 420px);
  MobileGallery instead of HeroMosaic. Checkout: `.checkout-bare` hides the
  site chrome, sticky "Back" · wordmark · "Secure"
  (`CheckoutHeader.tsx:80-151`), "Checkout" in Montserrat, `1fr | 380px`:
  "Contact information", "Trip details", "Add to your stay", survey,
  "Payment" (the Guesty Pay iframe, `PaymentSection.tsx:169`), "Before you
  book"; summary first on phones. Confirmation: hero, overview, journey
  timeline, support, recommendations; site header stays.
- **Leftovers**: five listing-card builds (ui/Card, MegaCard, MobileCard,
  CompactCard, drawer cards); several container systems; three
  video-background components; stale comments on header heights
  (`Header.tsx:23`); hard-coded `#161616` header and `#f9f6f3` search; legacy
  tokens `link-legacy #ff3c00`, `wp-ink` (`globals.css:179`, `:185`);
  `.font-cormorant-italic` only loaded on the home page but used on About Us
  (`AirdnaRanking.tsx:52`).

---

## Shared vs drifted

**What every site shares (by copying, not by code)**

- **The homepage recipe.** Nearly every site runs the same sections in the
  same order; only the names and the extras differ:

  | Section | Saluda | Treetop | Paradise | Inspired | LRL | Hostaway tpl, Taberg, AwayFrames | Flohom | 30a |
  | --- | --- | --- | --- | --- | --- | --- | --- | --- |
  | Video hero + date/guest search pill | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
  | About / story + photo-video collage | 2 | 2 | 2 | 2 | 2 | 2 | 2 | 2 |
  | Stays or collections | 3 | 3 | 3 | 3 | 4 | 3 | 3 | 3 |
  | What we offer / amenities | 4 | | 4 | | 3 | | 5 | |
  | Where are we located? | 5 | 4 | 5 | 4 | 5 | 4 | 6 | 4 |
  | Local favorites | 6 | 5 | 7 | 5 | 6 | 5 | | 5, 6 |
  | Testimonials (Elfsight or own) | 7 | 6 | 8 | 6 | 7 | 6 | 7 | 7 |
  | Benefits of booking direct | 8 | 7 | 9 | 7 | 8 | 7 | | 8 |
  | Instagram (Elfsight) | 9 | 8 | 10 | 8 | | 8 | 9 | 9 |
  | "Plan Your Stay" + photo marquee | 10 | 9 | 11 | 9 | 9 | 9 | 10 | 10 |
  | Sign up & get $X off (GHL) | 11 | 10 | 12 | 10 | 10 | 10 | 11 | |
  | Founder "Thank you!" letter | 12 | 11 | 13 | 11 | 11 | 11 | 12 | 11 |

  Extras: Paradise a parallax band (6); Flohom ownership cards (4) and The
  Current articles (8); 30a beach towns (5). Aranya's mockup is the only home
  that breaks the recipe (hero, intro, cabins, band, amenities, gallery,
  location, contact).
- **The desktop header recipe**: logo left, three or four links centred,
  "Stays" opening a full-width "Featured Stays" mega menu of 3 or 4 stay
  cards plus a promo tile or footer ("$100 Off", "10% Off"), a phone circle
  and one "Book Now" / "Reserve Your Stay" pill on the right, hidden on
  property (and often listings) pages. A dark translucent bar with blur
  (alpha 0.4 to 0.85) on every site; LRL's is dark teal, and the Aranya
  mockup's inner pages use sand.
- **The mobile menu recipe**: a full-screen sheet (30a and Paradise: a left
  drawer) with close, logo, "Book Your Stays" cards, "View All Listings", a
  "Quick Menu" list, an offer button ("Claim 10% Off" / "Claim $100 Off") and
  the phone; scroll lock and Escape. Saluda, Treetop, Inspired, LRL, the
  Hostaway template, Taberg, Flohom and 30a all have it. The Aranya mockup
  uses a small `<details>` dropdown instead.
- **A sticky phone search dock** that appears once the hero search scrolls
  away: Saluda, Treetop, Paradise, Inspired, LRL, the Hostaway template,
  Taberg, 30a. Flohom has one that never shows.
- **The booking UI shape**: gallery band (`2fr 1fr 1fr` grid, a swipe
  carousel on phones); content column plus a 336 to 380px sticky widget;
  left-column order About this place, Quick Tour, What this place offers,
  Availability, Where you'll be, Things To Know; below about 1024px the rail
  hides and a fixed bar shows "$X / night" + "Check Availability", then the
  total + "Reserve"; checkout drops the site chrome for a "Back" · logo ·
  "Secure" bar over a form + 380px summary, summary first on phones;
  confirmation "Your stay" + "What happens next". Every live site has this
  shape, and the Aranya mockup copies it; the Guesty template has the property
  layout but a plain "← Back to {stay}" checkout instead of the bare header.
- **Token naming**: ramps `b1` / `s1` / `s2` / `nn` with 25 to 975 steps plus
  semantic aliases in the Guesty template, Saluda, Treetop, Inspired, the
  Hostaway family and 30a; LRL remaps those ramps onto its teal and gold;
  Flohom uses `--b-*` / `--s-*`; Paradise its own blue and warm ramps. Fonts as
  `--font-display` / `--font-body` (/ `--font-accent`) nearly everywhere.

**What has drifted**

- **No shared component code.** Even same-named files differ: SiteChrome
  44 to 620 non-blank lines, globals.css 525 to 5,007, CheckoutFlow 602 to
  1,326.
  Fixes and design changes land in one site and are not ported.
- **Templates fell behind.** The Guesty template has no front end at all;
  the Hostaway template has not moved since 2026-08-18 and still carries
  Taberg's photos, signature and Elfsight id.
- **Styling has four systems**: CSS variables plus inline `<style>` strings
  (Saluda, Treetop, Inspired, Hostaway template, Flohom), plain CSS files per
  component (Paradise), one very large globals.css (LRL), Tailwind 4
  (30a).
- **Phone breakpoints disagree**: 600, 640, 720, 767, 768, 860, 900, 959, 960,
  1023, 1024, 1025, 1040 all appear; the header switches at 767 (Treetop,
  Inspired burger), 959/960 (Saluda, Hostaway), 1023/1025 (Paradise, LRL,
  30a), 1040 (Flohom). Inspired shows both nav and burger at 601 to 767;
  Treetop shows both nav and sticky search at 768 to 959.
- **Light vs dark**: Guesty template, Saluda, Treetop, Inspired, Paradise
  dark; Hostaway template, Taberg, AwayFrames dark green
  (`app/globals.css:44`); LRL, Flohom (`app/globals.css:199`), 30a, Aranya
  light. Most dark sites switch checkout to a light island with its own
  tokens.
- **Fonts**: 9 different display/body pairings across the 12 front ends;
  loaders vary (next/font google, next/font local, Google `<link>`); 30a alone
  loads 9 families, one a trial subset.
- **Header behaviour**: sticky or fixed with no scroll change (Hostaway,
  Saluda), turns
  more opaque on scroll (Paradise, LRL), hides on scroll down (Treetop,
  Flohom, 30a, Aranya mockup), scrolls away (Inspired, LRL on phones), shrinks
  (30a, Aranya coming-soon).
- **Leftovers of other brands** are visible to guests in Inspired (Saluda
  address), the Guesty template (Saluda everywhere, literal
  `${BRAND.name}`), the Hostaway template (Taberg content) and Aranya's
  unlinked template pages; elsewhere they are comments.
- **Dead code**: 13 unrendered home components in LRL, `/home-1` in the
  Hostaway family, unused components in every repo, CSS for components that no
  longer exist.

## What a clean template front end should keep

My recommendation from the above, not a decision anyone has made. Booking and
checkout items are about the UI only; their engine goes to Leshan first.

**Keep, as the sites already agree**

1. The homepage recipe above as an ordered, per-site list of sections in one
   config file, each section switchable, with the extras (amenities, offers,
   parallax, articles) as optional sections.
2. One header: logo left, centred links, "Stays" mega menu with featured stays
   and a promo tile, phone and one CTA right, CTA hidden on property and
   listings pages. Pick one scroll behaviour (hide on scroll down, as Treetop,
   Flohom and 30a do).
3. One full-screen phone menu sheet with the shared contents (stays cards,
   View all, Quick Menu, offer button, phone), with scroll lock, focus trap
   and Escape, as Saluda and LRL implement it.
4. One phone search dock after the hero, and one search component for the
   hero, the dock and the listings page (LRL and Flohom each have two).
5. The booking UI shape above, unchanged in layout: gallery band, content +
   sticky widget, the left-column order, the phone bar, the bare checkout
   header with summary first on phones, the two confirmation cards.

**Make it config, not copies**

6. All brand values in one file (`site.config.ts` or `config/brand.ts`) and
   nowhere else: name, domain, address, phone, socials, offer amount and
   wording, GHL form id, Elfsight ids. Today the Hostaway template hard-codes
   its header, footer and metadata, and Taberg has no config file at all.
7. One token file with the shared naming: `b1` / `s1` / `s2` / `nn` ramps,
   semantic aliases (`--bg`, `--surface`, `--ink`, `--brand`, `--accent`,
   `--line`), `--font-display` / `--font-body` / `--font-accent`, one radius,
   type, spacing and shadow scale. A site changes values, never names. The
   checkout light island becomes a theme of the same tokens.
8. One set of breakpoints (for example 480 / 768 / 1024 / 1280) used by every
   component, and one header switch point.
9. Fonts through next/font only, two families plus at most one accent,
   licensed in full.

**Decide once**

10. One styling system. 30a's Tailwind 4 `@theme` with a small UI kit
    (`src/components/ui/`) is the most structured today; the rest would have to
    move off inline `<style>` strings.
11. Light or dark as the template default, with the other as a theme.
12. One card component for stays, used by the home, mega menu, phone menu,
    listings and "You May Also Like" (30a has five builds, Flohom four).

**Drop**

13. Brand strings in template files (Saluda in the Guesty template, Taberg in
    the Hostaway template), the literal `${BRAND.name}`, `/home-1`, unrendered
    components and CSS for removed sections.
14. Per-page font sets (30a's checkout, confirmation, quiz and landing pages).

**Keep it current**

15. Port front-end fixes back into the template the way `registry/ai-sites.md`
    asks for the engine; the Guesty template needs a real front end first,
    and Saluda's is the one the family already copies.

## Against the design playbook

`docs/design-playbook.md` has its three headings (Homepage structure, Luxury
feel, UI psychology) and no lessons under them yet, as of this commit. Where
this map feeds each:

- **Homepage structure**: the recipe table above; the per-site section lists.
- **Luxury feel**: fonts and colour tokens per site; dark glass headers;
  video heroes and collages; the type-scale and breakpoint drift.
- **UI psychology**: the offer mechanics every site repeats (mega-menu promo
  tile, "Claim 10% / $100 Off" buttons, sign-up band, "Book direct & save
  10–15% vs. Airbnb/VRBO" under the Reserve button, Superhost and review
  counts), the sticky search dock and the phone booking bar.
