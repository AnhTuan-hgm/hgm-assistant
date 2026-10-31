# Aranya Resorts

Repo `hgmwebteam/Aranya-Stays`, read from `origin/main` at `991b77c` (2026-10-30,
PR #15) in the `Aranya-Stays-LIVE` checkout, whose local `main` is `70cf944`
(2026-10-29) and behind. Live https://aranya-website.netlify.app read 2026-10-30,
23:14 America/Toronto: `/` answers 302 to `/mockup/index.html` (`netlify.toml:24-45`),
so the root serves the static client mockup in `public/mockup/`, not the coming-soon
Home (`app/page.tsx`); `/collab` still serves the coming-soon app. The served
`mockup.css` is byte-identical to the ref; the HTML differs only where Netlify
rewrote links (`cabin.html` became `/mockup/cabin`). PMS and payments: none chosen;
Guesty template family (`direct-booking-template`), its booking engine shipped and
unlinked (`registry/ai-sites.md:54, 79, 360-377`). The mockup is the design target
and is what this file studies; the coming-soon app gets its header and page in brief.
Below, `mockup/` means `public/mockup/`. The README's "Where each site stands" row
for Aranya is out of date: main now carries Forum / Montserrat on UUI pairs. Not
checked: anything in a browser (computed styles, the trip carrying, phone layout),
`checkout.html` and `confirmation.html` live (not requested, by rule), the template's
`/stays` and `/property` pages, `design-system.html` live, Netlify's settings.

## Brand slot

| Token | This site | Source |
| --- | --- | --- |
| `--brand` ramp | Forest. `mockup.css` has one hex, `--forest` #3E5149. A 13-step b1 ramp, #F9FBFA (25) to #0D1110 (975) with Forest at 900, is generated on the design-system page, marked "Pending AnhTuan's OK". The app's `globals.css` still holds the template's green b1 (#FAFBF8 to #090D08) for the unused booking pages | `mockup/mockup.css:15`; `mockup/design-system.html:167-182`; `app/globals.css:25-33` |
| `--secondary` ramp | Copper s1, generated the same way: #FBFAF8 (25) to #140F0B (975), Copper at 500, also pending. Sand #DDD7C7 (page), Charcoal #2C3638 (text), Sage #9CA08A, Obsidian #090D0B and Granite #606060 sit outside both ramps; Sand and Charcoal are listed as open questions | `mockup/mockup.css:14-20`; `mockup/design-system.html:184-211` |
| `--accent` | Copper #A27B5A, built with an Obsidian label: 5.14:1. Under white text it is 3.81:1 and fails; s1-600 #906E50 is the lightest step that clears, 4.63:1 (s1-700 #795C43, 6.13:1). Hover: Forest fill, Sand label, 5.90:1 | `mockup/mockup.css:91-99`; `mockup/design-system.html:193-194, 216-217` |
| `--font-display` | Forum, 400 only (it has no 600). Google Fonts link with `display=swap` in the mockup; `next/font` in the app | `mockup/mockup.css:21`; `mockup/index.html:26`; `app/layout.tsx:10-15` |
| `--font-body` | Montserrat 300, 400, 500, 600 | `mockup/mockup.css:22`; `app/layout.tsx:17-22` |
| `--radius-button` | `md` 8px (`--r-control`) on `.ar-btn`, but `full` on the hero pill's button and the results bar's Search; the app's `.ar-btn` is 2px | `mockup/mockup.css:26, 95, 218, 624`; `app/globals.css:316` |
| `--radius-card` | `2xl` 16px (`--r-card`) | `mockup/mockup.css:28, 350, 563` |
| `--button-case`, `--button-tracking` | `none`, `0`. Nav links and labels (not buttons) are uppercase at 0.16em and 0.2em | `mockup/mockup.css:91-98, 66-67, 144` |

## Token drift from tokens.css

| Area | tokens.css | This site | Source |
| --- | --- | --- | --- |
| Neutrals | `--n-0` to `--n-975`, white page | no grey ramp: Sand page, Charcoal text, lines as Charcoal at 18% and 35%, Granite input borders. The app keeps the template's `--nn-*` (same hexes) and uses none | `mockup/mockup.css:14-20, 382, 471, 556`; `app/globals.css:47-51` |
| Type pairs | UUI pairs | the same pairs set in px: 12/18, 14/20, 16/24, 18/28, 20/30, 24/32, 30/38, 36/44, 48/60, 60/72 | `mockup/mockup.css:48, 66, 72-83` |
| Section titles | `display-md` 36/44, `display-sm` 30/38 on phones | `.ar-h2` 48/60; 36/44 at 1080px and below; 30/38 at 768 and below | `mockup/mockup.css:73, 77, 81` |
| Hero title | `display-xl` 60/72 | 48/60, 36/44, 30/38 (logo-37 above it is the big mark) | `mockup/mockup.css:182-186` |
| Display tracking | -0.02em from `display-md` up | none set | `mockup/mockup.css:71-74` |
| Eyebrow tracking | one value | `.ar-label` 0.2em; nav, field labels, crumbs, chips 0.16em | `mockup/mockup.css:67, 144, 197, 509, 682` |
| Card name | `--text-lg` 600 | `.ar-h3` Forum 24/32 400 | `mockup/index.html:128`; `mockup/mockup.css:74` |
| vw clamps | none for type | none in the mockup; the app sets `.ar-h1` clamp(36px, 5vw, 64px) / 1.08, `.ar-h2` clamp(30px, 3.4vw, 48px) / 1.12, hero clamp(30px, 3.6vw, 48px) | `app/globals.css:304-305, 390` |
| Below 12px | `--text-xs` floor | none in the mockup; the app's "Rendering" tag on every image is 11px | `app/globals.css:363`; `components/Rendering.tsx:23` |
| App sizes | scale only | `.ar-label` 13, nav and `.ar-btn-sm` 15, body 17 / 1.65, lede 19 / 1.7, `.ar-h3` 26 / 1.2, prose h2 28, template tokens +1px (13 to 73) | `app/globals.css:298, 342, 322, 172-173, 307, 306, 507, 77-87` |
| Off-grid spacing | 4px steps | 6, 10, 14, 18, 26, 28, 36 and 52px (pill row, dots gap, button gap and sides, chips, input padding, pill fields, divider, `.ar-card`, facts list, field heights); dots 21px from the bottom. The repo's own design-system page lists most of these | `mockup/mockup.css:92-93, 210-211, 216, 375, 379-380, 439-440, 469, 563, 656, 680`; `mockup/design-system.html:433-436` |
| Section padding | 96, 64 on phones | 112, 72 at 768 and below; cabin page 72/112, 48/72 at 960 and below | `mockup/mockup.css:59, 61, 551, 574` |
| Container | 1280; sides 16, 32 from 768; text 720 | 1240; sides 20, 40 from 769; heads 640, intro 860, split copy 560 | `mockup/mockup.css:23-24, 39-41, 86, 319, 452` |
| Radius | UUI names | same values under own names: control 8, photo 12, card 16, modal 20, chip 9999 | `mockup/mockup.css:26-30` |
| Shadows | xs to 3xl, black | xs, sm, xl, 2xl tinted Obsidian with fewer layers; md, lg, 3xl only on the design-system page. Card hover and calendar use 2xl (system: lg), map pins xl (system: md); the pill ring `0 4px 10px` and phone menu `0 12px 32px` are off scale | `mockup/mockup.css:32-35, 153, 208, 242, 353, 657`; `mockup/design-system.html:30-32` |
| Breakpoints | 768, 1024 | 560, 640, 768/769, 960, 1080, 1680 | `mockup/mockup.css:39-44, 75, 370, 389, 415, 573, 652, 662` |
| Header height | 72, 64 on phones | 88, 72 at 768 and below (app: 64, and 112 at the top of inner pages) | `mockup/mockup.css:37, 43`; `app/globals.css:18, 349` |
| Buttons | 40 and 48 tall, 16 and 20 sides | 44 (`.ar-btn-sm`, 20 sides) and 48 (28 sides) | `mockup/mockup.css:93, 100` |
| Fields | `--field-h` 56 | pill 52 (60 on phones), results bar 56, inputs 52 | `mockup/mockup.css:211, 222, 469, 610` |
| Phone small-text lift | 12 and 14 lift to 16 below 768 | none: labels stay 12 and 14 at every width; the app's tokens lift, but its ar-* classes set px | `mockup/mockup.css:66, 144, 197, 467`; `app/globals.css:138-143, 298` |
| 16px inputs | below 1024 | met: inputs and selects inherit 16px | `mockup/mockup.css:48, 200, 470`; `app/globals.css:471` |
| overflow-x | `clip` on html and body | none set in the mockup; the app uses `clip` | `mockup/mockup.css:46-48`; `app/globals.css:158, 170` |

## Header

### Desktop
Mockup Home (`mockup/index.html:48-64`): a fixed glass bar over the hero, Obsidian at
40% with a 20px blur and Sand text, 55% once past 8px; it hides on the way down past
its own height and returns on the way up over 0.35s (`mockup/mockup.css:129-138`;
`mockup/mockup.js:6-14`). 88px tall. No logo (the hero carries logo-37); four links
(Cabins, Amenities, Gallery, Location) at 14/20 600, uppercase, 0.16em, 32px apart,
44px tall; a Sand ghost "Contact" `.ar-btn-sm` (44px, 8px radius) on the right
(`mockup/mockup.css:100-101, 141-146`). No Book now, no dropdowns, no mega menu.
Other pages (`mockup/cabin.html:45-62`): sticky Sand glass at 72% with a hairline,
logo-26 at 150px, the same links; the cabin page adds a copper "Check availability"
`.ar-btn-sm`, while search, checkout and confirmation have none
(`mockup/search.html:42-58`, `mockup/checkout.html:33-49`).
Coming-soon app (`components/SiteHeader.tsx:22-37`): a fixed Sand bar, 64px, 112px at
the top of inner pages with logo-25 (208px); logo-26 (150px) on Home and once past
24px, then a 1px Granite rule; "Collaborate" at 15px 500 and "Get first word"
(`.ar-btn-sm`: copper, 44px, 15px, 2px radius) (`app/globals.css:316-353`). Live
`/collab` matches.

### Phone
At 768px and below (`mockup/mockup.css:147-163`): links hide; a native `<details>`
menu with a 44px button opens a 220px Sand dropdown (20px radius, 44px rows at 500),
not a sheet, with no scroll lock or focus trap. Home: menu left, Contact right, no
logo. Other pages: logo-26 at 120px left, menu right, the header button hidden. Bar
72px. No search button. App: Collaborate hides, Get first word stays
(`app/globals.css:344-346`); no menu.

## Homepage order

1. Header over the hero: video (photo under reduced motion), logo-37, H1 "Retreat. Reconnect. Remember.", search pill (Check in, Check out, Guests, Check availability) (`mockup/index.html:48-92`)
2. Intro, "Welcome to your sanctuary." (`mockup/index.html:95-101`)
3. The cabins on Forest: four cards in an arrowed row (`mockup/index.html:103-186`)
4. Full-bleed band, "Sauna. Soak. Sleep. Repeat." (`mockup/index.html:188-197`)
5. Amenities: six, Lucide icons over copper rules (`mockup/index.html:199-215`)
6. Gallery on Forest: one tall frame, four small (`mockup/index.html:217-231`)
7. Location: facts beside a placeholder map (`mockup/index.html:233-250`)
8. Contact split: a form that sends nothing, the brand pattern (`mockup/index.html:252-268`)
9. Footer on Forest under Flohom's wave (`mockup/index.html:271-294`)

Live (https://aranya-website.netlify.app/, 302 to `/mockup/index.html`, read 23:14):
matches; only link targets differ. The coming-soon Home (`app/page.tsx:29-121`: hero
with two buttons, intro, cabins, band, Inside grid, Get first word form, footer) is
not reachable at `/` while the redirect stands.

Against the 13-step skeleton: steps 1, 2, 3 and 5 are there, in order, and Contact
and the footer close it. Missing: Featured In in the hero, Offers (Amenities stands
near it), Local favorites, Reviews, Benefits of booking direct, Instagram, Plan your
stay, Newsletter with an offer (the contact form is not one), Thank-you note, and the
phone sticky search. Extra: the photo band, Amenities and Gallery, which sit between
Stays and Location, where Offers would go. Four cabins show, under the six-card cap.

## Results page

`mockup/search.html` (served at `/mockup/search`), styles `mockup/mockup.css:595-673`.
Split under the header, both halves `100dvh` minus the header: the list on the left
half over a 6% Charcoal tint, the map on the right. List pane: "Find your cabin" in
Forum 30/38; a bar of outlined pills 56px tall at full radius (Check in, Check out,
Guests; no Where, one property), a 56px Forest circle with a sliders icon over an
invisible select for sort (Featured, Price up, Price down, Most guests), and Search
(copper, 56px, full radius); bedroom chips 40px tall with live counts (All (4),
1 bedroom (3), 2 bedrooms (1)), the chosen one Forest; Start over at the row's end.
No count line. Cards: the Home card, two across, three from 1680px. Map: a CSS
placeholder with price pins (Sand pills, 14/20 600, `shadow-xl`; Forest and 1.08x
on hover, lit with their card); pins are `tabindex="-1"` inside an `aria-hidden` map
(`mockup/search.html:166-172`); no clusters, preview card, zoom or "Search as I move".
States: empty ("No cabin fits all of that.", Start over); no loading or error state.
With both dates in, each card shows a sample total ("$X total · N nights") made by
the page (`mockup/mockup.js:44-47, 90-92`). At 960px and below the map goes and the
list runs down the page, with no Map button; at 768 Search fills its row; at 560 the
cards are one column. Address: `?in&out&guests`, plus `sort` and `beds`
(`mockup/mockup.js:54-58, 107`).

## Listing page

`mockup/cabin.html` (one sample cabin, A-Frame). Order: crumbs (14/20 600 uppercase),
H1 at 60/72, lede, then the gallery; then two columns, `minmax(0, 1fr)` and 360px,
80px apart (`mockup/mockup.css:551`): About ("Welcome to your sanctuary." at 36/44,
two paragraphs, a four-up facts row all "To confirm"), "In the cabin" (six amenities
in two columns, 44px rows), "Where it is" (facts and a link to Home's Location, no
map); the booking card on the right. Then "Stay in another shape." on a Forest band:
three full cards (`mockup/cabin.html:143-203`), then the footer. No reviews, no
Things to know, no price calendar. Gallery: four equal columns, the first two wide
and two tall, every photo square, 16px gaps, "Show all photos" (Sand `.ar-btn-sm`)
bottom right (`mockup/mockup.css:516-525`); two columns on phones with the button
under them. Photo tour: a full-screen `<dialog>` opened with `showModal()`, a sticky
bar with "A-Frame · 7 photos" and a 44px close, every photo in one column at most
960px wide (`mockup/mockup.css:534-549`; `mockup/mockup.js:334-342`); no viewer with
arrows. Booking card (describe only): `.ar-card`, sticky at the header plus 24px, 28px
padding, a 35% Charcoal border, 16px radius, no shadow; "Check availability" title,
Check in, Check out and Guests as stacked rows between rules, a copper "Check
availability" that opens the checkout picture, "Review your stay before you pay." No
price line or states (`mockup/cabin.html:130-140`; `mockup/mockup.css:563-570`). Book
bar below 960px: fixed bottom, the cabin's name over "Add your dates" (or the dates),
"Check availability" on the right, 12px padding plus the safe area; on phones it opens
the calendar sheet and Done goes on to checkout (`mockup/cabin.html:233-236`;
`mockup/mockup.css:572-585`; `mockup/mockup.js:266-276`). It does not hide at the footer.

## Checkout page

Reference only (booking and money flow). `mockup/checkout.html`, a picture: the site's
Sand header, not its own bar; crumbs and H1 "Confirm your stay"; two columns on the
cabin page's grid (1fr and 360px, 80px apart). Left: Guest details (first, last, email,
phone two up, one up at 560px; a note box), Payment (a dashed placeholder card with a
"Placeholder" chip and pictured card number, expiry, CVC), a note that nothing takes
payment, "Confirm and pay" (a copper link to confirmation) and a terms line. Right:
the sticky summary: a 96px photo, "Your cabin" and the name, check in, check out,
guests, then Price details ($420 × 3 nights, Cleaning fee $150, Taxes, Total (USD) at
18/28 600) and a sample note (`mockup/checkout.html:51-111`). At 960px and below the
summary goes first (`mockup/mockup.css:716-718`). No states, no cancellation policy, no
payment schedule. Confirmation (`mockup/confirmation.html:49-81`): Sand header; a 64px
Forest check, "Booking confirmed", "See you at Aranya.", a booking card with a bold
"Total paid" row, "What happens next", Back to home and a link to the cabin.
- Goes to AnhTuan and Leshan: every line above, and the figures `mockup.js` makes up.

## Against stays.md

| Component | Match / Partly / Miss / n/a | What differs |
| --- | --- | --- |
| Search pill | Partly | Frosted ring round a Sand row, no Where (as stays.md says for Aranya); but Check in and Check out are two fields (one Dates field), ring Obsidian 10% at 8px blur (white 16% at 12px), Flohom's ring shadow (`--shadow-xl`), fields 52px (56), max 750px (800), label "Check availability"; phones get a 2x2 grid inside the pill, not Start your search and a sheet (`mockup/mockup.css:203-226`) |
| Range calendar | Partly | Two months, keys, `role="grid"`, hint line, past days greyed, closes when both are picked, phone sheet with Add dates, month chips, Clear dates and Done: all as stays.md. Differs: ends in Forest with Sand (system: `--accent`), months 308px 56px apart (280, 48), days up to 44px at 16px (40 at 14), no today dot, no Clear on the desktop popover, `shadow-2xl` (lg), no swipe (`mockup/mockup.css:228-315`) |
| Guest picker | Miss | A native select, 1 to 4 guests (`mockup/index.html:87`) |
| Phone sticky search | Miss | No bar on Home |
| Desktop header and mega menu | Partly | Hide on scroll down and back on scroll up as stays.md; 88px (72), nav 600 uppercase tracked (`--text-sm` 500), Obsidian glass over the hero (transparent), no Book now on Home, no Stays menu |
| Phone header and menu sheet | Miss | 44px menu button only; a 220px dropdown, no sheet, no search button, no logo on Home |
| Listing card | Partly | Glass 32px arrows, touch and hover rules, price line, rule, place over 16px-icon facts, lift 4px: as stays.md. Photo 1:1 (4:3), name Forum 24/32 400 (`--text-lg` 600), dots bottom right (centre), no border, hover `shadow-2xl` (lg), name keeps its colour, two links instead of one covering the card, photos loop on swipe |
| Search results page | Partly | Split, chips with live counts, Start over, sort, pins as stays.md; title 30/38 (`--display-xs`), bar 56px (48), no count line, sort an unlabelled icon, pins out of the tab order, no Filters, no Map button below 960, no loading or error state |
| Listing page | Partly | Columns 1fr and 360 as stays.md, 80px apart (64); title block above the gallery (below it), H1 60/72 (`--display-md`), square four-column gallery (`2fr 1fr 1fr` at 2:1), no reviews, map, price calendar or Things to know, full cards on the dark band (compact) |
| Booking card | Partly | Sticky at header plus 24px as stays.md; 28px padding (24), no shadow (`--shadow-xl`), fields stacked (Check in and Check out side by side in a box), no price line, states or promo, calendar opens beside the card (inside it) |
| Book bar | Partly | Fixed bottom, opens the calendar sheet as stays.md; shows below 960 (1024), no price, no Reserve or Pricing states, does not slide away at the footer, safe area unused (no `viewport-fit=cover`) |
| Photo tour | Partly | Full-screen `<dialog>` with a sticky bar as stays.md; one column at every width (two, each fifth full width), close on the right (Back on the left), no viewer |
| Checkout | Partly | Two columns, sticky summary, summary first on phones as stays.md; site header (own bar with Back, logo, Secure), 360px at 80px (380 at 72), no Trip details rows with Edit, cancellation policy, payment schedule or states |
| Confirmation | Partly | Centred label, title and line as stays.md; Sand header (dark bar), cards (a table with a `--bg-deep` caption), no Message your hosts |

## Phone differences

- At 1080px and below: H1 48/60, H2 36/44, hero H1 36/44, the Home cabin row two across, amenities two columns (`mockup/mockup.css:75-78, 183, 389-392, 414`). There is no 1024px step.
- At 960px and below: the cabin and checkout pages go to one column, the booking card gives way to the book bar, the checkout summary goes first; the results map goes and the list runs down the page (`mockup/mockup.css:573-585, 662-667, 716-718`).
- At 768px and below: header 72px with the menu; side padding 20, sections 72; H1 36/44, H2 30/38, hero H1 30/38; the pill becomes a 2x2 grid; the calendar becomes a full-screen sheet with month chips; the Home cabins stack in one column at most 420px wide with no arrows; the band goes 4:5; the gallery two columns; location, contact and footer one column (`mockup/mockup.css:39-44, 79-82, 158-163, 184-187, 219-226, 282-315, 393-398, 404-407, 428-433, 442, 457-461, 500-505`).
- At 560px and below: forms, amenities and result cards one column; `.ar-card` padding 20 (`mockup/mockup.css:415, 476, 589-593, 673, 719-724`).
- Rules met: 3 (inputs and selects at 16px), 4 (hero and section titles 30/38 on phones, in pairs), 8 (no entrance animations; reduced motion stops transitions, the calendar's rise and the hero video, `mockup/mockup.css:726-733`).
- Rule 6 mostly met: menu, `.ar-btn-sm`, row arrows, menu rows and day buttons are 44px and section CTAs 48px; under 44 are the card arrows (32), calendar arrows and month chips, result chips (40) (`mockup/mockup.css:254, 291, 361, 630`).
- Rules broken: 1 (sides 20, sections 72), 2 (no small-text lift), 5 (no bar on Home; the book bar pads by `env(safe-area-inset-bottom)` but no page sets `viewport-fit=cover`, and no `scroll-padding-bottom`: `mockup/index.html:20`, `mockup/cabin.html:17`, `mockup/mockup.css:579`), 7 (the Home cabin row stacks instead of a rail, `mockup/mockup.css:395-397`), 9 (no `overflow-x: clip`).

## What to fix

### Front end (a fix card on this site)
1. Carry the trip on the live links: Netlify serves the mockup's links as `/mockup/cabin` and `/mockup/search` (live HTML, 2026-10-30), which the `.html`-only pattern in `mockup/mockup.js:67` does not match, so card and header links drop the dates and guests (read from the served HTML, not clicked through). Match both forms, and rename `in`, `out` to `checkin`, `checkout` (stays.md, Shared rules).
2. Lift small text on phones: put the 12 and 14px labels, nav, chips, facts and notes on `--text-xs` and `--text-sm` and add the 16px lift below 768 (`mockup/mockup.css:66, 144, 197, 265, 383, 467, 582, 632, 682`; tokens.css phone block, rule 2).
3. Add the phone sticky search to Home, set `viewport-fit=cover` on every page and `scroll-padding-bottom` for the bar (`mockup/index.html:20`; `mockup/mockup.css:579`; stays.md Phone sticky search, rule 5).
4. Search pill to stays.md: one Dates field, a guest stepper popover (bottom sheet on phones) in place of the select, and Start your search with its sheet on phones in place of the 2x2 grid (`mockup/index.html:85-87`; `mockup/mockup.css:203-226`).
5. Header: logo and one primary button (`--button-h-md`) on Home's bar, `--header-h` 72 / 64, nav `--text-sm` 500, and the full-screen menu sheet with search on the right in place of the `<details>` dropdown (`mockup/index.html:48-64`; `mockup/mockup.css:37, 43, 142-157`; stays.md headers).
6. Spacing: `--section-y` 96 / 64 (`mockup/mockup.css:59, 61`), container 1280 with 16 / 32 sides (`23-24, 40`), and the off-grid 6, 10, 14, 18, 26, 28, 36, 52 and 308px values onto `--sp-*`, `--field-h` and `--button-h-*` (Token drift rows above).
7. Type: `.ar-h2` to `--display-md` on desktop (`mockup/mockup.css:73`), `--display-tracking` on Forum from 36px up (`71`), one eyebrow tracking (`67`, `144`, `197`), card names to `--text-lg` (Forum has no 600, so Noah picks Forum 400 or Montserrat 600; `mockup/design-system.html:253`).
8. Results page: a "4 cabins" count and a labelled sort (`mockup/search.html:72`), pins as buttons in the tab order (`166-170`), a Map button below 960 (`mockup/mockup.css:666`), 48px bar pills (`610`), title at `--display-xs` (`605`).
9. Cards and elevation: photo 4:3 (`mockup/mockup.css:354`), dots bottom centre (`375`), a `--line` border, hover and calendar `--shadow-lg` (`242, 353`), pins `--shadow-md` (`657`), move md, lg and 3xl from the design-system page into `mockup.css`; Home cabins as a phone rail (`395-397`); `overflow-x: clip` on html and body (`46-48`).
10. Coming-soon app (`/collab`, `/more-info`, `/privacy`): the 11px Rendering tag to 12, headings off vw clamps onto pairs, 13 / 15 / 17 / 19 / 26px onto the scale, button radius 2 to the mockup's 8 (`app/globals.css:298-322, 342, 363`).

### Goes to AnhTuan and Leshan
- Booking card and book bar on the cabin page: no price line, no pricing, available, not available or error states, no promo, fields not in one box (`mockup/cabin.html:130-140, 233-236`; `mockup/mockup.css:563-585`). Restyle to stays.md only once Aranya chooses a PMS.
- Sample money in the page: `quote()` makes rate × nights plus a $150 cleaning fee plus 10% tax and shows it on result cards, checkout and confirmation (`mockup/mockup.js:44-47, 90-92, 303-310`); a real build shows the PMS quote, never a page-made sum (stays.md, Shared rules).
- Checkout and confirmation layout against stays.md (own bar, 380px summary, Trip details with Edit, cancellation policy, payment schedule, states; dark confirmation bar, details table, Message your hosts) (`mockup/checkout.html:51-111`; `mockup/confirmation.html:49-81`).
- The template's booking engine still ships on main and is unlinked: `app/checkout`, `app/confirmation`, `/stays`, `/property/[slug]` and the scheduled functions, including `process-second-charges` (`registry/ai-sites.md:367-376`; `netlify.toml:72-75`).
