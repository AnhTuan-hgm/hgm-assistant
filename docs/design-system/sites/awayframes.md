# AwayFrames

`hgmwebteam/awayframes`, read at `origin/main` `b475a17` (2026-08-06) with `git show` only:
one commit, "Initial commit"; `origin/Dev-anhtuan` is the same commit, and so is the local
checkout, which also has two untracked folders (`app/contact`, `app/testimonials`, not read).
The code is the unbranded Hostaway template, "Lush Hollow" (`site.config.ts:27`); PMS
Hostaway and Stripe, both unconfigured (`registry/ai-sites.md`). Live https://awayframes.com
read 2026-10-30, 23:19 America/Toronto (`/`, `/stays`, `/property/og-cabin` and its main CSS
file): it is a Next.js site on Netlify built on the same template family, but it is not this
code (see "Is the live site this code?"). Everything identical to the template is in
[template-hostaway.md](template-hostaway.md); this file lists only what differs. Not checked:
which repo or branch Netlify builds awayframes.com from (no Netlify site in the registry),
computed styles, phones, the untracked folders, Ava's brand kit.

## Is the live site this code?

No. Response headers say `server: Netlify` and `x-powered-by: Next.js`, and the HTML uses the
template's class names (`tf-header`, `h2-hero`, `h2-search`, `h2-card`, `st-grid`,
`pv-photogrid`, `pv-widget`, `tf-footer`), so it grew from this template. But its title is
"Awayframes | 14 A-Frame Cabins Near Yellowstone, Island Park", its only H1 is "Your Modern
A-Frame Sanctuary" in the story section, and it has sections and parts that do not exist at
`b475a17` (`git grep` finds none of `h2-display`, `h2-exp`, `h2-card-gal`, `h2-reviews`,
`h2-plan`, "Yellowstone", "A-Frame"): What We Offer cards, Where Are We Located, a reviews band
with "+100 Reviews", card photo galleries with arrows and dots, Fraunces as the display face.
The live listing page keeps the template's blocks and adds "Guest Reviews"; the live `/stays`
renders its cards on the server, where this code shows "Loading stays...". The live code is
not on GitHub in any ref read here.

## Blob comparison with the template

`git ls-tree -r` at `b475a17` (443 paths) against the template at `3e5b019` (459), path by path:

- Same blob: every other path, including all of `globals.css`, `layout.tsx`, `site.config.ts`,
  `SiteChrome`, `MobileMenu`, `StaysMegaMenu`, `MockupHeroSearch`, `MobileStickySearch`,
  `RangeCalendar`, `StaysSearch`, `app/stays/page.tsx`, `app/property/[slug]/page.tsx`,
  `PropertyView`, `app/confirmation/page.tsx`, `app/api/**` and the rest of `lib/**`.
- Different blob (13): `app/page.tsx`, `app/checkout/page.tsx`, `components/CheckoutFlow.tsx`,
  `app/terms/page.tsx`, `app/admin/page.tsx`, `lib/email-templates.ts`, `package.json`,
  `package-lock.json`, `README.md`, `SETUP.md`, `UPSTREAM.md`, `OPERATIONS.md`,
  `NEW-SITE-CHECKLIST.md`.
- Only in the template (16): `components/TestimonialsCarousel.tsx`, `app/terms/sections.tsx`,
  `app/api/survey/route.ts`, `app/api/admin/surveys/route.ts`, `lib/survey.ts`,
  `lib/rate-limit.ts`, two `.github/workflows`, seven `tests/*`, `vitest.config.mts`.
- Only in AwayFrames: none.

Front-end differences that matter: the homepage testimonials (below), and checkout without
the template's attribution survey and terms dialog (`CheckoutFlow.tsx` is 185 lines shorter,
`app/checkout/page.tsx` 102 lines shorter). Every other front-end file:line in
template-hostaway.md holds here except in `app/page.tsx`: add 11 to the template's line
numbers from `:296` to `:758` (outline button `:591-598` here, `:580-587` there) and 22 from
`:760` on (`.mss` `:967` here, `:945` there).

## Brand slot

