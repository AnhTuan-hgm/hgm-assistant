# Flohom

Repo `Flohom LIVE` (`hgmwebteam/flohom`), read only at `origin/main` `3495214`
(2026-10-29); every file:line below is at that ref. The local checkout's `main`
is `552acca` (2026-10-08), 74 commits behind, and was not read. Live
https://flohom.com read 2026-10-30 (America/Toronto): the homepage saved earlier
that day, `/listings` and `/property/flohom-01` fetched at 23:14. Hostaway PMS,
its own Hostaway rebuild with one Stripe account per listing, Sanity CMS
(`registry/ai-sites.md`). Not checked: computed styles in a browser (no
Playwright), the Elfsight, GoHighLevel and Google Maps embeds, the lead popup,
the chat widget, and content pages beyond their hero and form inputs.

## Brand slot

| Token | This site | Source |
| --- | --- | --- |
| `--brand` ramp | teal / blue-grey, 13 steps as `--b-*`: `#F9FBFB` (25), `#5A7F80` (500), `#4D6A6D` (600), `#20292B` (950), `#001112` (975) | `app/globals.css:11-23` |
| `--secondary` ramp | sage as `--s-*`, `#FAFBF8` (25) to `#0A0C08` (975), plus three loose steps `--s-0` `#E1E8E9`, `--s-1` `#94C2C7`, `--s-2` `#688452` | `app/globals.css:26-41` |
| `--accent` | `#527173`, a hex between `--b-500` and `--b-600`: 5.29:1 under white, so it clears. The README's brand slot and `tokens.css:48` pick `--brand-600` (`#4D6A6D`, 5.84:1) for Flohom, which the code does not use (it is `--accent-hover`); the code comment's 5.06:1 for `#527173` is off (`--b-500` is 4.39:1). The header Book Now and the phone "Start your search" skip it for a `#6E8C8E` to `#567173` gradient: 3.62:1 at the top and 4.31:1 at the middle under white (4.15:1 under its `#F9FBFB` label), so both fail; `--accent` or `--b-600` would clear | `app/globals.css:71`, `components/SiteChrome.tsx:359`, `components/HeroSearch.tsx:551` |
| `--font-display` | Source Serif 4 (variable, `opsz` axis), fallback 'Source Serif Pro' | `app/layout.tsx:15-21`, `app/globals.css:97` |
| `--font-body` | Space Grotesk (variable; body copy uses weight 345) | `app/layout.tsx:24-28`, `app/page.tsx:412` |
| `--radius-button` | `full` | `app/globals.css:253` |
| `--radius-card` | `2xl` (16px) on stay cards; 18px on mega menu cards, 14px on phone rail cards | `components/FeaturedListings.tsx:329`, `components/StaysMegaMenu.tsx:233`, `components/FeaturedListings.tsx:289` |
| `--button-case`, `--button-tracking` | `none`, `normal` on `.btn`; but the header Book Now is uppercase at 0.08em, and "BOOK NOW" and "View ALL LISTINGS" are typed in capitals | `app/globals.css:251`, `components/SiteChrome.tsx:358`, `app/page.tsx:304`, `app/property/[slug]/page.tsx:292` |

## Token drift from tokens.css

