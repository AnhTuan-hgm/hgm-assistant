# AI sites design system

One design system for every HiddenGem AI client site, built on Untitled UI PRO
v8. Each client brings only its brand: two colour ramps, two fonts, a primary
button fill and its shape. Type, spacing, radius, shadows, components, the
homepage order and the phone rules are the same for all of them.

Noah reads this before any AI site design job. It lives in this hub only, as
Noah's knowledge: it is never committed to a client repo (AnhTuan to Noah,
2026-10-30). A site gets the tokens by a normal fix card on that site.

- `tokens.css`: the tokens, with the brand slot filled with Flohom's values as
  the example, the deep surface set behind `data-surface="deep"`, the motion
  tokens, and the admin slot behind `data-brand="hiddengem"`.
- This file: how to use them, motion, the components, the homepage order,
  phone rules, do and don't, and where each site stands today.
- `stays.md`: the stay layer Untitled UI lacks (search pill, range calendar,
  guest picker, headers, listing card, search results, listing page, the
  weddings and events page; checkout and confirmation as reference only),
  front end only, each with its motion.
- `admin.md`: the admin dashboard every site keeps at `/admin` (sidebar,
  page header with Updated and Refresh, Needs attention strip, each tab,
  tables, empty states, sign-in screen) and how each site's differs today,
  front end only: each site's sign-in method and any coupon, payment or
  listing behaviour stay as they are and go to Leshan.
- `components.html`: every stay component live at desktop and 390px, on the
  light and the deep surface, and the admin dashboard's nine screens, light,
  with every token pair and every text measured against WCAG AA in the
  browser, and each motion with a Replay button and a Reduced motion switch.
  Open it in a browser from this folder.

## The admin uses HiddenGem's slot

The `/admin` of every site wears HiddenGem's look, not the client's (AnhTuan,
2026-11-02): the admin slot in `tokens.css` (`data-brand="hiddengem"` on the
admin root: Inter, HiddenGem blue `#0066DE`, the portal's neutrals, 12px
cards, 8px buttons, no uppercase labels, Roboto Mono for codes). Only the
client's logo tile and name change. The client's brand slot below never
reaches the admin. Any coupon, payment or listing behaviour there stays
Leshan's, and a tab without its data shows its empty state, never sample
rows. Details in `admin.md`.

## Sources and as-of

Read 2026-10-30 (evening, America/Toronto):

- Every AI site's `globals.css` in its local checkout under
  `~/Documents/Client Websites 🚀/🧠 Ai Websites 💎`, plus both templates. Flohom
  was fetched first; its `globals.css` matches `origin/main`. The other local
  checkouts were not compared with GitHub, so a site may have moved since.
- The Cohost Company: `hgmwebteam/cohost` on GitHub, `main` at `211f5f1`
  (2026-10-21): `src/app/globals.css`, `layout.tsx`, `page.tsx` and its
  `/design-system` page.
- Live homepages flohom.com and thecohostcompany.com: section order from the
  page's headings, which matches the code on both. Computed styles were not
  measured live in this pass; the live findings under Do and don't are Noah's
  from his review that evening.
- Untitled UI PRO v8 values: as Flohom's `globals.css` records them from UUI's
  `theme.css` (type pairs, shadows "verbatim"), and Stay on 30a's `@theme` for
  12/18 and 14/20. UUI's own `theme.css` is not in any repo read here.
- Motion, read 2026-10-31: hiddengem.media's
  `src/app/(site)/animation/animation-screen.tsx` (the /animation page) and
  `src/styles/brand.css`, `hgmwebteam/HiddenGem-Media` `origin/main` at
  `122b91e` (2026-10-30). The local checkout is on another branch with
  uncommitted changes to both files; those were not read. Its numbers are the
  page's own, measured 2026-08-29. What Flohom and Aranya do today, read
  2026-10-30 (late evening): Flohom LIVE `app/globals.css` and the styles in
  `components/SiteChrome.tsx`, `HeroSearch.tsx`, `RangeCalendar.tsx`,
  `MobileStickySearch.tsx`, `StaysMegaMenu.tsx`, `FeaturedListings.tsx` and
  `app/page.tsx`, all the same as `origin/main` at `3495214`; and the Aranya
  mockup's `public/mockup/mockup.css` and `mockup.js` on `fix/aranya-motion`,
  read as uncommitted work in progress, so they may still change.

Booking, availability, checkout and payment pages and the booking widget are
in `stays.md` as front end and reference only. Restyling them on a live site
is a change to a client's booking flow, which goes to AnhTuan and Leshan,
never through this system (`CLAUDE.md`, Write policy).

