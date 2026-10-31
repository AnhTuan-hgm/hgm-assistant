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