| Area | tokens.css | This site | Source |
| --- | --- | --- | --- |
| Neutrals | `#FCFCFC` to `#0A0A0A` | identical | `app/globals.css:44-57` |
| Colour roles | `--bg`, `--bg-soft`, `--line-strong`, `--bg-deep`; `--ink-faint` = `--n-600` | `--paper`, `--paper-2`, `--line-2`, `--deep`; `--ink-faint` `#527374` (5.17:1 on white); every h1 to h5 in `--heading` `#3D4A4D` | `app/globals.css:60-87`, `:211` |
| Display names | `--display-xs` to `--display-2xl` | same values named `--text-2xl` to `--text-7xl` | `app/globals.css:109-114` |
| `xs` | 12 / 18 | 14 / 20, the same as `sm`: no 12px step | `app/globals.css:104-105` |
| Heading line height | each size's pair | one `1.25` for h1 to h5, weight 400 | `app/globals.css:206-213` |
| vw clamps | stepped pairs | section h2 `clamp(2rem, 4vw, 3rem)`; story h2 `clamp(2rem, 4.4vw, 2.625rem)` at 1.143; Plan h2 `clamp(2rem, 4.6vw, 3rem)`, on phones `clamp(18px, 5.6vw, 32px)`; content-page hero `clamp(2.25rem, 5.2vw, 3.75rem)` at 1.06, -0.03em | `app/page.tsx:401`, `:410`, `:531`, `:533`; `app/globals.css:486-487` |
| Homepage H1 | `--display-xl` | "A modern waterfront experience." in the body face, 26px / 1.46, 18px on phones; a logo image carries the hero | `app/page.tsx:128`, `:378`, `:586` |
| Below 12px | nothing under `--text-xs` | 9.92px footer badges (phones); 10px "Max" in the guest list; 11px results labels; 11.2px calendar weekdays, guest popover title, shared Featured In label; 11.52px vet badge, mega menu labels, article eyebrows | `components/SiteChrome.tsx:643`; `components/GuestList.tsx:79`; `app/listings/StaysExplorer.tsx:1146`, `:1454`; `components/RangeCalendar.tsx:390`; `components/HeroSearch.tsx:522`; `app/globals.css:519`, `:541`; `components/StaysMegaMenu.tsx:225`, `:244`, `:257`; `app/page.tsx:507` |
| Off-scale sizes | the scale only | nav 17px, home card name 21.6px, footer heads 21px, chips 14.4px, calendar days 13.12px | `components/SiteChrome.tsx:313`, `:587`; `components/FeaturedListings.tsx:376`; `app/page.tsx:495`; `components/RangeCalendar.tsx:393` |
| Tracking | -2% from display-md; one eyebrow value | `.eyebrow` none, then 0.286em on five homepage sections, 3px in The Current, 0.19em on the hero Featured In, 0.22em on content heroes | `app/globals.css:234`, `:475`; `app/page.tsx:466`, `:479`, `:384` |
| Off the 4px grid | 4px steps | `.btn` 13px 26px; nav pill 8px 15px; header CTA 12px 22px; hero fields 50px tall with 15px sides; card body 18px 20px; booking card 24px 26px; sections 110px and 111px | `app/globals.css:252`; `components/SiteChrome.tsx:314`, `:357`; `components/HeroSearch.tsx:460`; `components/FeaturedListings.tsx:367`; `app/property/[slug]/PropertyViewLive.tsx:2605`; `app/page.tsx:449`, `:471` |
| Section padding | 64 / 96 | `.section` `clamp(56px, 9vw, 120px)`, then set per section: story 160, listings 110 / 100, offers 110, The Current 100; 48 to 72 on phones | `app/globals.css:318`; `app/page.tsx:406`, `:433`, `:449`, `:478`, `:587-603` |
| Container | 1280px; 16px phones, 32px from 768 | 1120px; 20px phones, 32px from 768, 0 from 1200 | `app/globals.css:149-152`, `:176`, `:181` |
| Radius | the scale | scale defined, plus literal 14px, 18px and 24px | `components/FeaturedListings.tsx:289`; `components/StaysMegaMenu.tsx:233`; `components/HeroSearch.tsx:605` |
| Shadows | UUI v8 | the same seven, verbatim; stay cards and the hero pill use their own teal-tinted shadows | `app/globals.css:160-166`; `components/FeaturedListings.tsx:330`, `:333`; `components/HeroSearch.tsx:447` |
| Buttons | 40 and 48px, weight 600 | `.btn` weight 500, about 49px on a link (21px line + 26px padding + 2px border); `.btn--lg` 48px at 18px weight 400; header CTA 44px; hero Search 50px | `app/globals.css:250-252`, `:275`; `components/SiteChrome.tsx:357-358`; `components/HeroSearch.tsx:480` |
| Header height | 72, 64 on phones | 68 at every width | `app/globals.css:168` |
| Breakpoints | 768, 1024 | 560, 640, 680, 720, 767, 860, 900, 920, 980, 1023 / 1024, 1040 / 1041, 1200, 1440, 1680 in the files read | e.g. `components/HeroSearch.tsx:69`, `components/SiteChrome.tsx:456-460`, `app/page.tsx:570` |
| Phone small-text lift | xs and sm to 16px below 768 | none | `app/globals.css:104-105` |
| 16px inputs | below 1024 | every input rule found is 16px (results bar, checkout, promo, join-team, marina inquiry); no site-wide rule | `app/listings/StaysExplorer.tsx:1113`; `app/checkout/page.tsx:145`; `app/about/JoinTeamForm.tsx:130` |
| overflow-x | `clip` on html and body | `hidden` on body; `clip` only on some page wrappers | `app/globals.css:203`; `app/flownership/page.tsx:567` |
| Layers | 10, 20, 30, 40 | sticky bar 90, mega 95, header 100, menu sheet 130, popovers 1100, sheets 1200 | `components/MobileStickySearch.tsx:69`; `components/StaysMegaMenu.tsx:213`; `components/SiteChrome.tsx:298`, `:370`; `components/HeroSearch.tsx:490`, `:559` |
| Font loading | preload only the display face | both faces through `next/font` with the default preload | `app/layout.tsx:15-28` |

