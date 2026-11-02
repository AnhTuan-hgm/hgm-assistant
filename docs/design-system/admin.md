# Admin dashboard

Every AI client site keeps a back office at `/admin`: the owner and the team
see revenue, reservations and arrivals there, and work the site's coupons,
listings and survey. Today each site has its own version of it. This file is
the one standard they move to: the shell, the top bar, the Needs attention
strip, the Overview, the tables and the sign-in screen, on the tokens in
`tokens.css` and the rules in `README.md`. `components.html` shows it live in
"Admin dashboard", at desktop and at 390px, on the light and the deep surface.

Lucas's team builds it into each site (Web Team Sync, 2026-11-02), in two
batches: first the nine sites on Taberg's shell, then Stay on 30a on its own.

## Front end only

The standard changes how the dashboard looks and where things sit. It does not
change what anything does:

- **Sign-in method.** Each site keeps its own (four today, "Where each site
  stands"). The standard gives the sign-in screen one look; the method, the
  session length and the allowlist are Leshan's call. At the Web Team Sync he
  asked for a stronger sign-in, such as Google, wherever the dashboard manages
  API keys. Nothing here designs that.
- **Coupons, Payments and Listings.** Restyled only. Every button, field and
  request keeps what it does, and Payments shows what the site's payment code
  already records. A change to what they do is a change to the site's booking
  and money flow, which goes to AnhTuan and Leshan, never through this system
  (`CLAUDE.md`, Write policy).
- **The numbers.** Each Overview number is counted the way the site counts it
  now. The standard sets their order and their look, not their sums.
- **What is flagged.** The Needs attention strip shows only what the site's
  admin already flags. Adding a flag is booking logic, so it goes to Leshan.

Before each site's change ships, the team checks it for booking, money or
other flow changes, and anything there goes to Leshan (Web Team Sync).

## Sources and as-of

- **Every site's `/admin`, read 2026-11-02 by Noah** and handed back in
  Sophia's chat at 11:57 AM (America/Toronto), after the Web Team Sync: the
  tabs, the Overview numbers, the look and the sign-in of 11 sites. Code
  only, from local checkouts that may be behind GitHub; no live `/admin` page
  was opened, as each needs a sign-in. Stay Saluda has no local copy. The two
  templates and Paradise Pointe's LIVE folder could not be opened (their
  folder names end in a space), so AwayFrames, Aranya and Paradise's weddings
  working copy stood in for them.
- **Read again for this file, 2026-11-02**, local checkouts, not compared with
  GitHub:
  - Little River Landing LIVE `app/admin/page.tsx`: the tabs (`:1775`), the
    shell and drawer (`:1863`), the Overview (`:413`), the table pager
    (`PAGE_SIZE = 25`, `:342`), the "Updated" control (`:250`), the sign-in
    screen (`:300`) and its styles (`:2070` to `:2530`).
  - Flohom LIVE `app/admin/page.tsx`: the Overview order and the tax row
    (`:326` to `:347`).
  - Stay on 30a LIVE `src/app/admin/page.tsx`: the anomaly queue (`:8`,
    `:715`) and the "Updated" control with its 30-second refresh while the
    tab is visible (`:179`, `:291`).
- Sign-in methods: `registry/ai-sites.md` (hand-written 2026-10-30), each
  site's "Admin auth" line.

## Shared rules

- **Breakpoints** as the stay layer (`stays.md`, Shared rules): the sidebar
  shows from 1024px; below it, the sidebar is a drawer from a menu button.
  Phone rules apply below 768px.
- **Surfaces.** The sidebar is `data-surface="deep"`: the client's brand
  ramp at its darkest, the sidebar every site has today. The working area is
  light: `--bg-soft` behind `--card` cards, the top bar on `--bg`. A
  dark-first site puts `data-surface="deep"` on the dashboard's root as well;
  nothing else changes, as everything uses roles.
- **Type** on the scale only, with its pairs (README, Type). The 11px
  eyebrows and 13px subtitles the sites carry today go to `--text-xs` and
  `--text-sm`. Numbers use tabular figures.
- **Colour** from the roles only. The chart, the bars and the pills read
  `--accent`, `--line` and the status pairs; no hex in a component.
- **One stylesheet.** The admin's styles live in one CSS file the admin
  layout imports (`app/admin/admin.css`), not in a `<style>` block inside the
  page, as every site but 30a has them today.
