# Stay layer

Untitled UI is the base of the AI sites design system (`README.md`), and it
has no parts for a stay site: nothing to search dates, pick guests, compare
stays on a map or choose one. This file adds them, on the same tokens. Each
component has its parts, states, desktop and phone behaviour, its deep
version, and the tokens it uses. `components.html` beside this shows every
one on the light and the deep surface, at desktop and at 390px, live, with
WCAG AA measured on both; open it in a browser from this folder.

Front end only (AnhTuan, 2026-10-30): HTML, CSS and the little script that
makes them move. Nothing here calls a PMS, prices a stay, books or pays.
Whoever builds a site (Lucas and his team) wires these parts to that site's
PMS (Guesty, Hostaway or another) when they build it.

## Booking and money flow

Checkout and confirmation are here as reference only: the layout a new site's
mockup follows. On a live client site, the booking card, checkout, payment,
pricing, availability and the booking engine are the client's booking and
money flow. Restyling or rewiring them there goes to AnhTuan, who takes it to
Leshan; never through this system or a fix card (`CLAUDE.md`, Write policy).
The search pill, calendar, guest picker, cards and results only send a guest
to a stay with their dates and guests; adopting them on a live site still
starts with that question, because they feed availability. The weddings and
events page's inquiry form is a lead, not a booking: it posts to the site's
lead route and nothing else (that section, "Inquiry form").

## Sources and as-of

Read 2026-10-30 (evening, America/Toronto):

- Flohom LIVE, `origin/main` at `3495214` (2026-10-29; the local checkout was
  74 commits behind, so every file was read from `origin/main`):
  `components/HeroSearch.tsx`, `RangeCalendar.tsx`, `GuestList.tsx`,
  `MobileStickySearch.tsx`, `SiteChrome.tsx`, `StaysMegaMenu.tsx`,
  `FeaturedListings.tsx`, `app/listings/StaysExplorer.tsx` and
  `PropertyMap.tsx`, `app/property/[slug]/PropertyViewLive.tsx`,
  `components/CheckoutFlow.tsx`, `app/confirmation/page.tsx`.
- Aranya mockup, `Aranya-Stays` `main` at `991b77c`: `public/mockup/search.html`,
  `mockup.js` (the calendar, the trip in the address, the card photos,
  the lightbox), `mockup.css`, `cabin.html` (gallery, booking card, dock).
- Motion and Reduced lines: hiddengem.media/animation and its `brand.css`
  (README, "Sources and as-of"); where they say nothing, Flohom's component
  styles as above and the Aranya mockup's `mockup.css` and `mockup.js` on
  `fix/aranya-motion` (uncommitted), moved onto the scale.
- Live pages were not measured. Values below are what the code sets.
- The weddings and events page: three live pages read 2026-11-02, listed in
  that section. Its values are the system's own, set on the tokens here.

Where Flohom and Aranya differ, or where Flohom's value is off the shared
scale, the system takes one rule and says so under "From the sources".

## Shared rules

- Breakpoints: phone below 768px, tablet 768 to 1023px, desktop from 1024px.
  Flohom switches at 860, 1023, 1040 and 1041 in different files; one set
  replaces them.
- Every popover becomes a sheet on phones: full screen for the calendar, the
  search sheet, filters and the menu; a bottom sheet for guests.
- A popover closes on Esc (focus back to its field), a click outside, or its
  own Done; a sheet closes on its close button, Done or Esc. Sheets lock the
  page's scroll and keep Tab inside.