## Using it on a site

1. Copy the `:root` blocks, the `[data-surface="deep"]` block and the media
   queries from `tokens.css` into the site's `globals.css` (or its Tailwind
   `@theme`).
2. Fill the brand slot from Lucy's brand kit, or from the site's Figma variables,
   and the deep brand slot at the top of the deep block. Nothing else changes
   per client.
3. Point the site's existing names at these tokens instead of renaming
   everything at once (Flohom's `--b-*` becomes `--brand-*`, CoHost's
   `--color-b-*` the same).
4. Components use the colour roles (`--bg`, `--ink`, `--accent`...), never a
   ramp step or a hex.

## The brand slot

| Token | What the client brings | Flohom | CoHost |
| --- | --- | --- | --- |
| `--brand-25` to `--brand-975` | main colour ramp, 13 steps | teal / blue-grey `#F9FBFB` to `#001112` | clay `#FCF9F6` to `#2D1B1B` |
| `--secondary-25` to `--secondary-975` | second ramp | sage `#FAFBF8` to `#0A0C08` | sand-olive `#FCFBF8` to `#302318` |
| `--accent` | primary button fill: the lightest brand step with 4.5:1 under white | `--brand-600` (5.8:1) | `--brand-700` `#8D5F52` (5.4:1); its 600 is 3.9:1 |
| deep `--accent`, `--accent-hover`, `--accent-ink`, `--focus-ring` | the primary on deep: a light step under a dark label, 4.5:1 for the label and 3:1 against `--bg` and `--card` | `--brand-300`, `200`, `975`, `300` (9.7:1 label) | not worked out; check its ramp in `components.html` |
| `--font-display` | heading face | Source Serif | Playfair Display |
| `--font-body` | body face | Space Grotesk | Montserrat |
| `--radius-button` | from the radius scale | `full` (pill) | `sm` (6px) |
| `--radius-card` | from the radius scale | `2xl` (16px) | `2xl` (16px) |
| `--button-case`, `--button-tracking` | one label style for every button | `none`, `0` | `uppercase`, `0.12em` |

Neutrals are not in the slot: Flohom, CoHost and the Guesty template already
carry the identical neutral ramp (`#FCFCFC` to `#0A0A0A`).

