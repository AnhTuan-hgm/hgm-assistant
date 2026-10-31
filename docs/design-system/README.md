# AI sites design system

One design system for every HiddenGem AI client site, built on Untitled UI PRO
v8. Each client brings only its brand: two colour ramps, two fonts, a primary
button fill and its shape. Type, spacing, radius, shadows, components, the
homepage order and the phone rules are the same for all of them.

Noah reads this before any AI site design job. It lives in this hub only, as
Noah's knowledge: it is never committed to a client repo (AnhTuan to Noah,
2026-10-30). A site gets the tokens by a normal fix card on that site.

- `tokens.css`: the tokens, with the brand slot filled with Flohom's values as
  the example.
- This file: how to use them, the components, the homepage order, phone rules,
  do and don't, and where each site stands today.
- `stays.md`: the stay layer Untitled UI lacks (search pill, range calendar,
  guest picker, headers, listing card, search results, listing page; checkout
  and confirmation as reference only), front end only.
- `components.html`: every stay component live at desktop and 390px, on
  `tokens.css`. Open it in a browser from this folder.
- `sites/`: one design study per AI site and template (brand slot, token
  drift, headers, homepage order, results, listing and checkout structure,
  stays.md fit, phone differences, what to fix). Summary under "Where each
  site stands".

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
- `sites/` and "Where each site stands": read later that night from each
  site's GitHub ref, not its local checkout (every local LIVE checkout was
  behind). Where they differ from the lines above, the site file wins.
- Untitled UI PRO v8 values: as Flohom's `globals.css` records them from UUI's
  `theme.css` (type pairs, shadows "verbatim"), and Stay on 30a's `@theme` for
  12/18 and 14/20. UUI's own `theme.css` is not in any repo read here.

Booking, availability, checkout and payment pages and the booking widget are
in `stays.md` as front end and reference only. Restyling them on a live site
is a change to a client's booking flow, which goes to AnhTuan and Leshan,
never through this system (`CLAUDE.md`, Write policy).

## Using it on a site

1. Copy the `:root` blocks and media queries from `tokens.css` into the site's
   `globals.css` (or its Tailwind `@theme`).
2. Fill the brand slot from Ava's brand kit, or from the site's Figma variables.
   Nothing else changes per client.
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

Dark sections use no shadow; separate with `--on-deep-line` instead.

## Components

Every AI homepage is built from these. Names are what the sites call them.

- **Header.** Logo, nav at `--text-sm` 500, one primary Book Now at
  `--button-h-md`. Transparent over the hero, then `--bg` (or `--bg-deep`)
  with `--shadow-sm` once scrolled.
- **Buttons.** Primary (`--accent` fill, `--accent-ink` label), secondary
  (outline in `--line-strong`, `--ink` label), on-deep (outline in
  `--on-deep-line`), and a text link with an arrow. Two heights: 40px (`md`,
  `--text-sm`, 16px sides) and 48px (`lg`, `--text-md`, 20px sides). Weight 600.
- **Hero.** Full-bleed photo or video under a scrim dark enough for white text,
  the H1, a one-line lead, the search pill, and the Featured In row at its base.
- **Search pill.** Dates, guests and the Search button (the primary style) on a
  white or frosted panel with `--shadow-xl`. On phones it becomes one "Start
  your search" button and a sheet, and the sticky bottom bar once it scrolls
  away (`stays.md`).
- **Featured In.** A `--text-xs` label and press logos 24px high, one colour.
- **Stay card.** One photo ratio for every card on the site, name, location,
  guests, beds and baths at `--text-sm`, a "from" price, the whole card a
  link. `--radius-card`, `--shadow-sm`, `--shadow-lg` on hover.
- **Offer card.** Photo with a short title: add-ons, experiences, services.
- **Story.** Copy and a primary or secondary button beside a photo collage or
  video tile.
- **Location map.** A static or click-to-interact map (Flohom's
  `ClickToInteractMap`) so it never traps scrolling.
- **Local favorites / journal.** Cards for places nearby, or articles (Flohom's
  The Current).
- **Reviews.** The Elfsight reviews widget, loaded only as it nears the
  viewport (CoHost measured it at about 520KB of script).
- **Benefits of booking direct.** Three cards: best rates, premium service,
  exclusive offers (CoHost's wording).
- **Instagram.** Elfsight feed, loaded the same way.
- **Plan your stay.** A closing band with one primary Book Now and a photo
  carousel.
- **Newsletter.** The offer ("Sign up and get $100 off") and the GoHighLevel
  form embed.
- **Thank-you note.** The owners' photo and a short signed note.
- **Footer.** Quick menu, stays, contact, socials, legal at `--text-xs`.
- **Mobile sticky search.** See phone rules.
- **Lead popup.** The site-wide offer popup, once a day.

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
   under `prefers-reduced-motion`.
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
- Pick an `--accent` that clears 4.5:1 under white text.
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

## Where each site stands

One design study per site in `sites/`, read 2026-10-30 at night (America/Toronto)
from each repo's GitHub ref after `git fetch`, never the local checkout (every
local LIVE checkout was behind), plus its live homepage, results and one listing
page by plain HTTP. Nothing was rendered in a browser, so no computed style was
measured; checkout, booking and payment routes were not requested live. Each
file says what it did not check.

"Primary fill" is the main button fill as built, with its label's contrast.
"Stay layer" counts the 14 components of `stays.md` (search pill to
confirmation) that match it, partly match or are missing.