- **Motion** (README, Motion). Hover and state at `--dur-240` on
  `--ease-state`. The drawer is a sheet: it moves 12px from its edge as it
  fades in, `--dur-320` on `--ease-enter`, with `--scrim` fading in behind,
  and fades out in `--dur-160` on `--ease-state`. Nothing enters: tiles,
  cards, the chart and the tables are in place at load; loading is the
  skeleton's pulse. **Reduced:** the drawer and its scrim open and close at
  once; hovers stay; the skeleton holds still beside "Loading".
- **Phones.** Every tap target 44px or more; inputs 16px (README, Phone
  rules).

## Tokens it adds

In `tokens.css`, beside the stay layer's success and error.

| Token | Light | Deep | Use |
| --- | --- | --- | --- |
| `--warning`, `--warning-bg` | Untitled UI warning 700 `#B54708` on 50 `#FFFAEB` | warning 400 `#FDB022` on 950 `#4E1D09` | the Needs attention strip, warning pills |

Like the success and error pairs, these are Untitled UI's published palette,
not read from a repo here; `components.html` measures both against AA.

## Shell

- **Sidebar.** 240px, full height, sticky, `data-surface="deep"`, a `--line`
  rule on its right edge.
  - Top: the client's logo (drawn for the dark ground, as Little River
    Landing's note says theirs is) and "Administration" at `--text-xs` in
    `--ink-faint`, over a `--line` rule.
  - Then the tabs in four groups. A group label is `--text-xs` 600, uppercase,
    in `--ink-faint`. A tab is a button 40px tall (44px in the drawer on
    phones), a 20px icon and its name at `--text-sm` 500 in `--ink-soft`; on
    hover `--card` and `--ink`; the open tab has `aria-current="page"`,
    `--card`, `--ink`, weight 600, its icon in `--accent` and a 3px `--accent`
    bar at its left edge.
  - At the bottom, over a `--line` rule: "Back to site" with a left arrow, the
    signed-in email in `--ink-faint`, and Sign out (secondary).
- **Groups, in this order.** A site shows only the tabs it has, and a group
  with none of them does not show.

| Group | Tabs, in this order | Who has them today |
| --- | --- | --- |
| Main | Overview, Reservations, Payments, Coupons, Listings, Sync | every site; no Payments on 30a (Guesty Pay); Sync only on 30a |
| Insights | Survey | Little River Landing, Inspired, Treetop, Flohom, 30a |
| Content | Emails, Influencers, Redirects, Studio | Emails AwayFrames; Influencers and Redirects 30a; Studio Flohom's Content Studio link |
| Help | Support, Guide | Support Flohom; Guide 30a |

  30a's Bookings tab takes the name Reservations. Flohom's "Payment (new)"
  (Noah: a buy-now-pay-later plan, not a tool) is about payments, so where it
  sits and what it says is Leshan's call; until he says, it stays as Flohom
  has it, after Payments.
- **Below 1024px.** The sidebar leaves the page. The top bar gets a 44px menu
  button at its left (`aria-expanded`), which opens the sidebar as a drawer:
  the same contents, `min(300px, 84%)` wide, `--shadow-2xl`, `--scrim`
  behind, a 44px close at its top right. Picking a tab, the close, the scrim
  or Esc closes it, and focus goes back to the menu button. Tab stays inside
  while it is open and the page does not scroll behind it.

## Top bar

On every tab, sticky at the top of the working area: `--bg`, a `--line` rule
under it, 20px by 32px padding (12px by 16px on phones).

- The tab's eyebrow (`--text-sm` uppercase in `--ink-faint`: Dashboard,
  Bookings, Finance, Promotions, Properties, Insights), its name as the page's
  `h1` (`--display-sm` in the display face; `--display-xs` on phones), and one
  line saying what the tab is for in `--ink-soft`, hidden on phones. The
  eyebrows and lines are Little River Landing's (`TAB_META`).
- At the right, **Updated and Refresh**: one secondary button with a refresh
  icon and "Updated 2:32 PM", the time the tab's data last came in. A tap
  fetches again, and the button reads "Refreshing" with its icon turning
  until the data is in. The tab also fetches again every 30 seconds while it
  is visible and when the window gets focus back, as 30a and Little River
  Landing do. Its name is "Refresh. Updated 2:32 PM". On phones it shows the
  time only.