- The trip travels in the address: `?checkin=YYYY-MM-DD&checkout=YYYY-MM-DD&guests=N`
  (Flohom's names), plus `location`, `sort` and filters on the results page.
  Every link from search to a stay to checkout carries it. Aranya's mockup
  uses `in`, `out`, `guests`; a site uses Flohom's.
- Prices: "From $289 / night" without dates, "$1,437 total · 4 nights" with
  them. The total is the PMS quote, never a sum the page makes up.
- Photos are real `<img>` with `alt`; the cards and gallery here use
  gradients only because the hub has no photos.
- Motion: README, "Motion": the tokens, the rules and what moves. Photos and
  card rows move; words, prices and sections never do. Hover is
  `--dur-240` on `--ease-state`; a popover or sheet opens in `--dur-320` on
  `--ease-enter` and closes with a fade in `--dur-160` on `--ease-state`; no
  entrances on phones. Each part below has a Motion line and a Reduced line
  (its `prefers-reduced-motion: reduce`): the movement goes, the end state
  stays, hovers stay. No booking control ever waits for an animation.
- Surfaces: every part works light and inside `data-surface="deep"` (README,
  "Deep surfaces") because it uses roles only. Raised parts (cards,
  popovers, dialogs, the booking card) sit on `--card`, text inputs on
  `--input-bg` and `--input-line`, and every keyboard ring is `--focus-ring`.
  What sits on a photo (the frosted ring, glass arrows, dots, counters, the
  viewer) is the same on both. Each part's "Deep" line says what turns.

## Tokens it adds

In `tokens.css`, "Stay layer". Everything else is the README's.

| Token | Value | Deep | Use |
| --- | --- | --- | --- |
| `--header-h` | 72px, 64px on phones | same | header height; sticky parts sit under it |
| `--field-h` | 56px | same | pill fields, Start your search, booking card fields |
| `--bar-pad` | 12px | same | phone sticky search and book bar, plus the safe area |
| `--range-band` | `--brand-100` | `--brand-700` | the nights between check-in and check-out |
| `--scrim` | black 40% | same | arrows and counters on photos, behind a bottom sheet |
| `--skeleton` | `--bg-inset` | the deep `--bg-inset` | loading shapes |
| `--success`, `--success-bg` | UUI success 700 / 50 | UUI success 400 / 950 | "Available for your dates" |
| `--error`, `--error-bg` | UUI error 700 / 50 | UUI error 400 / 950 | not available, couldn't load |
| `--z-bar`, `--z-header`, `--z-popover`, `--z-sheet` | 10, 20, 30, 40 | same | layers, low to high |

The success and error hexes are Untitled UI's published palette, light and
dark; no repo read here carries them, so check them against the UUI file when
it is to hand.

## Search pill

The search over the homepage hero.

- **Parts.** A frosted ring (8px padding, white 16% with a 12px blur,
  `--shadow-xl`) round a white row (4px padding, full radius). In it: Where
  (place icon, "Anywhere" or the place, or "3 places"), Dates ("Add dates",
  "Nov 13 to …", "Nov 13 to 17"), Guests ("2 guests, 1 pet"), and Search
  (primary, large, `--field-h` tall). Fields are buttons: a
  `--text-xs` 600 label in `--ink-soft` over the value at `--text-md` 500;
  an empty value is `--ink-faint`. Hairline dividers 24px high in
  `--line-strong`. Where takes 1.35 of the width, the others 1.
- **States.** Rest; field hover (`--bg-soft`); field open (white with
  `--shadow-md`, the row behind turns `--bg-inset`, dividers hide); filled;
  focus ring.
- **Desktop.** One row, max 800px wide. Where opens the place list (320px,
  a checkbox per place with its count, Anywhere on top; several places at
  once). Dates opens the range calendar centred under the pill. Guests opens
  the guest picker under its field, right-aligned. A popover opens upward
  when there is no room below (Flohom needs 470px for dates, 340 for guests).
- **Phone.** The row is replaced by one "Start your search" button, primary,
  full width, `--field-h`. It opens the search sheet: `--bg-soft` behind three
  white cards (`--radius-3xl`, `--shadow-md`): Where (the place list), When
  (one month with month chips) and Who (the guest steppers); along the
  bottom Clear all and Search.
- **Single-property sites** (Aranya) drop Where.
- **Search** opens the results page with the trip in the address.
- **Deep.** The frosted ring is the same over the photo. The row turns the
  deep `--bg` with `--ink` values and `--ink-faint` empties; a hovered field
  goes darker (`--bg-soft`), an open one stays `--bg` on a `--bg-inset` row;
  Search and Start your search are the deep primary. The search sheet is
  `--bg-soft` behind `--card` cards.
- **Motion.** The pill itself never moves: it is in place at first paint and
  takes taps from the first frame. A field's hover tint fades in at
  `--dur-240` on `--ease-state`. The place list, calendar and guests are
  popovers: 8px away from the pill as they fade in, `--dur-320` on
  `--ease-enter`; out with a fade, `--dur-160` on `--ease-state`. The search
  sheet on phones rises 12px as it fades in over `--dur-320`. Search acts on
  the press.
- **Reduced.** Popovers and the sheet open and close at once, in place; the
  hover tint stays.
- **Tokens.** `--field-h`, `--radius-full`, `--shadow-xl`, `--shadow-md`,
  `--bg`, `--bg-soft`, `--bg-inset`, `--card`, `--line-strong`, `--ink-soft`,
  `--ink-faint`, `--accent`, `--radius-3xl`.

## Range calendar

- **Parts.** Prev and next (40px round, outline) at the top corners, month
  titles (`--text-md` 600), weekday letters (`--text-xs` 500, `--ink-faint`),
  day buttons 40px round (48px on phones) at `--text-sm` 500, a footer line
  with the hint ("Pick your check-in", "Pick your check-out · 2-night
  minimum", "Nov 13 to Nov 17 · 4 nights") and Clear dates.
- **Day states.** Today (a 4px dot under the number); hover (`--bg-inset`);
  past (`--ink-faint` at 55%, can't be picked); booked (the same, struck
  through); under the minimum stay or past the next booked night, once a
  check-in is picked (faint, can't be picked); check-in and check-out
  (`--accent` circle, `--accent-ink`, 600); nights between (`--range-band`,
  half bands on the end days).
- **Picking.** First tap check-in, second check-out; a day on or before
  check-in starts again. A check-out can fall on a booked day's morning, not
  past it. The popover closes once both are in; a sheet waits for Done.
- **Keys.** Arrows a day or a week, Home and End the week's ends, Page Up and
  Down a month, Esc closes. The grid is a `role="grid"` table; each day's
  label is its full date plus check-in, check-out, booked or "under the
  minimum".
- **Desktop.** Two months side by side, 280px each, 48px apart; a popover at
  `--radius-2xl` with `--shadow-lg` and a `--line` border.
- **Phone.** A full-screen sheet: "Add dates" and a 44px close at the top,
  a row of month chips (twelve months, the shown one filled `--ink`), one
  month, and a sticky footer with the hint, Clear dates and Done (primary,
  large). A sideways swipe of 50px changes the month (Flohom).
- **In the booking card** it opens inside the card, one month, with Done.
- **Price calendar** (Flohom's listing Availability block): the same grid
  with each night's rate under the date ("$330", "1.2k"); booked and past
  days struck through. Not in `components.html` yet.
- **Deep.** The popover and the phone sheet are `--card` with a `--line`
  border. Check-in and check-out are light circles with dark numbers (the
  deep `--accent` under `--accent-ink`), the nights between are
  `--brand-700`, a hovered day `--bg-inset`; booked and past days stay
  `--ink-faint` at 55%, struck through. The chosen month chip is light
  (`--ink`) with a dark label.
- **Motion.** The popover drops 8px from its field as it fades in (rises,
  when it opens upward), `--dur-320` on `--ease-enter`; the phone sheet rises
  12px as it fades in over `--dur-320`. Both fade out in `--dur-160` on
  `--ease-state`. A day's hover tint fades at `--dur-100` (colour only); a
  picked day and the nights between fill at once. A new month swaps in at
  once: nothing slides.
- **Reduced.** The popover and the sheet open and close at once; the day's
  tint stays.
- **Tokens.** `--accent`, `--accent-ink`, `--range-band`, `--bg-inset`,
  `--card`, `--ink-faint`, `--line`, `--radius-2xl`, `--radius-full`,
  `--shadow-lg`.

## Guest picker

- **Parts.** One row per kind: name (600) and its note (`--text-sm`,
  `--ink-soft`), then a stepper: minus, the count (600, tabular figures),
  plus; 40px round outline buttons (44px on phones). Rows: Adults (13 and
  over, at least 1), Children (2 to 12), Infants (under 2), Pets. A note
  under them: "This stay fits 6 guests. Infants don't count." Done.
- **Limits.** Adults plus children stop at the stay's (or, in search, the
  largest stay's) guest limit; infants and pets have their own caps. A
  button at its limit is disabled at 40%.
- **Rows a site keeps.** Only those its PMS and house rules take. One row,
  "Guests", 1 to the limit, is the least, and is what Flohom has everywhere.
- **Summary text.** "2 guests", "3 guests, 1 infant, 1 pet".
- **Desktop.** A 360px popover under the field (`--radius-2xl`,
  `--shadow-lg`), rows 72px tall.
- **Phone.** A bottom sheet: `--radius-3xl` top corners, `--shadow-2xl`,
  `--scrim` behind, a "Guests" title with a close, Done full width.
- **Deep.** The popover and the bottom sheet are `--card` over the same
  `--scrim`; the steppers are deep `--bg` circles with a white 24% outline,
  disabled at 40% as on light; Done is the deep primary.
- **Motion.** On desktop a popover, as the calendar. On phones the bottom
  sheet slides up from below its edge over `--dur-320` on `--ease-enter`
  while the scrim fades in, and fades out in `--dur-160` on `--ease-state`.
  Counts and limits change at once.
- **Reduced.** The popover and the bottom sheet, scrim included, open and
  close at once.
- **Tokens.** `--card`, `--line`, `--line-strong`, `--ink-soft`,
  `--radius-2xl`, `--radius-3xl`, `--shadow-lg`, `--shadow-2xl`, `--scrim`.

## Phone sticky search

- **Parts.** A bar fixed to the bottom: `--bg`, a `--line` top border and a
  soft shadow upward, `--bar-pad` above and below plus
  `env(safe-area-inset-bottom)`, and one primary button at `--field-h`
  showing the trip ("Anywhere · Add dates · 2 guests").
- **When it shows.** Homepage, phones and tablets (below 1024px), once the
  hero's pill has scrolled away; gone again while the pill or the stays
  section is on screen, and before the footer. It is `inert` while hidden
  (Flohom).
- **Tap.** Opens the same search sheet as the pill.
- **Page.** `html` gets `scroll-padding-bottom` of the bar's height plus
  16px (README phone rule 5); `viewport-fit=cover` for the safe area.
- **Deep.** The bar is the deep `--bg` with a white 14% top rule; its
  upward shadow barely shows and the rule does the work. The button is the
  deep primary.
- **Motion.** Slides up from below once the pill has gone, `--dur-320` on
  `--ease-enter`; down when the pill or the stays come back, `--dur-160` on
  `--ease-state`, `inert` from the moment it starts to leave. It moves on
  phones: it answers the scroll, it is not an entrance.
- **Reduced.** Shows and hides at once, in the same places.
- **Tokens.** `--bar-pad`, `--field-h`, `--z-bar`, `--bg`, `--line`.

## Desktop header with the stays mega menu

- **Parts.** Logo; nav centred (`--text-sm` 500, 40px tall, 12px sides,
  `--radius-md`; hover a light tint of the text colour); Book now (primary,
  `--button-h-md`) on the right. Stays is a button with a chevron. Listing
  pages drop Book now: the booking card is the action there.
- **States.** Over a hero: transparent with white text. Scrolled past 8px:
  `--bg`, `--ink`, `--shadow-sm` (or `--bg-deep` on a dark-headed site).
  Scrolling down past 140px hides it; scrolling up brings it back. While the
  mega menu is open it is solid and stays.
- **Mega menu.** Opens on click of Stays, or on hover, and closes 120ms after
  the pointer leaves, on Esc (focus back to Stays), a click outside, a scroll
  or a link. Full width under the header: `--bg`, a `--line` top rule,
  `--shadow-lg`, 32px top padding. Left, 200px: "Stays by place", each place
  with its count, then "View all stays". Right, four columns: three featured
  stays (4:3 photo at `--radius-xl`, name 600, guests and bedrooms, "From
  $X / night") and the direct-booking offer card (`--bg-deep`, the offer at
  `--display-sm`, "Claim your offer" opens the lead popup).
- **Loading.** Three pulsing photo blocks.
- **Deep.** Over a hero it is the same. Scrolled, and with the mega menu
  open, it is the deep `--bg` with `--ink` text and a `--line` rule; place
  counts in `--ink-faint`; Book now is the deep primary. The offer card
  stays a darker piece (`--bg-deep`, the deep 975) with white text.
- **Motion.** Turning solid past 8px, its background, colour, border and
  shadow cross-fade at `--dur-240` on `--ease-state`. Hiding, it slides up
  100% in `--dur-160` on `--ease-state`; coming back, down in `--dur-320` on
  `--ease-enter`; moves under 6px are ignored. The mega menu drops 8px as it
  fades in, `--dur-320` on `--ease-enter`, and fades out in `--dur-160`; the
  Stays chevron turns at `--dur-240`. Its stay photos arrive as every photo
  does (README, Motion); its loading blocks pulse.
- **Reduced.** The solid cross-fade and the chevron stay. The header hides
  and comes back at once, the mega menu opens and closes at once, the
  photos show at once, the loading blocks hold still.
- **Tokens.** `--header-h`, `--z-header`, `--z-popover`, `--bg`, `--bg-deep`,
  `--on-deep`, `--ink`, `--line`, `--shadow-sm`, `--shadow-lg`, `--radius-md`,
  `--radius-xl`, `--accent`.

## Phone header with the menu sheet

- **Parts.** Below 1024px: menu on the left, logo centred, search on the
  right, each 44px, the header `--header-h` (64px on phones). Search opens
  the search sheet on the homepage and the results page elsewhere.
- **Sheet.** Full screen, `--bg`. Top: close (44px, where the menu button
  was) and the logo. Then "Quick menu", the links in two columns, 48px rows
  with a `--line` under each. Then "Book your stay": the places as folding
  rows (name 600, "3 stays", chevron; the first open), each with its stays
  two across: square photo at `--radius-xl`, a badge ("Guest favorite",
  "New"), name 600, "From $289 / night", "4 guests · 2 beds · 1 bath". Then
  "View all stays" (secondary, large). Along the bottom, sticky: Book now
  (primary, large, full width) over the safe area.
- **Behaviour.** Esc, close or any link closes it; Tab stays inside; the page
  doesn't scroll behind; focus goes back to the menu button. Stay photos load
  only once the sheet first opens (Flohom).
- **Deep.** The sheet is the deep `--bg` with white 14% rules; the badges on
  the stay photos turn dark (`--bg` with `--ink`); Book now is the deep
  primary, View all stays the deep secondary.
- **Motion.** The header turns solid and hides as the desktop one. The menu
  sheet drops 12px from the header as it fades in, `--dur-320` on
  `--ease-enter`, and fades out in `--dur-160` on `--ease-state`. Its rows
  arrive with it, not after it: `brand.css` staggers its own menu's rows, a
  stay site has no entrances on phones. A place row's chevron turns at
  `--dur-240`; its stays show at once.
- **Reduced.** The sheet opens and closes at once; the header hides and
  comes back at once; the chevron still turns.
- **Tokens.** `--header-h`, `--z-sheet`, `--bg`, `--line`, `--ink-faint`,
  `--radius-xl`, `--display-xs`.

## Listing card

- **Parts.** Photo 4:3, the same ratio for every card on the site, up to five
  photos on a sliding track; 32px glass arrows (`--scrim`, 12px blur) 12px
  from the sides; dots at the bottom centre (6px, white 60%; the shown one
  8px, white); an optional badge top left (`--text-xs` 600 on `--bg`, full
  radius). Body (16px top, 20px sides and bottom): name (display face,
  `--text-lg` 600), one price line, then a `--line` rule and the place (600)
  over the facts (guests, bedrooms, baths with 16px icons, `--text-sm`,
  `--ink-soft`). The name's link covers the whole card.
- **States.** Rest (`--line` border, `--shadow-xs`); hover with a mouse
  (up 4px, `--shadow-lg`, the name turns `--accent`, arrows show); keyboard
  focus (a 2px `--accent` ring round the card); dates picked ("$1,701 total
  · 4 nights"); not open on those dates (photo greyed, "Booked on those
  dates" in `--ink-faint`); no price yet ("View rates"); loading (a skeleton:
  photo block and three bars). The card is `--card`; keyboard focus is
  `--focus-ring`.
- **Arrows.** Always on for touch; on hover only with a mouse from 640px. A
  sideways swipe of 50px turns the photo; on the results page a swipe stops
  at the ends rather than looping.
- **Compact card** for rails and "You may also like": no frame, square photo
  at `--radius-xl`, no arrows or dots, name (body face, `--text-md` 600),
  facts and price at `--text-sm`; at most 210px wide, so a phone rail shows
  two and the edge of a third.
- **Grids.** Homepage: three across, two from 1024px down, a rail on phones
  (one card and the edge of the next, README rule 7); six, then "View all
  stays". Results: two across, three from 1680px.
- **Deep.** The card is `--card`, one step lighter than the page, with a
  white 14% border; the photo, glass arrows and dots are the same; the badge
  turns dark; a hovered name turns the deep `--accent`; the focus ring is
  the deep `--focus-ring`. The compact card has no frame on either surface.
- **Motion.** Its photo arrives on its own `load` event, a fade over the
  blurred placeholder in `--dur-400` on `--ease-enter`. On hover with a
  mouse, and on keyboard focus, it lifts 4px and takes `--shadow-lg`, the
  name turns `--accent` and the arrows fade in, all `--dur-240` on
  `--ease-state`; the compact card doesn't lift. An arrow slides the photo
  track one photo in `--dur-400` on `--ease-state`; a swipe follows the
  finger, then settles the same way. The shown dot grows from 6 to 8px by
  `scale` at `--dur-240`. In a row below the first screen, on desktop and
  tablet, the cards arrive once: `--dur-400` on `--ease-enter`, 80ms apart,
  travelling 20, 14, 10, 7 and 5px, the fifth and later with the fifth
  (README, Motion, Card row). On phones the row is a rail and is in place.
- **Reduced.** The hover stays: the lift, the shadow, the name, the arrows.
  The photo shows at once, the track jumps to the next photo, the row is in
  place at load.
- **Tokens.** `--card`, `--focus-ring`, `--radius-card`, `--line`,
  `--shadow-xs`, `--shadow-lg`,
  `--scrim`, `--text-lg`, `--text-sm`, `--ink-soft`, `--ink-faint`,
  `--accent`, `--skeleton`, `--radius-xl`.

## Search results page

- **Layout, desktop.** Split under the header, both halves `100dvh` minus
  `--header-h`: the list on the left half (`--bg-soft`), scrolling on its
  own; the map on the right.
- **List pane, top to bottom.** "Find your stay" (`--display-xs`). The bar:
  outlined pills 48px tall at full radius (Where, Dates, Guests, Filters with
  a count badge) and Search (primary). Place chips with live counts ("All
  (4)", "Lakeside (2)"; the chosen one filled `--ink`) and Start over at the
  row's end. The count and sort ("4 stays", "Featured ▾": Featured, Price
  low to high, Price high to low, Most guests). The cards.
- **Filters.** Only what the site's PMS data holds: price per night (min and
  max), bedrooms (chips), amenities (checkboxes), and sort again on phones.
  A dialog on desktop (600px, `--radius-2xl`, `--shadow-3xl`, `--scrim`
  behind); a full sheet on phones; Reset and "Show 4 stays" along the
  bottom.
- **Map.** Price pins: white pills (`--text-sm` 600, `--shadow-md`, full
  radius) with the nightly rate, or the total once dates are in. Hover or
  the card's hover: `--ink` fill, white text, up 8%, on top. Chosen: the
  same, plus a preview card above it (272px, 16:9 photo, name, place,
  price; it opens the stay). Clusters: "$1,129+" over "2 stays"; a click
  zooms in. Top left "Search as I move the map" (on by default); top right
  zoom in and out (40px). Pins are buttons, so they can be reached with Tab.
- **States.** Results; loading (four skeleton cards; when only the dates
  change, the old cards stay until the new ones come); empty (an icon, a
  title that says why: "No stays are open for those dates", a line, and the
  ways out: Clear all filters, Try other dates, "Show stays for 6 guests");
  error ("We couldn't load the stays", Try again; the search is kept).
- **Tablet and phone.** One column under the header, the map hidden. A
  floating Map button (`--ink`, white, large, full radius, `--shadow-xl`,
  24px above the safe area) swaps the list for the full map; it reads List
  there. Below 768px the bar wraps (Where and Dates, then Guests and
  Filters, then Search full width) and the cards are one column.
- **Address.** Every change updates `?location&checkin&checkout&guests&sort`.
- **Deep.** The list pane is `--bg-soft` (the deep 975) with the cards on
  `--card`; the bar's pills are the deep `--bg` with white 24% outlines; the
  chosen place chip, the Filters count, a hot pin and the Map button all turn
  light with dark text (`--ink` fill, `--bg` label). Pins at rest are dark
  pills. The map needs its provider's dark style; the stand-in mixes 10% sage
  into `--bg`. The filters dialog is `--card`, its price fields on
  `--input-bg` and `--input-line`.
- **Motion.** A hot or chosen pin grows to 1.08 and cross-fades its fill at
  `--dur-240` on `--ease-state`, with its card; its preview card shows at
  once. The filters dialog grows from 0.96 as it fades in over `--dur-320`
  (on phones a full sheet, rising 12px), out in `--dur-160`; its checkboxes
  and chips change at once. Results are a card grid but not an entrance: the
  guest asked for them, so new
  results replace the old without motion, and loading is the skeleton's
  pulse. On phones the list and the map swap at once. The map never moves by
  itself: it pans only when the guest drags it, zooms or picks a cluster.
- **Reduced.** The pin's growth and fill stay (they answer the pointer). The
  dialog and the sheet open and close at once, skeletons hold still.
- **Tokens.** `--header-h`, `--bg-soft`, `--card`, `--input-bg`,
  `--input-line`, `--line`, `--line-strong`, `--ink`,
  `--ink-soft`, `--shadow-md`, `--shadow-xl`, `--shadow-3xl`, `--scrim`,
  `--radius-full`, `--radius-xl`, `--radius-2xl`, `--z-bar`, `--z-sheet`.

## Listing page

- **Order.** Gallery; title block; then two columns: on the left About,
  Amenities, Availability (the price calendar), Where you'll be (a
  click-to-activate map), Reviews and Things to know; on the right the
  booking card. Then "You may also like" (compact cards on a dark band) and
  the footer.
- **Columns.** `1fr` and 360px, 64px apart; sections 40px top and bottom with
  a `--line` rule between; section titles `--display-sm` (`--display-xs` on
  phones).
- **Title block.** Eyebrow "Boathouse in Lakeside", the name
  (`--display-md`, `--display-sm` on phones), then guests, beds, baths and
  the rating link. On phones it is a white card at `--radius-4xl` lifted 24px
  over the photo, centred (Flohom).
- **Gallery, desktop.** `2fr 1fr 1fr` over two rows, 8px gaps, 2:1, at most
  480px tall, `--radius-card` on the outer corners; the first photo spans
  both rows. Hover darkens a photo slightly. "Show all photos" (secondary
  with a grid icon) bottom right.
- **Gallery, phone.** Full bleed, a swipe row of near-square photos (Flohom
  1:1.1) with a "1 / 12" counter on `--scrim`.
- **Photo tour.** Any photo or Show all opens it: a full-screen `<dialog>`
  (`showModal()`), a sticky bar with Back and "12 photos", every photo in
  two columns with each fifth one full width (3:2, 16:9 wide); one column on
  phones. A photo opens the viewer: black 95%, the photo up to 1100px wide
  and 85% of the height, 48px round arrows, "3 / 12", left and right keys;
  Esc closes the viewer first, then the tour.
- **Booking card.** Sticky at `--header-h` + 24px; 24px padding,
  `--radius-card`, `--line` border, `--shadow-xl`. The price line; a bordered
  box (`--radius-xl`, `--line-strong`) with Check in and Check out side by
  side over Guests, each a field button at `--field-h`; the calendar or
  guest picker opens inside the card; a status line; the primary button,
  large, full width; the price lines; a promo code field; a note.
  - No dates: "From $349 / night", Check availability opens the calendar,
    "Best rate guaranteed. Book direct and save."
  - Pricing: the fields filled, skeleton lines, the button disabled with a
    spinner, "Getting your price". Flohom shows only "…".
  - Available: "$1,701 total for 4 nights"; "Available for your dates" on
    `--success-bg`; Reserve; the lines ($349 × 4 nights, Cleaning fee,
    Taxes, Total, each from the quote); Promo code and Apply; the payment
    schedule line ("50% due today, 50% the day before check-in").
  - Not available: on `--error-bg`, the reason the PMS gives: "Minimum stay
    is 5 nights", "Maximum stay is N nights", "Too close to arrival", "Not
    available. Try different dates"; Reserve disabled.
  - Error: "We couldn't check those dates. Try again in a moment." and Try
    again.
- **Book bar** (below 1024px, in place of the card). Fixed to the bottom like
  the sticky search: on the left "$349 / night" and "Add your dates" (or
  "$1,701 total" and "Nov 13 to 17 · 4 nights"), on the right the action:
  Check availability (opens the calendar sheet), Reserve, or a disabled
  "Pricing". Unavailable dates fall back to the no-dates bar. It slides
  away while the calendar sheet is open and once "You may also like" or the
  footer shows.
- **Amenities.** Eight in two columns (six in one on phones), 44px rows with
  20px icons; "Show all 32 amenities" (secondary; full width on phones)
  opens a dialog grouped by kind.
- **Reviews.** Five 20px stars, the score at `--display-sm`, "Overall rating
  · 128 reviews"; arrows (40px) at the title's right. A snap rail: two cards
  per view on desktop, 86% wide on phones. Card: `--bg-soft`,
  `--radius-3xl`, 24px padding, at least 220px tall, a 40px initial, name,
  "October 2026 · Verified stay" (or Google), text cut at six lines. Shown
  only when there is a rating or a review. The site's reviews widget
  (Elfsight) may stand in for this on a homepage; README.
- **Things to know.** Folding rows: Cancellation (open), House rules, Safety.
- **Deep.** The page is the deep `--bg`; the phone title card turns with it.
  The booking card is `--card` with a white 14% border; its fields keep the
  white 24% outline; the banners are Untitled UI's dark success and error
  (400 text on 950); the promo field is on `--input-bg` and `--input-line`.
  Review cards sit on `--bg-soft`, so they read as wells, not cards. The book
  bar is the deep `--bg` with the deep primary. The photo tour is the deep
  `--bg`; the viewer is black 95% on both.
- **Motion.** The gallery's photos arrive on their own `load` events, a fade
  over the blurred placeholder in `--dur-400` on `--ease-enter`; the first
  photo has a phone crop (README, Motion, rule 7). A gallery photo darkens
  on hover at `--dur-240`. The photo tour and the viewer are the lightbox, a
  native `<dialog>`: opacity only, in at `--dur-320` on `--ease-enter`, out at
  `--dur-160` on `--ease-state`; the next photo in the viewer shows at once.
  The title, facts, description, amenities and reviews never move. In the
  booking card the calendar and guests open in place without motion, since
  they push what is under them. The book bar moves as the phone sticky
  search. The reviews arrows scroll the rail one view, smoothly. Things to
  know rows open at once and their chevron turns. Check availability and
  Reserve act on the press, and while pricing the button shows its spinner
  in place.
- **Reduced.** The hover darkening and the chevrons stay. Photos show at
  once, the lightbox and the viewer open and close at once, the book bar
  shows and hides at once, the reviews rail jumps, the spinner holds still
  beside its words.
- **Tokens.** `--card`, `--input-bg`, `--input-line`, `--radius-card`,
  `--radius-xl`, `--radius-3xl`, `--radius-4xl`,
  `--line`, `--line-strong`, `--shadow-xl`, `--field-h`, `--success`,
  `--success-bg`, `--error`, `--error-bg`, `--skeleton`, `--scrim`,
  `--bar-pad`, `--z-bar`, `--z-sheet`.

## Weddings and events page

The page a stay site keeps for weddings, events and retreats (`/weddings`,
or `/events` when it hosts more than weddings). It shows the venue and the
stays around it and gathers an inquiry. It never books, holds a date, prices
a date or takes a card: the client's own team answers each inquiry.

- **Sources.** Read live 2026-11-02 (11:15, America/Toronto) from each page's
  accessibility tree; their code and computed styles were not read.
  - waldenretreats.com/weddings (not a HiddenGem client): a hero film; an
    intro and a "Wedding Inquiry Form" link, repeated four times down the
    page; Property Overview (a photo slider, distances, 96 acres, 15 tents);
    Event Lodge (3,500 sq ft, 150 seated) and Outdoor Spaces; two named
    couple quotes ("Kyra & Wick", "Carl & Estefani") either side of a
    25-photo wedding gallery; distances to two airports and a town over an
    illustrated area map; eight FAQ rows; Venue Pricing; then the form, in
    an iframe (name, email, phone, guest count, budget, preferred date, "Is
    this date flexible?", how you heard, a message).
  - ashevillerivercabins.com/groups/weddings: "Weddings"; an intro with the
    capacity (150 wedding guests, cabins and Airstreams for 100); Venue
    Highlights; Ceremony & Reception; Venue Fees & Accommodation Blocks (no
    figures, "contact us"); Property Features, one slide per space with
    Learn More; Request Information (first and last name, email, phone,
    wedding size, preferred date, secondary date, details). No gallery,
    quotes, FAQ or map.
  - stayparadisepointe.com/events (Paradise Pointe, a HiddenGem AI site,
    `hgmwebteam/paradise-pointe`): "Weddings, Events & Retreats"; "two ways
    to gather"; Event Spaces, each a photo set (one large, two details), a
    line, a stat row ("30 Guests · Cave Style · Lake View"), six features,
    the client's price lines with their note ("Pricing reflects non-wedding
    events") and View More Details; for The Summit, Group booking
    (individual cabins "from listing rate", a full buyout "custom quote");
    one guest quote with no name; "Tell us about your event" with an Email
    Our Team link and no form.
- **Order.** The site's header (Book now stays, for the stays); hero; venue
  spaces; guest stays; real weddings (the gallery, then couple quotes);
  getting here (distances and the map); questions; the inquiry form; the
  footer. A site drops a section it has nothing real for and keeps the order
  of the rest, as on the homepage (README, Homepage section order).
- **Hero.** A real photo or film of the venue under the hero's scrim, the H1
  ("Weddings at Walden", "Weddings, events and retreats"), one line, a
  capacity row, and one primary "Start your inquiry" (large) that goes to
  the form (`href="#inquiry"`, the form's section with `scroll-margin-top`
  of `--header-h`). The capacity row is two to four numbers the client gave,
  in a `<dl>`, each number at `--display-sm` over its label at `--text-sm`
  500: guests seated, guests on site for the ceremony, guests who sleep on
  site, acres. No search pill: this page sells a day, not dates.
- **Venue spaces.** The section title and a lead (the client's intro, two
  short paragraphs at most), then one block per space, every one on the page
  rather than in a slider: the photo set on one side, the words on the other,
  swapping sides from the second block; one column below 1024px, photos
  first.
  - Photo set: one large photo and two details (`2fr 1fr` over two rows, 8px
    gaps, 4:3, `--radius-card` on the outer corners). A photo opens that
    space's photo tour, the listing page's lightbox.
  - The space's name (`--display-sm`) and one line in `--ink-soft`.
  - Stat row: three or four facts between two `--line` rules, each a value
    at `--display-xs` over a label at `--text-xs` 600, uppercase, in
    `--ink-faint` ("120 / Seated", "3,000 sq ft / Indoors", "River / View").
  - Features: up to eight in two columns (one on phones), each after a check
    in `--accent`.
  - Price: only when the client gives one, as their own lines (label left,
    figure right) with their note under it in `--text-sm` `--ink-soft`, word
    for word. No price given: no price line and no "Contact us for pricing";
    the form is the way to ask. A figure here is the client's published
    venue fee, never one the page works out.
  - "View The Lodge", a text link, only when the space has a page of its own.
- **Guest stays.** Two cards side by side (one column on phones): `--card`, a
  `--line` border, `--radius-card`, `--shadow-xs`, 32px padding (24 on
  phones). Each has an eyebrow in `--ink-faint`, a title at `--display-xs`,
  a line, the client's terms and facts in one line ("From the listing rate ·
  12 cabins, sleeps 64"), and a secondary large button (full width on
  phones). A site with only one of the two shows one card.
  - Room block: guests book their own cabins on the site, as any guest does.
    "See the cabins" opens the search results page.
  - Buyout: the whole property for the group, "Custom quote" or the client's
    figure. "Ask about a buyout" goes to the form.
  - A block's rate, a hold on cabins, a group code or a buyout price wired
    into the PMS is the booking and money flow (above): the cards only say
    what the client wrote and link to the site's normal search. Anything more
    goes to AnhTuan, who takes it to Leshan.
- **Real weddings.** Gallery: five photos from the client's own weddings in a
  grid of squares at `--radius-md`, four columns with the first two by two
  (two columns on phones, the first full width); under it a line crediting
  the photographers and "Show all 24 photos" (secondary, large; full width on
  phones), both opening the photo tour. Then the couples' words on the
  listing page's review cards (`--bg-soft`, `--radius-3xl`): the quote, cut
  at six lines, then the couple's names and "Married October 2025". One to
  three, three across; a rail on phones (86% wide). More than three take the
  listing page's rail and arrows.
- **Getting here.** The distances on the left, the map on the right (one
  column below 1024px, the map under). Distances as label and value lines:
  the nearest airports, the nearest town, the city most couples come from,
  each "18 miles · 25 min" as the client gives them. The map is
  click-to-activate (README, Location map): the venue's pin under "Use the
  map", so it never traps the scroll. A client's own illustrated area map
  (Walden's) can stand in its place as an image with `alt`.
- **Questions.** The listing page's Things to know rows, at most
  `--paragraph-max` wide, all closed at load, one open at a time
  (`<details name>`). Questions and answers from the client, word for word,
  such as where pricing starts, what holds a date, the deposit, whether
  guests must stay on site, caterers and drinks, set-up and clean-up, pets,
  the rain plan and the noise curfew. An answer about a deposit says what the
  client says; nothing on this page takes one.
- **Inquiry form.** The last section, `id="inquiry"`. On the left an eyebrow
  in `--accent` ("Inquire"), the title ("Tell us about your day"), how soon
  the client answers, and their events email as a line. On the right the form
  on `--card` (`--line` border, `--radius-card`, `--shadow-md`, 32px padding,
  20 on phones), its fields in the checkout's style (`--input-bg`,
  `--input-line`, 44px tall, 16px text, a `--focus-ring` edge), two columns,
  one on phones. One column below 1024px, the words first.
  - Fields, in this order: Name (full width), Email, Phone, Guest count
    (`type="number"`, `min="1"`, `inputmode="numeric"`), Preferred date,
    Backup date (both `type="date"`), Message (full width). Name, email,
    guest count and preferred date are required; the others say
    "(optional)". `autocomplete` on name, email and tel. No budget, no "how
    did you hear", no card.
  - The two dates are plain date fields, not the range calendar: they say
    what the couple hopes for. Nothing checks them against availability, and
    the page never says a date is open.
  - Send inquiry (primary, large, full width); under it "This sends your
    details to our events team. It doesn't book or hold a date."
  - States. Ready. A field wrong: the browser's own check on Send, then each
    wrong field takes `aria-invalid` and a line under it in `--error` ("Add
    your email", "Add a date"). Sending: the button disabled with its
    spinner, "Sending". Sent: the form gives way to a panel (`role="status"`,
    focus to its title) with a `--success` tick on `--success-bg`, "Thanks,
    Maya. Your inquiry is in.", what happens next in the client's words, and
    "Nothing is booked or charged until you and our team agree a date."
    Error: an alert on `--error-bg` over the button, "We couldn't send your
    inquiry. Try again, or write to" the events email; the fields keep what
    was typed.
  - Where it goes: a `POST` to the lead route the site already has, with the
    page as its source: Aranya's `/api/leads`, Paradise Pointe's
    `/api/inquiry`, Flohom's lead forms through FLOHOM Bridge
    (`registry/ai-sites.md`, hand-written 2026-10-30). Never a PMS call,
    never a reservation (a Guesty "inquiry" reservation is one), never
    Stripe. A site with no lead route gets one by a fix card on that site
    (`registry/ai-sites.md`, the shared fixes, item 11).
- **Rules.**
  - Real photos only: the venue and the client's own weddings, each
    photographer credited, with the client's say-so. No stock, no generated
    images, no other venue's photos.
  - Real quotes only: a named couple, in their own words, from the client.
    None yet: the quotes go and the gallery stands alone (design playbook,
    no sample reviews). An unnamed line, as Paradise Pointe's "A Word from
    Guests", gets the couple's names from the client or goes.
  - Facts from the client: capacities, sizes, distances, prices, the deposit
    and the house rules come from the client in writing (an Asana task, an
    email, their own document). A number they did not give is left out,
    never estimated or rounded up (README, Do and don't).
  - No fake urgency: no "only 3 dates left", no countdowns (design
    playbook, ethical design).
- **Deep.** The whole page, or one band of a light page (the guest stays or
  the form, usually), takes `data-surface="deep"`. The hero is the same over
  its photo. Stat labels stay `--ink-faint`; the feature checks take the deep
  `--accent`; the guest stay cards and the form are `--card` with a white 14%
  border; the quotes sit on `--bg-soft` as wells; the fields are on
  `--input-bg` and `--input-line`, and the date fields' icons follow
  `color-scheme: dark` from `tokens.css`; the sent tick and the error alert
  are Untitled UI's dark success and error (400 on 950); the map needs its
  provider's dark style.
- **Motion.** As the listing page: each photo arrives on its own `load`
  event, a fade over its blurred placeholder in `--dur-400` on
  `--ease-enter`, and darkens on hover at `--dur-240`; the photo tour is the
  lightbox; question rows open at once and their chevron turns. "Start your
  inquiry" jumps to the form. Nothing enters: the spaces, stat rows, cards,
  quotes, words and the form are in place at load. While sending, the
  button's spinner turns; the sent panel shows at once.
- **Reduced.** The hover darkening and the chevrons stay. Photos show at
  once, the lightbox opens and closes at once, the spinner holds still
  beside "Sending".
- **Tokens.** None new. `--card`, `--bg-soft`, `--input-bg`, `--input-line`,
  `--focus-ring`, `--line`, `--ink-soft`, `--ink-faint`, `--accent`,
  `--success`, `--success-bg`, `--error`, `--error-bg`, `--radius-card`,
  `--radius-3xl`, `--radius-md`, `--shadow-xs`, `--shadow-md`,
  `--display-md`, `--display-sm`, `--display-xs`, `--header-h`,
  `--paragraph-max`.

What the system changed from the sources:

| Seen | The system |
| --- | --- |
| Walden: the inquiry link four times down the page | "Start your inquiry" in the hero and the buyout card, then the form |
| Walden: the form in an iframe, nine questions, budget and "how did you hear" required | seven fields in the page, four required |
| Walden and Asheville: each space in a slider | one block per space, its photo set on the page |
| Walden: Venue Pricing after the FAQ | each price with its space, only when the client gives one |
| Asheville: First Name and Last Name | one Name field |
| Asheville: Secondary Date | Backup date |
| Asheville: Venue Fees & Accommodation Blocks as a paragraph | the two guest stay cards |
| Paradise Pointe: Email Our Team, no form | the form, with the email as a line beside it |
| Paradise Pointe: "A Word from Guests", no name | a named couple, or no quote |

Kept as is: Paradise Pointe's photo set, stat row and price lines under the
client's note; Walden's named couple quotes beside a real wedding gallery,
its distances and its questions; Asheville's capacity in the opening lines
and its preferred and secondary dates.

## Checkout (reference only)

See "Booking and money flow" above. For a new site's mockup:

- Its own bar instead of the site header: Back (to the stay), the logo
  centred, a lock and "Secure".
- Two columns: the form, and a 380px summary 72px away, sticky. Below
  1024px one column with the summary first.
- The form, one page, no steps: Contact information (two up, one on phones),
  Trip details (bordered rows with Edit), Special requests, Payment details
  (the provider's own fields, untouched), the cancellation policy, then Pay
  (primary, large, full width) with the amount due now.
- The summary: a 64px photo with the kind, name and place; a three-part
  strip (Check-in, Check-out, Guests); Price breakdown with a bold total;
  Payment schedule.
- States in the code: skeleton while loading, and whole-panel messages for
  "Dates no longer available", "Something went wrong" and "Request
  received".
- Deep: the form's fields on `--input-bg` and `--input-line` with a
  `--focus-ring` edge on focus; the summary on `--card`. The payment
  provider's fields are its own: on a deep checkout, its dark theme is set
  in the provider's options, through AnhTuan and Leshan like the rest of
  checkout.
- Motion: hover and the loading skeleton only. Nothing enters; Pay acts on
  the press. Reduced: the hover stays, the skeleton holds still.

## Confirmation (reference only)

- A dark bar with the logo centred.
- Centred: an eyebrow ("Reservation confirmed"), the title, one line.
- "Reservation details": a table at most 560px wide with a `--bg-deep`
  caption bar, label and value rows, the Total row on `--bg-inset` and bold.
  Rows stack on phones.
- "We're here, anytime.", Message your hosts (primary), and a link back to
  the stays. A pending note shows if the booking is still being finalised.
- Deep: the bar and the caption bar are `--bg-deep` (the deep 975) on the
  deep `--bg` page; the eyebrow is the deep `--accent`; the Total row is
  `--bg-inset`.
- Motion: none; the page arrives still. Aranya's mockup pops a booked tick
  in with an overshoot; the system leaves it out, as confirmation is
  reference only.

## From the sources: what the system changed

Flohom is live and tested, so its behaviour is kept; its values are moved
onto the shared scale. What differs:

| Flohom (or Aranya) | The system |
| --- | --- |
| Hero guests are a scrolling number list (`GuestList`); the results and listing pages use a stepper | one stepper everywhere |
| One guest count only | adults, children, infants, pets, each optional |
| Calendar days 34px, `13.1px` text, `11.2px` weekdays, months 248 to 300px | 40px days (48 on phones), `--text-sm`, `--text-xs`, 280px months |
| Selected days `#20292B` (ink) | `--accent`, the one primary colour |
| No "today" mark; no Clear on the hero calendar | today's dot; Clear dates on every calendar |
| Header 68px; nav 17px; Book Now 14px uppercase with its own gradient | `--header-h` 72 / 64; nav `--text-sm`; the one primary button |
| Header over a hero is dark glass; dropdowns dark | transparent, then `--bg`; `--bg-deep` stays an option for a dark-headed site |
| Mega menu: three stays and the offer, no places | places with counts on the left, then the same |
| Card photo 9:7 (Aranya 1:1) | 4:3 |
| Card name 18 to 21.6px weight 500 | `--text-lg` 600 |
| No results count line; sort is an unlabelled dark icon | "4 stays" and a labelled sort |
| No map, no list/map toggle and a "Refine" pill on phones | the map one tap away on phones; Filters in the bar |
| Pins can't be reached by keyboard | pins are buttons |
| Booking card while pricing shows "…" | skeleton lines and a disabled button that says so |
| Nav dropdowns (Marina, About) open on hover only | every menu opens on click as well as hover |
| Aranya: Check in and Check out as two pill fields | one Dates field in the pill; two in the booking card, as both sources have there |
| The month chips slide 24px when the month changes | the month swaps at once |
| Sticky search slides 0.42s both ways | up in 320ms, down in 160ms (README, Motion) |
| Phone search sheet slides up its full height over 0.34s | a full-screen sheet rises 12px over 320ms; only the guests bottom sheet slides its full height |

Kept from Flohom as is: the frosted pill, Start your search on phones and its
sheet, the sticky search's show and hide rules, the mega menu's offer card,
the phone header's three buttons and the menu sheet's order, the card's
glass arrows and dots, the split results page with place chips, price pins
and clusters, the listing order, the photo tour and viewer, the booking
card's states and banners, the phone title card over the photo, the reviews
rail, and the checkout and confirmation layouts.

## Not covered yet

- The price calendar and "Where you'll be" map on the listing page are
  described above but not drawn in `components.html`.
- Location type-ahead (Flohom's results bar takes typed text and boats);
  here Where is a list of places.
- A dark map style for the results page and "Where you'll be"; each map
  provider has its own, set when a site wires its map.
- A light band inside a deep base (`data-surface="light"`).
- No site uses this layer yet. Each adopts it by a fix card on that site,
  and its booking card, checkout and anything that touches availability
  only through AnhTuan and Leshan.