The repo carries the template's slot, which is Taberg's (see template-hostaway.md): `b1`
green, `s1` tan, `--accent` `#1F2A1F` (14.36:1), Playfair Display / Montserrat. An AwayFrames
slot needs all of it filled. The live site's values are the nearest record of the brand
(from `live-main.css` and inline styles; confirm against Ava's brand kit, not checked):

| Token | This repo | Live awayframes.com (not this code) |
| --- | --- | --- |
| `--brand` ramp | `b1` green `#FAFBF9` to `#090C09` (`globals.css:1610-1614`) | `b1` grey `#FCFDFD` (25) to `#19191A` (975) |
| `--secondary` ramp | `s1` tan `#FDFBF6` to `#0F0705` (`:1616-1620`) | `s1` sage `#FCFDFC` to `#0A0B09` |
| `--accent` | `#1F2A1F`, 14.36:1 | header Book Now gradient `#C09A77` to `#B3825C` under `#FCFDFD`: 2.53 to 3.29:1, fails; hero Search `#966946`: 4.77:1. Lightest steps that clear 4.5:1: `b1-500 #696D71` (5.22:1), `s1-500 #60715B` (5.24:1) |
| `--font-display` | Playfair Display (`layout.tsx:82-87`) | Fraunces, `next/font` |
| `--font-body` | Montserrat | Montserrat |
| `--radius-button` | `full` (`SiteChrome.tsx:104`) | 9999px on Book Now |
| `--radius-card` | none on stay cards | not checked |
| `--button-case`, `--button-tracking` | mixed (template-hostaway.md) | Book Now sentence case, 16px 500 |

## Token drift from tokens.css

As template-hostaway.md, row for row. The only new rules are the placeholder testimonial:
quote `clamp(1.35rem, 2vw, 1.625rem)` in Cormorant Garamond (`app/page.tsx:774-777`), padding
`49px 32px` off the grid (`:773`), section padding 120px, 72px on phones (`:770`, `:1043`).

## Header

### Desktop
As template-hostaway.md (`SiteChrome.tsx`, `StaysMegaMenu.tsx` are the same blobs).

### Phone
As template-hostaway.md (`MobileMenu.tsx` is the same blob).

## Homepage order

As the template, with step 6 replaced: a static section with the eyebrow "Testimonials",
"What our guests are saying.", one quote "Stay tuned. Our first guests arrive this season."
captioned "Pre-launch placeholder" (`app/page.tsx:295-307`). Order: hero (`:150`), story
(`:181`), cabins (`:202`), location (`:230`), local favorites (`:273`), testimonials (`:295`),
benefits (`:310`), Instagram (`:348`), CTA (`:376`), newsletter (`:391`), thank you (`:443`).

Live (https://awayframes.com, read 23:19): differs. Hero, story, Our Listings, What We Offer,
local favorites, Where Are We Located, What Our Guests Are Saying, Benefits, Follow Us On
Instagram, Plan Your Stay, Sign Up & Get $100 OFF, Thank you, footer.

Against the README's 13 steps: the code misses Offers and Featured In, like the template. The
live site has Offers in place but puts local favorites before the location.

## Results page

Code: as template-hostaway.md. Live: server-rendered cards with a stats line, not this code.

## Listing page

Code: as template-hostaway.md. Live: the same blocks plus "Guest Reviews".

## Checkout page

Reference only. As template-hostaway.md without the attribution survey and the terms dialog
(`components/CheckoutFlow.tsx`, `app/checkout/page.tsx`).

## Against stays.md

Code: as template-hostaway.md, 2 match, 11 partly, 1 miss. The live site was not scored.

## Phone differences

As template-hostaway.md; the placeholder testimonial adds 72px phone padding (`:1043-1044`).

## What to fix

### Front end (a fix card on this site)
1. Put the live site's code on GitHub (in `hgmwebteam/awayframes`) before any fix card: a
   card against `b475a17` changes nothing that is live.
2. On the live code, one primary button that clears 4.5:1: the header Book Now gradient is
   2.53 to 3.29:1 under its label (live HTML, `.tf-book-btn`); the hero Search `#966946`
   (4.77:1) or `b1-500 #696D71` (5.22:1) as `--accent` for both.
3. On this code, everything in template-hostaway.md's front-end list, same files and lines
   (`app/page.tsx` shifted as above).
4. Replace the "Pre-launch placeholder" testimonial with real reviews or drop the section
   (`app/page.tsx:295-307`); if it stays, its quote goes on a `--display-*` pair (`:774-777`).

### Goes to AnhTuan and Leshan
- As template-hostaway.md: booking card, book bar, Availability calendar, checkout Pay
  (`PropertyView.tsx`, `app/checkout/page.tsx`, same blobs or same structure).
- Bringing in the template's checkout survey and terms dialog touches checkout.