- Sign out lives in the sidebar, not here.

## Needs attention strip

Above every tab's content, the first thing under the top bar, when the site's
admin has flagged something. When nothing is flagged, there is no strip and
no empty box.

- A band on `--warning-bg` with a `--line` border at `--radius-xl`: an alert
  icon in `--warning`, "Needs attention" (600), then one line per kind of
  flag in `--ink`: what it is, with its count ("2 charges didn't match the
  amount the guest was shown"), and a text link to where it is dealt with
  (Review). `role="region"` with the name "Needs attention"; a new flag that
  arrives on a refresh is announced once through a polite live region, as
  30a's announcer does.
- 30a's anomaly queue moves into it: its items, its words, its link to the
  booking. The other sites put there only what they flag today; anything new
  goes to Leshan first.
- Status colour is never alone: the icon and the words carry it.

## Overview

Top to bottom, the same on every site:

1. **The four numbers**, four across (two across below 1024px):
   **Revenue**, **This month**, **Balances queued**, **Reservations**. Little
   River Landing's order, which its code calls Taberg's. Each is a tile:
   `--card`, a `--line` border, `--radius-xl`, `--shadow-xs`, 20px padding
   (16 on phones); its label at `--text-sm` 500 in `--ink-soft`; the value at
   `--display-sm` (`--display-xs` on phones) 600 in the body face; one line
   under it in `--ink-faint` saying what it counts, in the site's words
   ("Collected and upcoming balances", "7 upcoming charges", "9 active · 6 of
   6 properties live"). A site that counts direct bookings only says so in
   that line ("Direct bookings, collected and queued"), as Flohom's "Direct
   Revenue" does today. A site without one of the four (30a has no balances
   of its own) leaves its tile out; it never shows a zero it did not count.
2. **A site's own row**, where it has one, under the four, in the same tiles
   with the value at `--display-xs`:
   - Tax, on the Hostaway sites (Taberg, AwayFrames, Flohom): Tax collected
     over 12 months, one tile per tax line the bookings carried (City tax,
     Sales tax), and Tax this month. Shown only once there is tax, as Flohom
     does.
   - 30a: Upcoming, In house, Open inquiries, Canceled.
   - Little River Landing's Promotions line ("3 coupon redemptions · $240 in
     discounts given") stays as one line on a card, where a site has it.
3. **Revenue chart**, last 12 months, full width ("Chart", below).
4. **Top properties** and **Upcoming check-ins** side by side (one column
   below 1024px), each a `--card` card with its title at `--text-lg` 600:
   - Top properties: up to five, ranked by revenue. Each row: its rank in
     `--ink-faint`, the name, the amount right-aligned, and under them an 8px
     bar at full radius, `--accent` on a `--bg-inset` track, its length
     against the first property's. Empty: "No revenue yet".
   - Upcoming check-ins: the next 7 days (a "Next 7 days" tag at the title's
     right). Each row: the guest's name (600), then dates, nights and the stay
     in `--ink-faint`, and a status pill at the right. Empty: "No arrivals in
     the next 7 days".

## Chart

One series, so no legend: the title names it ("Revenue", "Last 12 months").

- A line at 2px in `--accent` with the area under it in `--accent` at 12%,
  over four gridlines in `--line` with their values at the left ($0, $10k,
  $20k, $30k) and month names along the bottom, both `--text-xs` in
  `--ink-faint`. The top gridline is the next round step above the highest
  month. Phones show every other month's name.
- **Hover and keyboard.** Each month is a column the full height of the
  chart, and a focusable button named "October 2026, $18,400". Hovered or
  focused, it shows a 1px `--line-strong` crosshair, a 10px `--accent` point
  ringed with 2px of `--card`, and a tooltip above the point (`--ink` with
  `--bg` text, `--radius-md`, `--text-xs`): the month and the amount. The
  first and last tooltips align to their edge so they never leave the card.
  Those twelve named buttons are the chart's text alternative.
- The colours are set in CSS (`stroke: var(--accent)`), never as SVG
  attributes; Little River Landing hard-codes its gradient because an SVG
  `stopColor` did not take the token, so the area is a flat fill at 12%
  instead of a gradient.
- The current month is drawn to date and its name says so ("Nov, to date").
- It draws at once: no line animation, under any motion setting.

## Tables

Reservations, Payments, Coupons, Listings, Survey answers and the rest are
one table, the same on every tab. It sits in a `--card` card with no padding
of its own.

- **Tools row** (16px by 24px): a search field (`--input-bg`, `--input-line`,
  a search icon, "Search guest, stay or code", 40px tall, 44 on phones), the
  tab's filters as selects ("All statuses"), and the count at the right in
  `--ink-faint` ("112 reservations"). On phones the search takes its own row.
- **Header**: `--bg-soft`, `--text-xs` 600 in `--ink-soft`, 12px by 24px.
- **Rows**: 16px by 24px, a `--line` rule between, `--text-sm`; hover
  `--bg-soft`. The first column is the record's name in 600 with its code or
  email under it in `--ink-faint`. Amounts, counts and dates right-aligned in
  tabular figures where they are numbers. Status is a pill after the data
  columns; row actions (Edit, Resend, Copy link), where a tab has them, come
  last, as small secondary buttons, each doing what it does today.
- **Pills.** Full radius, `--text-xs` 600, a 6px dot and the word: success
  (`--success` on `--success-bg`: Confirmed, Paid, Active), warning (Balance
  due, Expiring), error (`--error` on `--error-bg`: Failed, Declined), and
  neutral (`--ink-soft` on `--bg-inset`: Cancelled, Queued, Draft, Expired).
  The site's own status words stay; the standard only picks the tone by
  meaning. The word always shows, so colour is never alone.
- **25 a page**, as Little River Landing: under the table "1 to 25 of 112" in
  `--ink-faint` and Previous and Next (secondary; disabled at the ends).
- **Loading**: the real column headers over six skeleton rows, with
  "Loading" beside a spinner in a polite live region (Little River Landing's
  `TableSkeleton`). **Empty**: the reason in a line ("No reservations match
  'Lee'") and a way out (Clear search). **Error**: an alert on `--error-bg`
  with Try again; the search and filters stay.
- **Phones (below 768px)**: each row becomes a card: the name and its pill on
  the first line, then each other column as its label in `--ink-faint` and
  its value, then the actions full width. The header row is kept for screen
  readers only. Because a table's `display` changes on phones, the table, its
  row groups, rows, headers and cells carry their roles (`role="table"`,
  `rowgroup`, `row`, `columnheader`, `cell`) so Safari still reads it as a
  table. Little River Landing scrolls the table sideways at 660px instead.

## Sign-in screen

One look on every site, whatever the method behind it.

- `--bg-soft` page, a centred column at most 400px wide, 24px from the top
  of a short phone and centred on a tall screen.
- The logo on a deep tile (`data-surface="deep"`, `--radius-xl`, 16px by
  20px padding), as Little River Landing gives its logo the dark ground it
  was drawn for.
- "Administration", the eyebrow, in `--ink-faint`.
- A `--card` card (`--line` border, `--radius-2xl`, `--shadow-lg`, 32px
  padding, 24 on phones) holding the method's fields in the checkout's style
  (`.form`: 44px, 16px text, `--input-bg`, `--input-line`, a `--focus-ring`
  edge): Password with a Show button for a password site; "Continue with
  Google" (secondary, full width) and an email field for a link where a site
  has them. Then the one primary button, large and full width, in the site's
  button style ("Sign in", not "ENTER DASHBOARD"). A wrong password or a
  failed link shows a line in `--error` under the field.
- "Restricted access" under the card at `--text-xs` in `--ink-faint`.
- The sign-in screen never says which part of a login was wrong beyond what
  the site says today, and never adds a field the method lacks.

## Where each site stands

Tabs and Overview from Noah's read, 2026-11-02; sign-in from
`registry/ai-sites.md`. "As LRL" is Little River Landing's set: Overview,
Reservations, Payments, Coupons, Listings, Survey.

| Site | Tabs today | Overview today | Sign-in (stays as it is) | Batch |
| --- | --- | --- | --- | --- |
| Little River Landing | as LRL | Total Revenue, This Month, Balances Queued, Reservations; Promotions line; chart; Top Properties; Upcoming Check-ins (read) | password, 400-day session cookie | 1 |
| Inspired Retreats | as LRL | Revenue, This month, Reservations | password, 400-day session | 1 |
| Treetop Escapes | as LRL | the same | password, 400-day session | 1 |
| Paradise Pointe | as LRL, no Survey | the same | password, 400-day session | 1 |
| Stay Saluda | not read (no local copy) | not read | password, 400-day session (registry, `guesty-migration`) | 1 |
| Aranya | as LRL, no Survey | the same | password, 7-day session; `/admin` not linked | 1 |
| Taberg Falls | as LRL, no Survey | the same, plus a tax row | password kept in the browser's sessionStorage and sent with each request | 1 |
| AwayFrames | as Taberg, plus Emails | the same, plus a tax row | as Taberg (a template copy) | 1 |
| Flohom | the five, plus Survey, Support, "Payment (new)" and a Content Studio link | Direct Revenue, Direct This Month, Reservations, Balances Queued, then the tax row once there is tax (read) | password, plus an email link (15-minute link, 12-hour session) that is off unless `ADMIN_EMAIL_SIGNIN=1` | 1 |
| Stay on 30a | Overview, Bookings, Listings, Influencers, Redirects, Coupons, Survey, Sync, Guide; no Payments (Guesty Pay) | Revenue, This month, Reservations, plus Upcoming, In house, Open inquiries, Canceled; the anomaly queue above every tab | password, Google and a magic link, behind an allowlist; 400-day session | 2, on its own |

Look: every site but 30a copies Taberg's dark sidebar, with its styles inside
the admin page and sizes off the scale; Little River Landing's revenue line
is still CoHost's clay `#8D5F52` (Noah, and read). 30a is a separate build.

Sign-in, the coupon, payment and listing controls, and what each site flags
go to Leshan (above), not into a site's admin card.

## From the sources: what the system changed

| Seen | The system |
| --- | --- |
| Little River Landing: sidebar 232px; drawer below 880px | 240px; drawer below 1024px, the shared breakpoint |
| Little River Landing: every tab under one "Main" label | Main, Insights, Content, Help |
| Eyebrows and labels 11px, sublines and the email 13px, sign-in button 13px uppercase | `--text-xs` and `--text-sm`; the site's one primary style |
| Styles in a `<style>` block inside each admin page | one `admin.css` the layout imports |
| Little River Landing's chart: area `#4C8065`, line `#8D5F52`, points `#2D1B1B`, grid `#EAE2DB`, all literal | `--accent`, `--line`, `--ink-faint` in CSS |
| Little River Landing's error pill: `#b91c1c` on `#fee2e2` | `--error` on `--error-bg` |
| Flohom: Reservations before Balances Queued; "Direct" in two labels | the standard order; "direct" in the line under the number |
| 30a: the anomaly queue as its own band above every tab | the Needs attention strip, with the same items |
| 30a: "Bookings" | Reservations |
| "Updated" with the seconds (30a, Little River Landing) | "Updated 2:32 PM" |
| Little River Landing: the table holds 660px and scrolls sideways on phones | rows stack as cards |
| Little River Landing sign-in: "Access password", "ENTER DASHBOARD" | Password, "Sign in" |

Kept as is: Little River Landing's four numbers in their order, its chart,
Top Properties and Upcoming Check-ins, 25 a page, its table skeleton and its
sidebar foot (Back to site, the email, Sign out); the "Updated" control and
its refresh while the tab is visible from 30a and Little River Landing;
Flohom's tax row, shown only once there is tax.

## Rollout

From the Web Team Sync, 2026-11-02:

1. Noah's standard, this file and the frame in `components.html`.
2. Before rollout, the account managers find out which clients use their
   admin dashboard and tell them it will change (Makenna asked not to
   surprise clients).
3. Lucas's team builds it into each site by a fix card on that site: batch 1
   the nine sites on Taberg's shell, batch 2 Stay on 30a. Each card is
   checked for booking and money changes before it ships, and those go to
   Leshan.
4. Leshan's maintenance pass and API check after.

## Not covered yet

- The forms and dialogs inside Coupons, Listings, Payments and Emails (new
  coupon, listing order and visibility, resend). They take the table and the
  checkout's fields here; their behaviour is each site's.
- 30a's Sync, Influencers, Redirects and Guide tabs, beyond their place in
  the sidebar.
- Leshan's stronger sign-in where the dashboard manages API keys.
- A dark-first dashboard is only the deep frame in `components.html`; no
  site has asked for one.
- Live `/admin` pages were not seen; this file is from code.