| Site | Ref read | Display / body | Primary fill | Type scale | Homepage vs the 13 steps | Stay layer | First front-end fix |
| --- | --- | --- | --- | --- | --- | --- | --- |
| [Flohom](sites/flohom.md) | `main` `3495214` | Source Serif 4 / Space Grotesk | `#527173`, 5.29:1 | UUI pairs, `xs` 14, vw-clamp headings | No Benefits; FLOwnership added; Reviews before The Current | 2 match, 11 partly, 1 miss | Header dropdowns open on click and keyboard focus, not hover only |
| [The Cohost Company](sites/the-cohost-company.md) | `main` `211f5f1` | Playfair Display / Montserrat | `#8D5F52`, 5.40:1 | 11/13/15 tokens unused; vw-clamp headings | All 13 in order, plus a Lifestyle strip | 2 match, 12 partly, 0 miss | One primary button: `#8D5F52` on every non-booking CTA |
| [Stay on 30a](sites/stay-on-30a.md) | `main` `fbbb541` | Canela / Proxima Nova | `#327C72`, 4.93:1 | UUI pairs, stepped per breakpoint | No Offers or Newsletter; Beach towns added | 1 match, 13 partly, 0 miss | One primary button: hero Search uppercase, Start your search another fill |
| [Stay Saluda](sites/stay-saluda.md) | `guesty-migration` `83582d1` (live matches it) | Baskervville / DM Sans | `#4D7040`, 5.66:1 | Template +1px steps, vw-clamp headings | Order kept; no Featured In; 8 stays | 1 match, 13 partly, 0 miss | One primary button: hero Search and Book Now on `#4D7040` |
| [Treetop Escapes](sites/treetop-escapes.md) | `main` `fa611b6` | DM Serif Display / DM Sans | `#4F7A56`, 4.94:1 | +3px steps, `xs` 15, body 17 | Order holds; no Featured In or Offers; 13 stays | 0 match, 14 partly, 0 miss | One primary button: Book Now and Search filled, sentence case |
| [Paradise Pointe](sites/paradise-pointe.md) | `main` `8ff4881` | Lora / DM Sans | `#2A6F9F`, 5.42:1 | Named sizes, body 17, no tokens | All 13 in order; collections and a parallax band added | 0 match, 14 partly, 0 miss | One primary button: Search, Book Now, pills on blue-600 |
| [Inspired Retreats](sites/inspired-retreats.md) | `main` `5d6ef6b` | Playfair Display / DM Sans | `#D7CAD3` with dark ink, 11.63:1 (1.58:1 under white) | +1px text, display steps shifted up | Order kept; no Featured In or Offers | 1 match, 13 partly, 0 miss | One primary button: one fill, one case, 40 and 48px heights |
| [Little River Landing](sites/little-river-landing.md) | `main` `4beae80` | Fraunces / Spectral | `#2E6A74`, 6.12:1 | Own 14 to 68 scale beside the UUI one | Amenities before Stays; no Featured In or Instagram | 1 match, 13 partly, 0 miss | About CTA and sticky Search on teal-400 (3.3:1) |
| [Taberg Falls](sites/taberg-falls.md) | `main` `336ab85` | Playfair Display / Montserrat | `#1F2A1F`, 14.36:1 | 12 to 20 tokens, vw clamps, 11.5px labels | In order; no Offers or Featured In | 2 match, 11 partly, 1 miss | "Where We Are" eyebrow at 3.92:1: use `s1-700` (5.51:1) |
| [AwayFrames](sites/awayframes.md) | `main` `b475a17` (live is other code) | Playfair Display / Montserrat (live: Fraunces) | `#1F2A1F`, 14.36:1 (live `#C09A77`, 2.53:1) | Template copy | Template order; awayframes.com is a different site | 2 match, 11 partly, 1 miss | Put the live site's code on GitHub before any fix card |
| [Aranya Resorts](sites/aranya-stays.md) | `main` `991b77c` (`/` serves the mockup) | Forum / Montserrat | `#A27B5A` with Obsidian label, 5.14:1 (3.81:1 under white) | UUI pairs in px, no phone lift | Hero, story, stays, location; eight steps missing | 0 match, 11 partly, 3 miss | Carry the trip on Netlify's rewritten mockup links (`mockup.js:67`) |
| [Guesty template](sites/template-guesty.md) | `main` `1e7d192` (no live site) | Baskervville / DM Sans | `#4D7040`, 5.66:1 | +1px steps, 16 on phones | No homepage (`app/page.tsx` absent) | 0 match, 8 partly, 6 miss | Swap the +1px type scale for the UUI pairs |
| [Hostaway template](sites/template-hostaway.md) | `main` `3e5b019` (no live site) | Playfair Display / Montserrat | `#1F2A1F`, 14.36:1 | 12 to 20 tokens, vw clamps, 11.5px labels | In order; no Offers or Featured In | 2 match, 11 partly, 1 miss | Move about 140 hard-coded colour lines onto brand slot tokens |

Across the sites:

- One primary button (Do, first line) is in the top three fixes on ten of the
  eleven client sites, and first on six. Aranya is the exception.
- No site matches `stays.md` on more than 2 of its 14 components; nearly all
  the rest are partial matches.
- Featured In is missing from seven homepages (Saluda, Treetop, Inspired
  Retreats, Little River Landing, Taberg, Aranya and the Hostaway template),
  Offers from six (30a, Treetop, Inspired Retreats, Taberg, Aranya and the
  Hostaway template).
- The two templates carry the drift into every new site: the Guesty template
  has the +1px scale and no homepage, the Hostaway template the vw clamps and
  sub-12px labels. Fixing a template once fixes the next site.
- Checkout, booking cards and book bars are described in each file for
  reference; every change there is listed under "Goes to AnhTuan and Leshan".

Next for each site is a fix card on that site: fill the brand slot, swap its
names onto the tokens, then work down its file's "What to fix".