## Header

### Desktop

- Fixed. Logo image 156 by 36 on the left; nav centred: Stays (mega menu), FLOwnership, Marina and About (dropdowns), Invest, Shop. Pills 17px weight 500, 8px 15px, hover fill teal 90% (`components/SiteChrome.tsx:24-45`, `:305`, `:311-317`).
- Book Now on the right: 14px 600, uppercase, 0.08em, 12px 22px (44px tall), its own gradient (`:356-361`). Listing pages drop it (`app/property/[slug]/page.tsx:271`).
- Over the homepage hero it is dark glass (black 40%, 20px blur, white text); past 40px black 55% with a hairline. Other pages start solid. Scrolling down past 140px hides it (up 102% over 0.35s); scrolling up brings it back (`components/SiteChrome.tsx:74-75`, `:298-302`).
- Stays mega menu: opens on hover or focus, closes 120ms after the pointer leaves, on Esc (focus back to Stays), a click outside or a scroll (`components/StaysMegaMenu.tsx:92-141`). Full width under the header on a dark gradient: "Featured Stays", then four columns: three boats (flohom-13, 16, 17) as square photos with the name and "N Guests · N Bedrooms" laid over them, no price, and the "$100 Off" card that opens the lead popup; "View All Listings" below. Loading shows three pulsing squares (`:31`, `:158-203`, `:231-244`).
- Marina and About dropdowns open on `:hover` only and stay `visibility: hidden` otherwise (`components/SiteChrome.tsx:327-340`). A keyboard user on desktop cannot reach Placement Partnerships, The Current, Podcasts, Add-ons, Contact or FLO Partners from the header, and the footer lacks The Current, Podcasts, Add-ons and Contact (`:473-481`).

### Phone

- Below 1041px (not 1024): nav and Book Now hide; burger left, logo centred, search right, each 42 by 42; the header stays 68px (`components/SiteChrome.tsx:365`, `:458-466`). Search opens the search wizard on the homepage and `/listings` elsewhere (`:186-196`).
- Menu sheet: full screen, dark gradient, fades up 10px over 0.3s; page scroll locked, Esc, focus kept inside and returned to the burger (`:97-124`, `:369-381`). Close 48px, sticky, top left (`:382-390`). Logo; "Quick Menu", ten links in two columns, rows about 46px (`:220-232`, `:446-450`); "Book Your Stays": cities by count, the first open, each with count and chevron, its stays two across (square photo at 12px radius, badge, "FLOHOM 1 | Name", "from $X night", guests, beds, baths), photos loaded after the first open (`:57`, `:236-288`, `:410-424`). Then "View All Listings" (outline) and Book Now (`.btn--lg`, not sticky) (`:289-291`, `:453`).

## Homepage order

1. Hero: `HeroSlider` with one slide, video under flat black 26%, logo image, H1 tagline, `HeroSearch`, Featured In row (`app/page.tsx:123-151`; `components/HeroSlider.tsx:119`)
2. About, "Go With The FLO" (dark): copy and a photo collage with a video tile (`app/page.tsx:154-192`)
3. "View Our Listings": `FeaturedListings`, the whole fleet in pages of six with sticky city chips and Show More (`:195-202`; `components/FeaturedListings.tsx:209-215`)
4. "FLOHOM is more than a place to stay.": `HomeReposition`, the FLOwnership stack (`app/page.tsx:205`)
5. "Discover Adventure and Relaxation": five offer cards and an Add-ons card (`:208-226`)
6. "Where Are We Located?": `ClickToInteractMap` (`:229-240`)
7. "What Our Guests Are Saying": Elfsight reviews (`:243-251`)
8. "The Current": category chips and three Sanity articles (`:254-286`)
9. "Follow Us on Instagram": Elfsight feed (`:289-297`)
10. "Plan Your FLOHOM Experience!": BOOK NOW and `PlanCarousel` (`:300-310`)
11. "Sign Up & Get $100 OFF": GoHighLevel `LeadConnectorForm` (`:313-322`)
12. "Thank you!": the founders' note, signature and team photo (`:325-351`)
13. `SiteFooter` and `MobileStickySearch` (`:353-354`)

