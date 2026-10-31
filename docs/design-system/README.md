# AI sites design system

One design system for every HiddenGem AI client site, built on Untitled UI PRO
v8. Each client brings only its brand: two colour ramps, two fonts, a primary
button fill and its shape. Type, spacing, radius, shadows, components, the
homepage order and the phone rules are the same for all of them.

Noah reads this before any AI site design job. It lives in this hub only, as
Noah's knowledge: it is never committed to a client repo (AnhTuan to Noah,
2026-10-30). A site gets the tokens by a normal fix card on that site.

- `tokens.css`: the tokens, with the brand slot filled with Flohom's values as
  the example, the deep surface set behind `data-surface="deep"`, and the
  motion tokens.
- This file: how to use them, motion, the components, the homepage order,
  phone rules, do and don't, and where each site stands today.
- `stays.md`: the stay layer Untitled UI lacks (search pill, range calendar,
  guest picker, headers, listing card, search results, listing page; checkout
  and confirmation as reference only), front end only, each with its motion.
- `components.html`: every stay component live at desktop and 390px, on the
  light and the deep surface, with every token pair and every text measured
  against WCAG AA in the browser, and each motion with a Replay button and a
  Reduced motion switch. Open it in a browser from this folder.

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
- Motion, read 2026-10-30 (late evening): Flohom LIVE `app/globals.css` and
  the styles in `components/SiteChrome.tsx`, `HeroSearch.tsx`,
  `RangeCalendar.tsx`, `MobileStickySearch.tsx`, `StaysMegaMenu.tsx`,
  `FeaturedListings.tsx` and `app/page.tsx`, all the same as `origin/main` at
  `3495214`; and the Aranya mockup's `public/mockup/mockup.css` and
  `mockup.js` in the `Aranya-Stays-wt-motion` worktree (branch
  `fix/aranya-motion`), read as uncommitted work in progress, so they may
  still change. Aranya's comments cite hiddengem.media/animation for its
  rules; that page and its `brand.css` were not read in this pass.

Booking, availability, checkout and payment pages and the booking widget are
in `stays.md` as front end and reference only. Restyling them on a live site
is a change to a client's booking flow, which goes to AnhTuan and Leshan,
never through this system (`CLAUDE.md`, Write policy).

## Using it on a site

1. Copy the `:root` blocks, the `[data-surface="deep"]` block and the media
   queries from `tokens.css` into the site's `globals.css` (or its Tailwind
   `@theme`).
2. Fill the brand slot from Ava's brand kit, or from the site's Figma variables,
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

Motion shows where a thing came from and where it went, then gets out of the
way. The timing is HiddenGem's own: the 80ms duration scale and the enter and
state curves the Aranya mockup takes from hiddengem.media's `brand.css`. What
moves, and when, is Flohom's, as it runs live, moved onto that scale. In
`components.html`, "Motion" plays each one with a Replay button, and its
Reduced motion switch turns the whole page still, frames included.

| Token | Value | Use |
| --- | --- | --- |
| `--dur-exit` | 160ms | anything closing or leaving |
| `--dur-state` | 240ms | hover, press, carousel dots; a popover or menu opening |
| `--dur-panel` | 320ms | sheets, dialogs, the lightbox; the header and sticky bar coming back |
| `--dur-enter` | 400ms | hero load, section reveal, a carousel slide |
| `--stagger` | 80ms | between the items of one entrance |
| `--rise` | 20px | how far an entrance travels |
| `--ease-enter` | `cubic-bezier(0, 0, 0.2, 1)` | arriving: entrances, popovers, sheets |
| `--ease-state` | `cubic-bezier(0.4, 0, 0.6, 1)` | on screen and changing: hover, slides, the header turning solid |
| `--ease-exit` | `cubic-bezier(0.4, 0, 1, 1)` | leaving: starts slow, speeds away |

Under `prefers-reduced-motion` the durations in `tokens.css` drop to 0.01ms
and `--rise` to 0.

**Rules**

1. **Transform and opacity only.** What moves, moves by `translate`, `scale`
   and `opacity`. Never animate width, height, top, left, margin, padding or
   gap: they lay the page out again on every frame. Colour, border and shadow
   may cross-fade on hover and state, at `--dur-state`.
2. **Exits are faster than entrances.** Whatever closes or leaves takes
   `--dur-exit` on `--ease-exit`: the guest has decided, so it gets out of the
   way. A popover, sheet or lightbox closes with a fade only. This holds for
   the header and the sticky bar too.
3. **Motion never delays a booking tap.** Search, Book now, Check availability
   and Reserve act on the press: no animation before the page changes, no exit
   to wait for, no press effect that holds the click. An entrance never hides
   them: what is on the first screen at load is never held at opacity 0, the
   hero's search takes taps from its first frame, and nothing animates
   `pointer-events` or `visibility` on them.
4. **No scroll-jacking.** The page scrolls at the visitor's speed: no
   smooth-scroll library, no wheel or touch capture, no snapping the page, no
   parallax or pinned scenes tied to the scroll position. Scrolling only
   starts a motion (a reveal, the header hiding); it never drives one frame by
   frame. `scroll-behavior: smooth` is for in-page links only. A rail of cards
   may snap inside itself.