Fonts load with `next/font`, `display: swap`; preload only the display face
that sets the hero title (CoHost's `layout.tsx` does this).

## Type

Every size goes with its line-height pair. Display sizes from `display-md` up
take -2% tracking.

| Token | Size / line | Use |
| --- | --- | --- |
| `--display-2xl` | 72 / 90 | rare: a hero with a two or three word title |
| `--display-xl` | 60 / 72 | hero title, desktop |
| `--display-lg` | 48 / 60 | hero title on tablets; big closing band |
| `--display-md` | 36 / 44 | section titles, desktop; hero title on phones |
| `--display-sm` | 30 / 38 | section titles on phones |
| `--display-xs` | 24 / 32 | card and block titles |
| `--text-xl` | 20 / 30 | hero lead, intro paragraphs |
| `--text-lg` | 18 / 28 | lead paragraphs, stay card names |
| `--text-md` | 16 / 24 | body, large buttons |
| `--text-sm` | 14 / 20 | eyebrows, nav, meta, buttons |
| `--text-xs` | 12 / 18 | the floor: captions, Featured In label, legal |

- Display face for headings (`h1` to `h3`) and editorial leads; body face for
  everything else, including buttons, eyebrows and prices.
- A heading changes size by stepping to another pair at a breakpoint, not by a
  `vw` clamp with its own line height.
- Eyebrows: `--text-sm`, uppercase, one tracking value for the whole site.
- On phones `--text-xs` and `--text-sm` render at 16px (in `tokens.css`).

## Spacing and layout

- Every padding, margin, gap and fixed height is a 4px step (`--sp-*`).
- Sections: `--section-y`, 64px on phones and tablets, 96px from 1024px.
  CoHost's tokens already use 96 and 64.
- Container: 1280px wide, 16px side padding on phones, 32px from 768px.
  Text columns stop at `--paragraph-max` (720px), as in Flohom and the Guesty
  template.

## Radius and shadows

Radius uses the scale only; a site picks its button and card steps in the
brand slot and uses them everywhere. Pills (`full`) for chips and badges.

| Shadow | Use |
| --- | --- |
| `xs` | inputs, small chips |
| `sm` | cards at rest, the header once scrolled |
| `md`, `lg` | cards on hover, dropdowns, the date picker |
| `xl` | the hero search pill, popovers |
| `2xl`, `3xl` | modals, the lead popup, the lightbox |

On a deep surface shadows stay but barely show; a raised part is told apart by
being lighter (`--card`) and by its `--line`. Never a light shadow or a glow.

## Deep surfaces

`data-surface="deep"` on an element turns it and everything in it dark. On a
section it makes a dark band in a light site (benefits, newsletter, footer); on
`<html>` it makes deep the base of a dark-first site. That attribute is the
only switch: no `prefers-color-scheme`, no toggle, no automatic dark mode
(AnhTuan, 2026-10-30). The block in `tokens.css` sets the same role names to
deep values, `color-scheme: dark` for native checkboxes, selects and
scrollbars, and the element's own background and text colour.

Components use roles only, so a component needs no deep CSS of its own. What
sits on a photo stays the same on both surfaces: the hero and its scrim, the
frosted ring round the search pill, the glass arrows, dots, counters and the
photo viewer.

| Role | Light | Deep (Flohom) | Use |
| --- | --- | --- | --- |
| `--bg` | white | `--brand-950` | the page; header, bars, full sheets |
| `--bg-soft` | `--brand-25` | `--brand-975` | the well behind lists and sheets; hover |
| `--card` | `--bg` | `--brand-900` | cards, popovers, dialogs, the booking card |
| `--bg-inset` | `--brand-50` | `--brand-800` | pressed, an open field's row, skeletons |
| `--bg-deep` | `--brand-950` | `--brand-975` | one dark piece inside a surface: the mega menu's offer card, the confirmation caption bar |
| `--ink` | `--brand-950` | `--brand-25` | text |
| `--ink-soft` | `--brand-700` | `--brand-200` | secondary text |
| `--ink-faint` | `--n-600` | `--brand-300` | captions, counts, placeholders |
| `--line`, `--line-strong` | `--brand-100`, `200` | white 14%, 24% | rules and outlines |
| `--input-bg` | `--bg` | `--brand-975` | a text input's field |
| `--input-line` | `--brand-400` | `--brand-400` | a text input's edge, 3:1 against the field and the surface |
| `--focus-ring` | `--accent` | `--brand-300` | the 2px keyboard ring |
| `--accent`, `-hover`, `-ink` | `600`, `700`, white | `300`, `200`, `975` | the primary button, chosen days |
| `--range-band` | `--brand-100` | `--brand-700` | the nights between the dates |
| `--success`, `--error` and `-bg` | Untitled UI 700 on 50 | Untitled UI 400 on 950 | available, not available |

`--card`, `--input-bg`, `--input-line` and `--focus-ring` are new on both
surfaces. Text inputs used `--line-strong` for their edge, which is 1.4:1 on
white; `--input-line` makes it 3:1, so light inputs now have a darker border.

- **Elevation.** Darkest to lightest: `--bg-soft`, `--bg`, `--card`,
  `--bg-inset`. Raised is lighter.
- **The deep brand slot.** The deep `--accent` trio and `--focus-ring` are the
  client's: a light step of its ramp under a dark label. A brand whose primary
  must stay its dark colour on deep keeps it only if the label clears 4.5:1
  and the fill 3:1 against `--bg`; the table in `components.html` says.
- **The surface steps** point at the brand ramp's 975 to 700, so a dark band is
  a dark of the brand's own colour, as Flohom's dark bands are today. A site
  that wants a neutral dark points them at `--n-*` instead.
- **Check it.** Open `components.html` with the site's brand slot in
  `tokens.css`: every pair in "Surfaces and contrast" and every text in the
  frames must say AA, on both surfaces.
- **`--bg-deep` and `--on-deep`** stay for one dark piece inside a light
  surface. A whole dark band is now `data-surface="deep"` on the section.
- **Not covered:** a light band inside a deep base (`data-surface="light"`); a
  dark style for the site's map provider.

## Motion

The motion layer comes from hiddengem.media/animation, HiddenGem's own motion
reference, and its `brand.css`. That page measured the live stylesheets and
scripts of apple.com, two Apple product pages, linear.app, stripe.com and
aman.com on 2026-08-29 and closes with "What we take", the rules below. The
numbers quoted here are the page's; they were not measured again for this
system. In `components.html`, "Motion" plays each motion on its own stage
with a Replay button, and its Reduced motion switch shows the page as a
visitor who asks for less motion sees it.

**The stay-site default is Aman's.** Aman is the house on that page closest to
our clients: a luxury travel brand whose homepage moves 14 of its 18 images
and nothing else (0 of 39 paragraphs, 0 of 35 headings, 0 of 197 list items),
with nothing driven by scroll. Its position is that the photograph is the
content and motion should get out of its way. Every site measured also moves
about half of each card grid. So on a stay site **photos and card grids
move; body copy, headings and sections never do.** The hero's title, lead and
search are in place at first paint; only its photo or film moves.

| Token | Value | Use |
| --- | --- | --- |
| `--ease-enter` | `cubic-bezier(0, 0, 0.2, 1)` | arriving: a photo, a card row, a popover, a sheet |
| `--ease-state` | `cubic-bezier(0.4, 0, 0.6, 1)` | already on screen and changing: hover, a slide, the header; every exit |
| `--ease-overshoot` | `cubic-bezier(0.4, 0, 0.3, 2)` | small things only, 24px or less: a switch knob |
| `--dur-100` | 100ms | colour only: a link, a calendar day's tint |
| `--dur-160` | 160ms | anything closing or leaving |
| `--dur-240` | 240ms | hover and state: buttons, cards, chevrons, the header turning solid |
| `--dur-320` | 320ms | popovers, sheets, dialogs, the lightbox; the header and the bars coming back |
| `--dur-400` | 400ms | a photo arriving, a card row, a carousel slide |
| `--dur-1000` | 1000ms | scroll-driven only, never a click or a hover; the stay default has none |
| `--stagger` | 80ms | between the cards of one row |
| `--rise` | 20px | the first card's travel; each next card travels 0.7 of the one before |

The tokens stay the same under `prefers-reduced-motion`: each component says
what it does instead (rule 5).

**What we take** (the page's eleven rules, then what each means here)

1. **Two curves carry a site.** `--ease-enter` for arrivals, `--ease-state`
   for everything already on screen. Whatever closes or leaves fades out in
   `--dur-160` on `--ease-state`, as `brand.css` closes its menu sheet: the
   guest has decided, so it goes faster than it came. No other curve: no
   `ease`, no library default, no exit curve of its own.
2. **Stay on 100 / 160 / 240 / 320 / 400. Reserve 1000 for scroll-driven
   only, never for a click.** Every step but 100 is a multiple of 80, and so
   is the stagger, so a row lands on beats the eye has already heard. 100 is
   for colour alone. The stay default drives nothing by scroll, so
   `--dur-1000` waits for a site that earns rule 4.
3. **Overshoot is for small elements.** Apple used it 7 times on a page with
   hundreds of transitions. Here: a switch knob, at `--dur-240`. The stay
   components have no switch today; the Reduced motion switch in
   `components.html` shows the curve. Never a card, a popover, a sheet or a
   photo: a 400px card overshooting by the same 20% lands 80px past its place
   and reads as a bug.
4. **Pin and scrub beats fly-in, and costs 280vh. Spend it where the content
   earns it, not per section.** The stay default has none, as Aman has none.
   A site that wants one asks Noah: one per page at most, desktop only, on
   `--dur-1000`, and still at its end state under reduced motion. Nothing
   flies in.
5. **Reduced motion is per component: kill the movement, keep the end
   state.** Stripe writes 70 such blocks. Each component in `stays.md` has a
   Reduced line. What goes: travel, slides, staggers, the film, loops. What
   stays: every end state, at once (the popover open where it opens, the
   photo shown, the row in place, the header where it parks). **Hovers
   stay**: a 4px lift under the pointer is not what the setting is for, and a
   site with every hover stripped feels broken to the people who asked for
   less (the page's section 02). Colour cross-fades stay with them.
6. **Video: no autoplay attribute, preload deliberately, the poster carries
   it.** A hero film's poster is the hero photo and holds the first screen
   until the film plays. A film that loops past five seconds has a pause
   button (WCAG 2.2.2). Under reduced motion the poster stays and the film
   never plays.
7. **Art-direct per breakpoint.** Apple ships 526 `picture`/`source[media]`
   elements rather than scaling one crop. The hero photo and the listing
   page's first photo get a phone crop through `<picture>`, not the desktop
   crop squeezed.
8. **Never animate body copy.** Five of 536 paragraphs measured move. With
   Aman, headings, eyebrows, leads, prices and buttons never move on their
   own either.
9. **Sections do not animate. A hard colour cut is the seam. Spend the budget
   on the card grid.** Two of 69 sections move. Here the seam is a
   `data-surface="deep"` band starting at a hard edge (Deep surfaces, above).
10. **Horizontal galleries are native: `overflow-x` plus `scroll-snap`.** No
    library. Phone rule 7's card rails and the reviews rail already are.
11. **Length is content, not motion.** A 34-screen Apple page moves 9 to 56
    elements. A long listing page moves its photos and its card rows, nothing
    else.

**What the system adds**

12. **Transform and opacity only.** What moves, moves by `translate`, `scale`
    and `opacity` (the page's section 21). Never width, height, top, left,
    margin, padding or gap: they lay the page out again on every frame, and
    the cost shows on a guest's phone with one bar of signal, not on a
    designer's Mac.
13. **Motion never delays a booking tap.** Search, Book now, Check
    availability and Reserve act on the press: no animation before the page
    changes, no exit to wait for, no press effect that holds the click.
    Nothing on the first screen is held at opacity 0, and nothing animates
    `pointer-events` or `visibility` on a booking control.
14. **No entrances on phones** (below 768px; phone rule 8). Card rows render
    settled. What answers a tap (popovers, sheets, the carousel, the lightbox),
    the header and the bars, and a photo arriving (loading, not an entrance)
    still move on phones.

**What moves**

| Motion | How | Reduced motion |
| --- | --- | --- |
| Photo arriving | A photo fades in over its blurred placeholder when its own `load` event fires, never on a timer: `--dur-400` on `--ease-enter`, opacity only. `next/image` with `placeholder="blur"` gives the placeholder; check `complete` on mount, or a cached photo that loaded before the handler never clears (the page's section 20). The hero, every card and the gallery. Loading, not an entrance, so phones too. | The photo shows at once over its placeholder. |
| Card row | Desktop and tablet, for a row that starts below the first screen: once, as it crosses a line 10% above the bottom of the window, each card fades up `--dur-400` on `--ease-enter`, `--stagger` apart, travelling 20, 14, 10, 7 and 5px, each 0.7 of the one before (the page's section 29), so the row settles as one gesture instead of five. The fifth and later go with the fifth: a row is done in 720ms. The heading above it stays. Not on phones, where rows are rails. | Every card in place at load. |
| Hover | Buttons, nav and fields cross-fade fill and colour at `--dur-240` on `--ease-state`; a link's colour at `--dur-100`. A stay card lifts 4px and takes `--shadow-lg`, keyboard focus the same; a trailing arrow slides 4px. Lifts and slides need a mouse (`@media (hover: hover)`). A press moves nothing; the action runs. | Kept, as is. |
| Switch | Where a site has one, the knob slides at `--dur-240` on `--ease-overshoot`, the track's fill on `--ease-state`. The only overshoot on a stay site. | The knob on `--ease-state`. |
| Carousel | A card's photo track slides one photo in `--dur-400` on `--ease-state`; a swipe follows the finger, then settles the same way. The shown dot grows from 6 to 8px (`scale`) at `--dur-240`. | The photo jumps; the dot still grows. |
| Popover | Fades in and moves 8px away from what opened it (down under a field, up when it opens upward), `--dur-320` on `--ease-enter`. Place list, calendar, guests, mega menu. Closes with a fade, `--dur-160` on `--ease-state`. | Opens and closes at once, in place. |
| Sheet | Full screen on phones: moves 12px as it fades in, `--dur-320` on `--ease-enter` (the menu drops from the header, the others rise); a bottom sheet slides up from below its edge while its scrim fades in. Its rows don't stagger. Closes with a fade, `--dur-160` on `--ease-state`. The search sheet, the calendar, filters and the menu; guests as a bottom sheet. | Opens and closes at once. |
| Dialog | A native `<dialog>` opened with `showModal()`: grows from 0.96 as it fades in, `--dur-320` on `--ease-enter`, with `@starting-style` and `allow-discrete` (`brand.css` `.hgm-dialog`); out in `--dur-160`. Filters, amenities, the lead popup. | Opens and closes at once. |
| Lightbox | A native `<dialog>` too. Opacity only, in at `--dur-320` on `--ease-enter`, out at `--dur-160` on `--ease-state`: a full-screen layer that moved would bare the page at its edge. The viewer fades the same way; the next photo shows at once. | Opens and closes at once. |
| Header | Past 8px of scroll its background, colour, border and shadow cross-fade at `--dur-240` on `--ease-state`. Scrolling down past 140px it slides up out of view in `--dur-160` on `--ease-state`; any scroll up brings it back in `--dur-320` on `--ease-enter`. Moves under 6px are ignored; it stays while a menu of its own is open. | The cross-fade stays; it hides and comes back at once. |
| Sticky bar | Slides up from below once the pill has gone, `--dur-320` on `--ease-enter`; down in `--dur-160` on `--ease-state` when the pill is back. The phone sticky search and the book bar. | Shows and hides at once. |
| Hero film | Plays over its poster, the hero photo, with a pause button (rule 6). The title, lead and search never move. | The poster, still. |
| Loading | Skeletons pulse their opacity from 1 to 0.45 and back over 1.4s; the spinner turns. A loop has no place on the scale. | Both stop; the words beside them ("Getting your price") carry it. |

**From the sources: what the system changed**

| hiddengem.media/animation, `brand.css`, Flohom or Aranya | The system |
| --- | --- |
| `brand.css` dialog: 240ms | every panel (popover, sheet, dialog, lightbox) on 320ms, the panel duration in the page's table |
| `brand.css` menu sheet drops 12px and staggers its rows 80ms apart | the sheet moves 12px; its rows don't stagger (no entrances on phones) |
| The page's headline effects (`TextFx`: fade-up, mask-rise, blur-in, scramble) | not on stay sites: headings never move (Aman, 0 of 35) |
| The page's `Reveal` runs motion's `easeOut`, `cubic-bezier(0, 0, 0.58, 1)`; the page itself says it does not match yet | `--ease-enter` |
| The page's Aman re-cut: `cubic-bezier(0.19, 1, 0.22, 1)` and a 700ms photo cross-fade | three curves and the scale, no fourth curve |
| The page's hover demo lifts 6px | 4px, on the grid |
| Flohom: one curve for everything (`cubic-bezier(0.22, 1, 0.36, 1)`), durations from 0.15 to 1.2s set one by one | three curves and the scale, as tokens |
| Flohom: hero search rises 28px, Featured In after it, the logo fades over 1.2s; Aranya: title, lead and search rise 80ms apart | the hero's words and search are still; its photo arrives |
| Flohom: the hero photo drifts (scale 1 to 1.06 over 20s, back and forth) | the photo arrives once and stays put |
| Flohom: section reveals 0.8s over 24px; featured cards 0.5s over 18px, 90ms apart | card rows only: 400ms, 20px down to 5, 80ms apart |
| Flohom: header slides 0.35s both ways | back in 320ms, away in 160ms |
| Flohom: closing is instant | a fade, 160ms on `--ease-state` |
| Flohom: arrow nudge animates `gap`, the featured rail animates `top` | `translate` only |
| Aranya: entrances run on phones | none on phones (phone rule 8, Flohom) |
| Flohom and Aranya: reduced motion stops everything, hovers too | per component; hovers stay |

## Components

Every AI homepage is built from these. Names are what the sites call them.
Each has its deep version after "Deep:", inside `data-surface="deep"`.

- **Header.** Logo, nav at `--text-sm` 500, one primary Book Now at
  `--button-h-md`. Transparent over the hero, then `--bg` with `--shadow-sm`
  once scrolled. Deep: over the hero it is the same; once scrolled it is the
  deep `--bg` with `--ink` and a `--line` rule, and Book Now is the deep
  primary. A dark-headed light site puts `data-surface="deep"` on the header.
- **Buttons.** Primary (`--accent` fill, `--accent-ink` label), secondary
  (outline in `--line-strong`, `--ink` label), and a text link with an arrow.
  Two heights: 40px (`md`, `--text-sm`, 16px sides) and 48px (`lg`,
  `--text-md`, 20px sides). Weight 600. Deep: the primary is a light fill
  under a dark label (Flohom 300 under 975); the secondary keeps its outline,
  now white 24%, on the deep `--bg`; this replaces the old on-deep outline
  button. Disabled stays 50% on both.
- **Hero.** Full-bleed photo or video under a scrim dark enough for white text,
  the H1, a one-line lead, the search pill, and the Featured In row at its base.
  Deep: the same; the photo and scrim set its colours, not the surface.
- **Search pill.** Dates, guests and the Search button (the primary style) on a
  white or frosted panel with `--shadow-xl`. On phones it becomes one "Start
  your search" button and a sheet, and the sticky bottom bar once it scrolls
  away (`stays.md`). Deep: the frosted ring is the same; the row in it turns
  the deep `--bg` with `--ink` values and Search is the deep primary.
- **Featured In.** A `--text-xs` label and press logos 24px high, one colour.
  Deep: the label in `--ink-faint` and the logos in their white version.
- **Stay card.** One photo ratio for every card on the site, name, location,
  guests, beds and baths at `--text-sm`, a "from" price, the whole card a
  link. `--card`, `--radius-card`, `--shadow-sm`, `--shadow-lg` on hover.
  Deep: `--card` is one step lighter than the page, with its `--line` border;
  the hovered name turns the deep `--accent`.
- **Offer card.** Photo with a short title: add-ons, experiences, services.
  Deep: the title in `--ink` on `--card`, or white over the photo's scrim as
  on light.
- **Story.** Copy and a primary or secondary button beside a photo collage or
  video tile. Deep: copy in `--ink` and `--ink-soft`, the deep buttons.
- **Location map.** A static or click-to-interact map (Flohom's
  `ClickToInteractMap`) so it never traps scrolling. Deep: the map provider's
  dark style; not drawn here (`components.html` stands in with 10% sage over
  `--bg`).
- **Local favorites / journal.** Cards for places nearby, or articles (Flohom's
  The Current). Deep: as the stay card.
- **Reviews.** The Elfsight reviews widget, loaded only as it nears the
  viewport (CoHost measured it at about 520KB of script). Deep: set the
  widget's own colours to the deep roles in its editor; it does not read the
  site's tokens. Check its text against the deep `--bg`.
- **Benefits of booking direct.** Three cards: best rates, premium service,
  exclusive offers (CoHost's wording). Deep: the three cards on `--card`; this
  band is a usual place for `data-surface="deep"` on a light site.
- **Instagram.** Elfsight feed, loaded the same way. Deep: photos as they are;
  the heading in `--ink`, the widget's colours set as for Reviews.
- **Plan your stay.** A closing band with one primary Book Now and a photo
  carousel. Deep: the deep primary over the band.
- **Newsletter.** The offer ("Sign up and get $100 off") and the GoHighLevel
  form embed. Deep: the offer in `--ink`; the form's field and button colours
  set to the deep roles (`--input-bg`, `--input-line`, the deep accent) in the
  GoHighLevel form builder, as the embed is styled there, not by the site.
- **Thank-you note.** The owners' photo and a short signed note. Deep: the
  note in `--ink`, the signature in `--ink-soft`.
- **Footer.** Quick menu, stays, contact, socials, legal at `--text-xs`. Deep:
  already the usual dark band; `data-surface="deep"` on the footer replaces
  `--bg-deep` and `--on-deep`, with legal in `--ink-faint` (4.5:1 or more).
- **Mobile sticky search.** See phone rules. Deep: the bar is the deep `--bg`
  with a `--line` top rule and the deep primary.
- **Lead popup.** The site-wide offer popup, once a day. Deep: the dialog on
  `--card` over `--scrim`, its email field on `--input-bg` and
  `--input-line`.

## Homepage section order

The same skeleton runs through every AI homepage read:

1. Header and hero (title, search pill, Featured In)
2. Story or About
3. Stays (featured listings, up to six, then "View all stays")
4. Offers or What we offer
5. Location map
6. Local favorites or the journal
7. Reviews
8. Benefits of booking direct
9. Instagram
10. Plan your stay
11. Newsletter with its offer
12. Thank-you note
13. Footer, with the mobile sticky search on phones

| Site | Order on its homepage |
| --- | --- |
| CoHost (`src/app/page.tsx`, live) | Hero, About, Featured Stays, What we offer, Lifestyle strip, Location, Local Favorites, Testimonials, Benefits, Instagram, Plan your stay, Sign up, Thank you |
| Flohom (`app/page.tsx`, live) | Hero, Story, Listings, Partner pitch, Offers, Location, Testimonials, The Current, Instagram, Plan, Newsletter, Thank you |
| Hostaway template (`app/page.tsx`) | Hero, Story, Cabins, Location, Local favorites, Testimonials, Benefits, Instagram, CTA, Newsletter, Thanks |
| Stay on 30a (`src/app/page.tsx`) | Hero, About, Collections, Location, Beach towns, Local favorites, Testimonials, Benefits, Instagram, Final CTA, Thank you |

A site may drop a section it has nothing for (Flohom has no Benefits band), but
does not reorder the rest.

## Phone rules

1. Side padding 16px; sections 64px top and bottom.
2. Small text reads at 16px: `--text-xs` and `--text-sm` lift on phones (in
   `tokens.css`).
3. Inputs, selects and textareas are 16px below 1024px, or iOS zooms the page
   on focus (CoHost `globals.css`).
4. Hero title at `--display-md` at most; section titles `--display-sm`; both
   keep their pairs.
5. Homepages keep a sticky search or book bar at the bottom. It clears the home
   indicator with `env(safe-area-inset-bottom)` (needs `viewportFit: "cover"`),
   and `html` gets `scroll-padding-bottom` of the bar's height plus 16px.
6. Tap targets at least 44px; section CTAs use the 48px button.
7. Grids fall to one column; card rows become a horizontal scroll-snap rail
   showing one card and the edge of the next.
8. No entrance animations on phones (Flohom turned them off), and none anywhere
   under `prefers-reduced-motion` (Motion, rules 5 and 14).
9. `overflow-x: clip` on `html` and `body`, never `hidden`, so sticky elements
   keep working (CoHost and the Guesty template).

## Do and don't

From Noah's review of Flohom and CoHost (2026-10-30) and the site code.

**Do**

- Use one primary button style per site: same fill, case, radius and height
  steps for the header Book Now, the hero Search and every section CTA.
- Put every font size on the scale, with its line-height pair.
- Keep `--text-xs` (12px) as the floor.
- Keep every padding, margin, gap and height on the 4px grid.
- Pick an `--accent` that clears 4.5:1 under white text, and a deep `--accent`
  that clears 4.5:1 with its label and 3:1 against the deep `--bg` and
  `--card`.
- Turn a section dark with `data-surface="deep"`, and check both surfaces in
  `components.html` before a site takes new brand values.
- Check homepage copy facts against the client (CoHost said "6 Years Hosting"
  and "since 2014", and placed Broken Bow, Oklahoma, in the High Desert).

**Don't**

| Seen | Instead |
| --- | --- |
| Flohom: header BOOK NOW uppercase and tracked, the Search beside it in sentence case | one primary style |
| CoHost: clay "Book Now" in the header and espresso uppercase "SEARCH" in the hero, both primary | one primary style, `--accent` |
| Flohom: Featured In label `0.7rem` (11.2px), vet badge `0.72rem` (11.5px) | `--text-xs` |
| CoHost: `--text-xs: 11px`, `--text-sm: 13px`, body 15px | 12, 14, 16 |
| Hostaway template (Taberg, AwayFrames): sizes like `0.72rem` and `0.78rem` | scale tokens |
| Guesty template (Saluda, Inspired Retreats, Aranya): "every step raised 1px", 13/15/17 up to 73 | the UUI pairs |
| Flohom: `--text-xs` and `--text-sm` both 14px, a step missing | 12 and 14 |
| Flohom: hero title `clamp(36px, 5.2vw, 60px)` at line height 1.06, -3% | `--display-xl` 60/72 at -2%, stepping down by breakpoint |
| Flohom: `.btn` padding `13px 26px`; sections `clamp(56px, 9vw, 120px)` | `--button-h-*` heights; `--section-y` 64/96 |
| CoHost: `.btn-primary` padding `13px 28px` at 12px | the 40 or 48px button at 14 or 16px |
| CoHost: 13 stay cards in four groups before the rest of the homepage | six stays, then "View all stays" |
| A dark mode that follows the visitor's system (`prefers-color-scheme`) | none: a surface is deep only where the site sets `data-surface="deep"` |
| Hexes or `#fff` for a dark band's text and lines | the roles inside `data-surface="deep"`; white only on a photo |

## Where each site stands

From each `globals.css` (local checkouts, see Sources). Display / body faces
and how far the tokens are from this system.

| Site | Display / body | Type scale today | Radius / shadows |
| --- | --- | --- | --- |
| Flohom | Source Serif / Space Grotesk | UUI pairs, `xs` raised to 14 | UUI scale and v8 shadows |
| The Cohost Company | Playfair Display / Montserrat | own: 11, 13, 15, 16, 18, clamps for headings | UUI radius scale, box-shadows set one by one |
| Stay on 30a | Canela / Proxima (Blooming script) | UUI pairs in Tailwind `@theme` (12/18, 14/20) | not compared |
| Stay Saluda | Baskervville / DM Sans, Lora accents | Guesty template: +1px steps, 16 on phones | UUI radius, two dark-theme shadows |
| Inspired Retreats | Playfair Display / DM Sans, Lora accents | Guesty template: +1px steps, 16 on phones | dark-theme `--shadow-card` |
| Treetop Escapes | DM Serif Display / DM Sans | +3px (`xs` 15, `sm` 17), 17 on phones | dark-theme `--shadow-card` |
| Little River Landing | Fraunces / Spectral (serif body) | 12 and 14 tokens, 16 on phones | own `--shadow-card` |
| Paradise Pointe | Lora / DM Sans | no `--text-*` tokens in `globals.css` | own `--shadow-card` |
| Taberg Falls | Playfair Display / Montserrat | 12 to 20 tokens, but 16 sizes set between `0.6rem` and `0.79rem`, such as `0.72rem` (11.5px) | not compared |
| AwayFrames | Playfair Display / Montserrat | Hostaway template copy | not compared |
| Aranya | Forum / Montserrat on its restyle branches; local main checkout still has the template's | template's on main | template's on main |

Next for each site is a fix card on that site: fill the brand slot, swap its
names onto the tokens, then fix its rows in Don't.