Live (https://flohom.com, read 2026-10-30): matches, the same headings in this order.

Against the README's 13 steps: Benefits of booking direct (step 8) is missing,
though its three cards are written as `BENEFITS` and never rendered
(`app/page.tsx:47-51`). The FLOwnership block is extra, between Stays and
Offers. Reviews come before The Current, the reverse of steps 6 and 7. The stays
step pages through the whole fleet with Show More and has no "View all stays"
link. The rest is in order.

## Results page

`/listings`: `app/listings/page.tsx` renders `app/listings/StaysExplorer.tsx` and `PropertyMap.tsx`, with the header solid and no footer (`page.tsx:48-58`).

- Desktop from 1024px: split under the header at `100dvh`; the left half (`--b-25`) scrolls on its own, the right half is a Leaflet map (`StaysExplorer.tsx:1083-1092`, `:1239`, `:1416-1419`).
- Left, top to bottom: "Find Your Stay" (display face 600, 24 to 27px by vw); the bar: Where (typed; offers cities and boat names, a boat goes straight to its page), Dates, Guests (30px stepper), sort as an unlabelled 44px dark icon, Search (`--accent`); city chips with live counts and Start Over at the row's end; cards two across, three from 1680px (`:685-832`, `:1096`, `:1155-1180`, `:1246-1249`). Sort: Featured, Price low to high, high to low, Most Guests (`:66-71`). No count line (removed, `:809-810`); no filters beyond these.
- Card: 9:7 photo track with glass arrows and 24px dot targets, name in the body face 18px 500, "Starting at $X night" or "$X total · N nights" with dates, a rule, city and icon facts; the trip rides in the link (`:180-241`, `:1293-1364`).
- Map: price pins (13px 700 pills) tied to card hover, clusters, recenter, fullscreen and zoom top left, "Search as I move map"; pins are `keyboard: false` (`PropertyMap.tsx:95-116`, `:185`, `:207`, `:238`, `:425-447`).
- States: four skeleton cards, kept cards while dates or guests re-quote (`StaysExplorer.tsx:834-846`); error "We couldn't load listings right now." and Retry (`:847-852`); empty with a headline that says why and ways out (Show homes for N guests, Try other dates, Clear all filters) (`:853-904`).
- Below 1024px: one column, map not mounted, chip row sticky under the header, a dark floating "Refine" pill after two screens of scroll opens a bottom sheet (`:393`, `:993-1001`, `:1187-1192`, `:1422-1493`). Below 640px: city rails at 2.18 cards per view (max 210px, square photo) before a search, city sections two across with Show More after one (`:908-956`, `:1259-1285`, `:1398`). Bug: the section heading style targets `h3` (`:1263`) but the markup is `h2` (`:939`), so it falls back to the global heading style.

## Listing page

`/property/[slug]`: `app/property/[slug]/page.tsx` renders `PropertyViewLive.tsx`.

- Order: gallery; then `1fr` and 360px, 40px apart. Left: title block ("Houseboat in City, ST" at 12.48px tracked; h1 in the body face, 24 to 28px 500; guests, beds, baths), About this place, Quick Tour (video and a rotating photo), What this place offers (seven, then a modal), Availability (price calendar), Where you'll be (OpenStreetMap, click to arm), Things To Know (check-in and check-out facts, then Cancellation open, House rules, Safety & property, Neighborhood highlights, Plan your stay), Reviews. Right: the booking card. Then "You May Also Like" (compact cards on a dark video band) and the footer (`PropertyViewLive.tsx:1602-2090`, `:2257-2270`; `page.tsx:285-303`). Section titles are the body face, 22 / 30, 500 (`:2265`). Live flohom-01: the same headings; no Reviews in the server HTML (shown only with a rating or review, `:1992`; a client-side load was not checked).
- Gallery: `2fr 1fr 1fr` over two rows, 2:1, 16px radius, 8px gaps, "Show all photos" on dark glass (`:2331-2349`). Phones: full-bleed 1:1.1 carousel, 34px arrows, a count pill; the title block becomes a `--b-25` sheet pulled 22px over the photo with 24px top corners (`:2273-2283`, `:2941-2950`).
- Photo tour: a `div role="dialog"`, not `<dialog>`; Back bar, two columns with every fifth photo wide; viewer black 95%, up to 1100px by 85vh, 46px arrows (`:504`, `:532`, `:2356-2386`).
- Booking card (describe only): sticky at header + 20px, 24px 26px padding, `--shadow-xl`; "Add dates for prices", Check-in and Check-out over Guests (30px stepper), calendar inside the card; the button says Reserve before dates and opens the calendar; "…" while pricing; green or red banners with the PMS reason; promo; "Best rate guaranteed" (`:935-1117`, `:2603-2731`).
- Book bar (up to 1024px): white with the safe area; "$X / night" and Check Availability (a full-screen date sheet), or the total and Reserve; hides while the sheet is open and at You May Also Like; no pricing state (`:2094-2113`, `:2918-2929`). An in-page summary card with steppers, promo and Reserve sits under Availability (`:2879-2916`).
- Reviews: 20px stars, score 35.2px, "Overall Rating · N reviews", 44px arrows; two cards per view, 86% on phones; cards 20px radius, 24px padding, 220px minimum, 38px initial, six lines (`:1992-2074`, `:2806-2853`, `:2955`).

## Checkout page

Reference only (booking and money flow). `/checkout`: `app/checkout/page.tsx` and `components/CheckoutFlow.tsx`.

- Own sticky white bar, 64px: Back, logo centred, lock and "Secure" (`page.tsx:77-95`, `:109-118`).
- Form and a 380px summary 72px apart, the summary sticky at 96px; one column up to 1024px with the summary first (`:122-124`, `:305-309`).
- One page: Contact information, Trip details, Special requests, an optional "How did you hear about us?" pill survey, Payment details (Stripe, that listing's key), cancellation policy, Pay (`CheckoutFlow.tsx:299`, `:312`, `:332`, `:347-353`, `:420`). A listing without Stripe keys gets Request to book (`:589-747`).
- Summary: 66px photo, eyebrow, name, place; Check-in, Check-out, Guests strip; price lines with a bold total; payment schedule; promo (`page.tsx:239-288`).
- States: skeletons, "Dates no longer available", "Something went wrong", "Request received" (`page.tsx:291-294`; `CheckoutFlow.tsx:667`, `:1012`, `:1020`).
- Confirmation (`app/confirmation/page.tsx`): dark bar, centred title, a 560px Reservation Details table, pending note, "We're here, anytime." and Message Your Hosts (`:147-197`, `:224`).

## Against stays.md

| Component | Result | What differs |
| --- | --- | --- |
| Search pill | Partly | 750px, not 800; ring black 10% with 8px blur and its own shadow; fields are an icon and one line, no label above, placeholder the same `#333` as a value; places multi-select with Nearby, no counts (`HeroSearch.tsx:252-274`, `:443-473`) |
| Range calendar | Partly | as stays.md lists (34px days, 13.12px, 11.2px weekdays, `#20292B` ends, no today, no Clear); also a five-chip month window, not twelve, and no arrow keys, only Esc (`RangeCalendar.tsx:222-226`, `:312-322`) |
| Guest picker | Miss | number list in the hero (40px rows), 30px steppers on results and listing; one count (`GuestList.tsx:68`) |
| Phone sticky search | Partly | a dark bar below 860px, not 1024; button is the gradient, says "Start your search", no trip; show and hide rules and `inert` as stays.md (`MobileStickySearch.tsx:23-53`, `:67-92`) |
| Desktop header and mega menu | Partly | as stays.md lists; also the scroll threshold is 40px, mega cards are square with text on the photo and no price, and Marina and About children are unreachable by keyboard |
| Phone header and menu sheet | Partly | switches at 1041px; 42px buttons; dark sheet; Book Now not sticky; order kept |
| Listing card | Partly | 9:7; name in the body face, 18 or 21.6px, 500; own shadows; two links (photo link out of the tab order) (`StaysExplorer.tsx:188`) |
| Search results page | Partly | as stays.md lists; also a typed Where with boat names, 11px and 13px labels, and mobile section headings unstyled |
| Listing page | Partly | adds Quick Tour; Things To Know before Reviews; title and section titles in the body face (28px, 22px) |
| Booking card | Partly | "…" while pricing; Reserve before dates; banners `#E9F3E4` / `#FBE3E3`; 11.52px labels |
| Book bar | Partly | up to 1024px; no Pricing state; button 15.2px |
| Photo tour | Partly | `div role="dialog"`; 46px viewer arrows |
| Checkout | Match | layout as stays.md; plus the survey and Request to book |
| Confirmation | Match | as stays.md |

## Phone differences

- Below 1041px the phone header and menu sheet; below 1024px no mega menu, no results map, the Refine pill, and on listings the book bar instead of the card.
- Below 920px homepage story, newsletter and founders go to one column, offers and The Current two across (`app/page.tsx:570-579`). Below 860px the hero pill becomes "Start your search" (56px) and the sticky search bar appears.
- Below 768px: 20px gutters, sections 48 to 72px (listings keeps 110px on top), entrance reveals off, hero H1 18px, a phone hero video (`app/page.tsx:580-605`; `app/globals.css:345-349`).
- Below 680px homepage stays become city accordions with rails; below 560px offers are two across, The Current an 82% rail, footer badges 9.92px.

Against the nine rules: meets 3 (16px inputs). Partly: 5 (safe area and
`viewportFit: "cover"` in `app/layout.tsx:56`, but no `scroll-padding-bottom`
anywhere and the bar starts at 860px), 7 (rails show 2.18 cards, not one and an
edge), 8 (off under reduced motion; on phones the hero logo and tagline still
animate, `app/page.tsx:377-378`, and results cards settle in,
`StaysExplorer.tsx:1288`). Breaks: 1 (20px sides, sections 48 to 110px), 2 (no
lift), 4 (hero H1 18px body face; section h2 at least 32px by clamp; Plan h2 down
to 18px), 6 (42px header buttons, 40px wizard close, 34px calendar arrows, 30px
steppers; section CTAs are 48px), 9 (`overflow-x: hidden` on body).

## What to fix

### Front end (a fix card on this site)

1. Header dropdowns open on click and keyboard focus as well as hover (`:focus-within` and a toggle), so Contact and The Current are reachable (`components/SiteChrome.tsx:159-172`, `:340`). stays.md: every menu opens on click.
2. One primary button: header Book Now, "Start your search" (hero and sticky bar) and the Plan band move to `--accent` fill, sentence case, no tracking; the gradient fails AA at 4.31:1 (`components/SiteChrome.tsx:356-364`, `components/HeroSearch.tsx:547-554`, `components/MobileStickySearch.tsx:85-92`, `app/page.tsx:304`). README Do.
3. Style the phone results headings: change `.stx3__mres-head h3` to `h2` (`app/listings/StaysExplorer.tsx:1263`).
4. Nothing below 12px: footer badges, guest list Max, calendar weekdays, guest popover title, mega labels, Featured In, vet badge, results labels to `--text-xs` (lines in the token table).
5. Restore the scale: `--text-xs` 12 / 18 and the phone lift (`app/globals.css:104`; `tokens.css:193-199`).
6. Tap targets to 44px: burger and search (`components/SiteChrome.tsx:365`, `:458`), wizard and sheet closes (`components/HeroSearch.tsx:574`, `:599`), calendar arrows (`components/RangeCalendar.tsx:380`), results stepper (`app/listings/StaysExplorer.tsx:1156`). Phone rule 6.
7. Headings step between display pairs instead of vw clamps with one 1.25 line height (`app/page.tsx:401`, `:410`, `:531`, `:533`, `:547`, `:558`; `app/globals.css:209`, `:486`); listing title and section titles outside the booking card to the display face (`PropertyViewLive.tsx:2265`, `:2269`).
8. Sections to `--section-y` and the gutter to 16px (`app/globals.css:152`, `:318`; `app/page.tsx:406-603`); hero H1 on phones no smaller than `--display-sm`.
9. `overflow-x: clip` on html and body, and `scroll-padding-bottom` for the sticky bar (`app/globals.css:187-204`). Phone rules 5 and 9.
10. Homepage: render the written Benefits band and put The Current before the reviews, with the client's yes (`app/page.tsx:47-51`, `:243-286`).

### Goes to AnhTuan and Leshan

- Booking card: a skeleton and disabled button instead of "…", "Check availability" instead of Reserve before dates, 44px steppers, `--text-xs` labels, `--success` and `--error` banners (`PropertyViewLive.tsx:944`, `:1109`, `:2632`, `:2639`, `:2671-2677`).
- Price calendar and date sheet: `--accent` for picked days, 12px weekdays and legend, 44px steppers (`PropertyViewLive.tsx:2541`, `:2565`, `:2583`, `:2467`, `:2885`).
- Book bar: a Pricing state and a 48px button (`PropertyViewLive.tsx:2094-2113`, `:2926-2929`).
- Guest picker rows (adults, children, infants, pets) in search and the card: they change what is sent to availability and the quote.
- Checkout: 11.2px summary labels, 36px survey pills on desktop (`app/checkout/page.tsx:162`, `:242`, `:246`).