5. **Reduced motion is a still page.** Under `prefers-reduced-motion: reduce`
   nothing moves: every section is in place at load, popovers and sheets appear
   and go at once, the carousel jumps, the header and the sticky bar show and
   hide without sliding, cards don't lift, skeletons hold still, smooth
   scrolling is off. A hero film gives way to its still image (its poster, or
   the photo it plays over), never to a blank.
6. **Phone rule 8 stays.** No entrances on phones (below 768px): no hero load,
   no section reveal; every section renders settled. What answers a tap
   (popovers, sheets, the carousel, the lightbox) and the header and sticky bar
   still move on phones.
7. **A film can be paused.** A hero film that loops past five seconds needs a
   pause button (WCAG 2.2.2). Aranya's mockup loops its film with no control;
   Flohom's hero was not checked for one.

**What moves**

| Motion | How |
| --- | --- |
| Hover | Buttons and nav cross-fade their fill and colour at `--dur-state` on `--ease-state`. A stay card lifts 4px and takes `--shadow-lg`; keyboard focus lifts it the same. A trailing arrow slides 4px right. Lifts and slides are for a mouse only (`@media (hover: hover)`). A press does not move anything; the action runs. |
| Header solid | Past 8px of scroll, background, colour, border and shadow cross-fade at `--dur-panel` on `--ease-state`. |
| Header hide on scroll | Scrolling down past 140px it slides up out of view (`translate` -100%) in `--dur-exit` on `--ease-exit`; any scroll up brings it back in `--dur-panel` on `--ease-enter`. Moves under 6px are ignored. It stays while a menu of its own is open. |
| Hero load | Once, on load: the title, the lead, then the search pill fade up into place, `--dur-enter` on `--ease-enter`, `--stagger` apart, travelling 20, 14 and 10px. The photo or film behind stays put. Desktop and tablet only. |
| Section reveal | A section's heading and its card grid, only when they start below the first screen, fade up once as they cross a line 10% above the bottom of the window: `--dur-enter` on `--ease-enter`, the items `--stagger` apart, each travelling 0.7 of the one before (20, 14, 10, 7, 5px). The fifth and later go with the fifth, so a row is done in 720ms. Eyebrows, leads and body copy never move. Desktop and tablet only. |
| Carousel | A card's photo track slides one photo in `--dur-enter` on `--ease-state`; a swipe follows the finger, then settles the same way. The shown dot grows from 6 to 8px (`scale`) at `--dur-state`. |
| Popover | Fades in and moves 8px away from what opened it (down under a field, up when it opens upward) in `--dur-state` on `--ease-enter`. Place list, calendar, guests, mega menu. |
| Sheet | A full-screen sheet rises 24px as it fades in, `--dur-panel` on `--ease-enter`; a bottom sheet slides up from below its edge while its scrim fades in. The search sheet, the calendar, filters and the menu on phones; guests as a bottom sheet. |
| Dialog | Rises 8px as it fades in, `--dur-panel` on `--ease-enter`. Filters, amenities, the lead popup. |
| Lightbox | Opacity only, in at `--dur-panel` on `--ease-enter`: a full-screen layer that moved would bare the page at its edge. The viewer fades the same way; the next photo shows at once. |
| Sticky bar | Slides up from below once the pill has gone, `--dur-panel` on `--ease-enter`; down when it is back. The phone sticky search and the book bar. |
| Loading | Skeletons pulse their opacity from 1 to 0.45 and back over 1.4s; the spinner turns. Both stop under reduced motion, where the words beside them ("Getting your price") carry it. |

Every one of them leaves by rule 2.

**From the sources: what the system changed**

| Flohom (or Aranya) | The system |
| --- | --- |
| One curve for everything (`--ease-soft`, `cubic-bezier(0.22, 1, 0.36, 1)`), and durations from 0.15 to 1.2s set one by one | the 80ms scale and three curves, as tokens |
| Reveals 0.8s over 24px; featured cards 0.5s over 18px, 90ms apart | 400ms, 20px down to 5, 80ms apart up to the fifth (Aranya) |
| Hero search rises 28px at 120ms, Featured In at 240ms; the logo fades over 1.2s | title, lead, search: 400ms, 80ms apart, 20, 14 and 10px (Aranya) |
| The hero photo drifts (scale 1 to 1.06 over 20s, back and forth) | the photo stays put; a film is the motion (Aranya) |
| Header slides 0.35s both ways (Aranya 320ms both ways) | back in 320ms, away in 160ms |
| Calendar popover rises 8px towards its field; the mega menu drops 6px | every popover moves 8px away from what opened it |
| Closing is instant (Flohom), or 160ms on the state curve (Aranya's lightbox) | 160ms on `--ease-exit`. Neither source has an exit curve; this is Material Design's accelerate curve |
| Arrow nudge animates `gap`; the featured rail animates `top` | `translate` only |
| Card photo track 0.55s (Aranya 400ms) | 400ms |
| Aranya: entrances run on phones | none on phones (phone rule 8, Flohom) |
| Aranya: the booked tick overshoots (`--ease-overshoot`) | left out: confirmation is reference only |
| Reduced motion: each stops its own transitions and drops the film | the same, plus the durations drop in `tokens.css` |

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
   under `prefers-reduced-motion` (Motion, rules 5 and 6).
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
