# Admin dashboard

Every AI client site keeps a back office at `/admin`: the owner and the team
see revenue, reservations and arrivals there, and work the site's coupons,
listings and survey. Today each site has its own version of it. This file is
the one standard they move to, in HiddenGem's look on every site: the
sidebar, the page header, the Needs attention strip, each tab, the tables and
the sign-in screen, on the tokens in `tokens.css` and the rules in
`README.md`. `components.html` shows it live in "Admin dashboard", light, at
desktop and at 390px.

Lucas's team builds it into each site (Web Team Sync, 2026-11-02), in two
batches: first the nine sites on Taberg's shell, then Stay on 30a on its own.
What they build from is under "What Lucas builds from".

## HiddenGem's look, not the client's

The admin wears HiddenGem's brand on every site. AnhTuan asked for it in his
Loom of 2026-11-02, over his "Client Dashboard Layout" frames (transcript:
"I just want one standard because now it's use flow home font and something
right I want hidden gem standard"; "flow home" is Flohom). So:

- The admin root carries `data-brand="hiddengem"`, the admin slot in
  `tokens.css`. It is never filled with the client's brand slot, its fonts or
  its button shape, and a site's own `globals.css` brand slot does not reach
  inside it.
- **Only the client's logo tile and name change** from site to site: the tile
  and "Tàberg Falls" over "Admin dashboard" at the top of the sidebar, on the
  phone bar and on the sign-in screen. Nothing else in the admin is the
  client's colour.
- Light only for now. The dark versions in the frames were too small to read
  (Not seen, below); `data-surface="deep"` is not used in the admin until they
  are drawn.

## Front end only

The standard changes how the dashboard looks and where things sit. It does not
change what anything does:

- **Coupons, Payments and Listings.** Any coupon, payment or listing behaviour
  stays Leshan's: what a button does, what a form saves, which charges and
  statuses exist, how a coupon applies. Every control keeps what it does
  today, and Payments shows only what the site's payment code already
  records. A change to what they do is a change to the site's booking and
  money flow, which goes to AnhTuan and Leshan, never through this system
  (`CLAUDE.md`, Write policy). The Manual's guides that explain coupons,
  payments or a declined balance say what the site does, in words Leshan has
  checked.
- **Sign-in method.** Each site keeps its own (four today, "Where each site
  stands"). The standard gives the sign-in screen one look; the method, the
  session length and the allowlist are Leshan's call. At the Web Team Sync he
  asked for a stronger sign-in, such as Google, wherever the dashboard manages
  API keys. Nothing here designs that.
- **The numbers.** Each number is counted the way the site counts it now. The
  standard sets their order and their look, not their sums.
- **What is flagged.** The Needs attention strip shows only what the site's
  admin already flags. Adding a flag is booking logic, so it goes to Leshan.
- **No sample rows.** A tab without its data shows its empty state (as
  Statistics does without Google Analytics): what it needs and the way to get
  it. It never shows sample rows, sample numbers or a chart of nothing. The
  names and figures in `components.html` are there to show the layout only.

Before each site's change ships, the team checks it for booking, money or
other flow changes, and anything there goes to Leshan (Web Team Sync).

## Sources and as-of

- **AnhTuan's Loom, 2026-11-02** ("Standardizing an Admin Dashboard Layout",
  1:22), handed to Noah in Sophia's chat the same day: his "Client Dashboard
  Layout" frames, read from the watched copy's stills
  (`~/.hgm-screen/uploads/watch/0f9db142-…/frames`, 512px wide). Readable:
  Coupons (0019, 0060), Survey (0021, 0033), Manual (0039), Support (0042),
  Reservations (0047, at 61%), Statistics (0057). Others only as thumbnails
  (0045), listed under Not seen. The transcript is his voice, in English.
- **The portal's theme**, `hgmwebteam/hgm-doc` `origin/main` at `66e1870`
  (2026-11-02), `src/styles/theme.css`: Inter for both faces (`:3`, `:4`),
  brand 600 `#0066DE` (`:142`) and 700 `#004FAA`, and the roles that point at
  Tailwind 4's neutral ramp (text `:315` to `:329`, border `:340` to `:343`,
  bg `:371` to `:398`). The neutral values themselves are Tailwind's (the
  portal uses `tailwindcss` ^4.2.2 and does not override them), written here
  as their hex; they were not read from its `node_modules`.
- **The parts kept from #161** (the Needs attention strip, Updated and
  Refresh, the Overview, the chart, the tables, the drawer, the sign-in
  rules): from the sites' `/admin` code, read 2026-11-02 by Noah (all 11,
  handed back in Sophia's chat at 11:57 AM, America/Toronto) and again for
  #161: Little River Landing LIVE `app/admin/page.tsx` (tabs `:1775`, shell
  and drawer `:1863`, Overview `:413`, `PAGE_SIZE = 25` `:342`, "Updated"
  `:250`, sign-in `:300`), Flohom LIVE `app/admin/page.tsx` (Overview and tax
  row `:326` to `:347`), Stay on 30a LIVE `src/app/admin/page.tsx` (anomaly
  queue `:8`, `:715`; "Updated" and its 30-second refresh `:179`, `:291`).
  Local checkouts, not compared with GitHub; no live `/admin` was opened, as
  each needs a sign-in.
- Sign-in methods: `registry/ai-sites.md` (hand-written 2026-10-30), each
  site's "Admin auth" line.

## The admin slot

In `tokens.css`, `[data-brand="hiddengem"]`. Every role is set again inside
it, as in the deep block, since a `var()` resolves where it is declared.

| Token | Value | From the portal |
| --- | --- | --- |
| `--font-display`, `--font-body` | Inter | `--font-display`, `--font-body` |
| `--font-mono` | Roboto Mono, for codes only (coupon codes, the request portal's address) | `--font-mono` lists Geist Mono first; AnhTuan asked for Roboto Mono |
| `--accent`, `--accent-hover`, `--accent-ink` | `#0066DE`, `#004FAA`, white (5.3:1) | brand 600, 700 |
| `--focus-ring` | `#0066DE` | brand 600 |
| `--range-band` | `#E7F0FF`, the glow round a focused field | brand 100 |
| `--bg`, `--card`, `--input-bg` | white | bg-primary |
| `--bg-soft` | `#FAFAFA`, the working area | neutral 50, bg-secondary |
| `--bg-inset` | `#F5F5F5`, the open tab, a pressed view, skeletons | neutral 100, bg-tertiary |
| `--ink`, `--ink-soft`, `--ink-faint` | `#171717`, `#404040`, `#525252` | neutral 900, 700, 600: text primary, secondary, tertiary |
| `--line`, `--line-strong` | `#E5E5E5`, `#D4D4D4` | neutral 200, 300: border secondary, primary |
| `--input-line` | `#737373` (4.7:1) | neutral 500: the portal's field edge, 300, is 1.5:1, under the 3:1 a field's edge needs (README, Deep surfaces) |
| `--bg-deep` | `#171717`, a logo tile with no logo of its own | |
| `--radius-card`, `--radius-button` | 12px, 8px | the portal's radius scale |
| `--button-case`, `--button-tracking` | none, 0 | |

Type, spacing, shadows, motion and the status pairs (`--success`, `--warning`,
`--error`) are the system's, unchanged. `components.html` measures every pair
in its "Admin" column and every text in the admin frames against AA.

## Shared rules

- **Breakpoints** as the stay layer (`stays.md`, Shared rules): the sidebar
  shows from 1024px; below it, the sidebar is a drawer from a menu button.
  Phone rules apply below 768px.
- **Surfaces.** Light: the sidebar on `--bg` with a `--line` rule on its
  right, the working area on `--bg-soft`, cards on `--card`.
- **Type** on the scale only, with its pairs, Inter throughout, Roboto Mono
  for codes. **No uppercase labels**: group names, eyebrows, table headers,
  pills, buttons and "Restricted access" are in sentence case with no
  tracking. Numbers use tabular figures.
- **Colour** from the roles only. The chart, the bars and the pills read
  `--accent`, `--line` and the status pairs; no hex in a component.
- **Shape.** Cards and number tiles at `--radius-card` (12px), buttons and
  fields at `--radius-button` (8px), pills and counts full.
- **One stylesheet.** The admin's styles live in one CSS file the admin
  layout imports (`app/admin/admin.css`), not in a `<style>` block inside the
  page, as every site but 30a has them today.
- **Motion** (README, Motion). Hover and state at `--dur-240` on
  `--ease-state`; a group's chevron turns the same way as it folds. The drawer
  is a sheet: it moves 12px from its edge as it fades in, `--dur-320` on
  `--ease-enter`, with `--scrim` fading in behind, and fades out in
  `--dur-160` on `--ease-state`. Nothing enters: tiles, cards, the charts and
  the tables are in place at load; loading is the skeleton's pulse.
  **Reduced:** the drawer and its scrim open and close at once; hovers stay;
  the skeleton holds still beside "Loading".
- **Phones.** Every tap target 44px or more; inputs 16px (README, Phone
  rules).

## Sidebar

256px, full height, sticky, on `--bg` with a `--line` rule on its right edge.
Top to bottom:

1. **The client.** The logo tile (36px, `--radius-md`: the client's logo on
   the ground it was drawn for, or its initial in white on `--bg-deep`), the
   client's name at `--text-sm` 600 and "Admin dashboard" under it at
   `--text-xs` in `--ink-faint`.
2. **Search**, a field with a search icon, "Search" and a `⌘K` key hint at
   its right (hidden on phones). ⌘K (Ctrl K on Windows) puts focus in it;
   typing filters the tabs by name. Front end only: it finds tabs, not
   bookings.
3. **Dashboard**, on its own.
4. **The groups**, each a `<details>` open by default, its name at
   `--text-xs` 600 in `--ink-faint` with a chevron at the right that turns as
   it folds. A tab is a button or link 40px tall (44px in the drawer), a 20px
   icon and its name at `--text-sm` 500 in `--ink-soft`; on hover `--bg-soft`
   and `--ink`; the open tab has `aria-current="page"`, `--bg-inset`, `--ink`,
   600 and its icon in `--accent`. Listings carries its count in a small
   outlined pill at its right. The tabs scroll on a short screen; the foot
   stays.
5. **Back to site**, with a left arrow, styled as a tab.
6. **The owner card**, over a `--line` rule: the initials in a 36px circle on
   `--bg-inset`, "Owner" (600) and the signed-in email in `--ink-faint` (cut
   with an ellipsis), and a sign-out icon button named "Sign out".

A site shows only the tabs it has, and a group with none of them does not
show.

| Group | Tabs, in this order | Who has them today |
| --- | --- | --- |
| (none) | Dashboard | every site (its Overview) |
| Marketing | Statistics, Coupons, Survey, then Influencers, Redirects and Studio where a site has them | Statistics none yet; Coupons every site; Survey Little River Landing, Inspired, Treetop, Flohom, 30a; Influencers and Redirects 30a; Studio Flohom's Content Studio link |
| Sales | Reservations, Listings (with its count), Emails, then Sync | every site; Emails AwayFrames; Sync 30a |
| Payments | Payments, then "Payment (new)" where Leshan puts it | every site but 30a (Guesty Pay); "Payment (new)" Flohom |
| HiddenGem | Website setup, Manual, Support, Project log | Manual 30a (its Guide); Support Flohom; Website setup and Project log none yet |

- 30a's Bookings tab takes the name Reservations, and its Guide becomes
  Manual.
- Flohom's "Payment (new)" (Noah: a buy-now-pay-later plan, not a tool) sits
  under Payments only as Leshan's call: whether it shows there, what it is
  named and what it says are his. Until he says, it stays as Flohom has it.
- Website setup and Project log are in AnhTuan's frames but not readable
  (Not seen); a site shows them once they are drawn and have something
  behind them.

**Below 1024px.** The sidebar leaves the page. A bar sticks at the top of the
working area (`--bg`, a `--line` rule under it): a 44px menu button
(`aria-expanded`), then the client's tile and name. The menu opens the
sidebar as a drawer: the same contents, `min(300px, 84%)` wide,
`--shadow-2xl`, `--scrim` behind, a 44px close at its top right. Picking a
tab, the close, the scrim or Esc closes it, and focus goes back to the menu
button. Tab stays inside while it is open and the page does not scroll behind
it.

## Page header

At the top of each tab's content, not a sticky bar: 32px padding round the
working area (24 by 16 on phones).

- An eyebrow where the tab has one (`--text-sm` 600 in `--ink-faint`,
  sentence case: "HiddenGem" on Manual and Support), the tab's name as the
  page's `h1` (`--display-sm` 600; `--display-xs` on phones), and one line
  saying what it is for in `--ink-soft`.
- **Actions at the right**, bottom-aligned with the line: **Updated and
  Refresh** on every tab with live data, then the tab's own (Export CSV on
  Reservations, New coupon as the one primary on Coupons, a "Search the
  manual" field on Manual). On phones they wrap under the line, full width.
- **Updated and Refresh** as #161: one secondary button with a refresh icon
  and "Updated 2:32 PM", the time the tab's data last came in. A tap fetches
  again and the button reads "Refreshing" with its icon turning until the
  data is in. The tab also fetches again every 30 seconds while it is visible
  and when the window gets focus back, as 30a and Little River Landing do.
  Its name is "Refresh. Updated 2:32 PM"; on phones it shows the time only.

## Needs attention strip

Above every tab's content, under the page header, when the site's admin has
flagged something. When nothing is flagged, there is no strip and no empty
box.

- A band on `--warning-bg` with a `--line` border at `--radius-card`: an
  alert icon in `--warning`, "Needs attention" (600), then one line per kind of
  flag in `--ink`: what it is, with its count ("2 charges didn't match the
  amount the guest was shown"), and a text link to where it is dealt with
  (Review). `role="region"` with the name "Needs attention"; a new flag that
  arrives on a refresh is announced once through a polite live region, as
  30a's announcer does.
- 30a's anomaly queue moves into it: its items, its words, its link to the
  booking. The other sites put there only what they flag today; anything new
  goes to Leshan first.
- Status colour is never alone: the icon and the words carry it.

## The tabs

### Dashboard

#161's Overview, in the new look, the same on every site:

1. **The four numbers**, four across (two across below 1024px):
   **Revenue**, **This month**, **Balances queued**, **Reservations**. Little
   River Landing's order. Each is a tile: `--card`, a `--line` border,
   `--radius-card`, `--shadow-xs`, 20px padding (16 on phones); its label at
   `--text-sm` 500 in `--ink-soft`; the value at `--display-sm`
   (`--display-xs` on phones) 600; one line under it in `--ink-faint` saying
   what it counts, in the site's words. A site that counts direct bookings
   only says so in that line, as Flohom's "Direct Revenue" does today. A site
   without one of the four (30a has no balances of its own) leaves its tile
   out; it never shows a zero it did not count.
2. **A site's own row**, where it has one, in the same tiles with the value at
   `--display-xs`: the tax row on the Hostaway sites (Taberg, AwayFrames,
   Flohom), shown only once there is tax; 30a's Upcoming, In house, Open
   inquiries, Canceled; Little River Landing's Promotions line on a card.
3. **Revenue chart**, last 12 months, full width ("Chart", below).
4. **Top properties** and **Upcoming check-ins** side by side (one column
   below 1024px), as #161: up to five properties ranked by revenue with an
   `--accent` bar on a `--bg-inset` track ("No revenue yet" when empty); the
   next 7 days' arrivals with a status pill each ("No arrivals in the next 7
   days").

### Coupons

From AnhTuan's frames 0019 and 0060.

- Header: "Which codes guests use, and the bookings they bring in."; Updated,
  then **New coupon** (primary, a plus icon), which opens the site's own
  coupon form.
- One table card. Tools row: a view choice **Last 7 days**, **Last 30 days**
  (the default), **Last 90 days** at the left; a "Search code" field at the
  right.
- Columns: **Code** in Roboto Mono on a `--bg-soft` chip with a `--line`
  border, **Discount** ("10% off", "$50 off"), **Uses** and **Booking value**
  right-aligned for the period, **Last used** (a date, or "Never"), **Status**
  pill (Active, Paused, Expired, in the site's words).
- Under the table, a count line in `--ink-faint`: "16 bookings used a code in
  the last 30 days".
- What New coupon, a pause or an end date do is Leshan's (Front end only).

### Survey

From frames 0021 and 0033.

- Header: "What guests tell you after they book."; Updated.
- Three tiles: **Responses** (and the period), **Response rate** ("Of
  completed bookings"), **Top answer** (and its share).
- **"How did you hear about us?"**, with where it is asked under the title
  ("Asked on the booking confirmation page", where that is true for the
  site), one row per answer: its name, its share right-aligned, and an 8px
  `--accent` bar on a `--bg-inset` track, its length the share of all
  answers.
- **Recent answers**, newest first: the guest's name (600), the stay and date
  in `--ink-faint`, and their answer as an outlined tag at the right.
- The two cards sit 3 to 2 side by side, one column below 1024px. Phones:
  the tiles one under the other.

### Reservations

From frame 0047.

- Header: "Who is coming, what is booked, and how bookings are trending.";
  Updated, then **Export CSV** (secondary, a download icon), which downloads
  what the site's table already holds.
- Four tiles: **Reservations**, **Cancellations**, **Booking window**
  (average days from booking to check-in), **Average stay**, each with its
  period in the line under it.
- **New bookings per week**: a bar per week for the last 12 (the last 6 on
  phones), each count over its bar and its week's first day under it, both
  `--text-xs` in `--ink-faint`; past weeks `--accent` mixed 28% into
  `--card`, this week full `--accent` with its label in `--ink` 600. Each bar's
  count and week are read together ("2 bookings, week of Oct 11").
- The table card: a view choice **All**, **Upcoming**, **Past**, **Canceled**
  and a "Search guest or confirmation" field, then #161's reservations table
  and pager.

### Payments

**Design only.** What Payments shows (which charges, which totals, which
statuses, and whether it has a detail view) waits on AnhTuan; AnhTuan's frame
of it was too small to read. What it does is Leshan's.

The frame draws: three tiles (**Collected**, **Balances queued**,
**Refunded**), then the table: Guest and confirmation, **Charge** (Deposit,
Balance, Refund), **Date**, **Amount**, **Status** (Paid, Queued, Declined,
Check amount, Refunded, in the site's words), with search and the pager.

### Statistics

From frame 0057. No site's admin has a Statistics tab today (Noah's read), so
it starts as its **empty state**:

- A card with a featured icon, "Connect Google Analytics to see your
  traffic", the line "Visitors, traffic sources and top pages show up here
  once HiddenGem connects Google Analytics and Search Console. Bookings and
  revenue already work without it.", then **Request setup** (primary) and
  **See website setup** (secondary).
- Once a site is connected, what the tab shows is a later design.

### Manual

From frame 0039.

- Eyebrow "HiddenGem", "Manual", "How to run your site day to day."; a
  "Search the manual" field at the right.
- One card per guide, three across (one on phones): a featured icon, its title
  (`--text-md` 600), one line in `--ink-soft`, and **Read guide** in
  `--accent` (its name ends with the guide's, for screen readers). AnhTuan's
  eight: Edit a listing, Update photos, Change email wording, Create a coupon,
  Read your payments, Handle a declined balance, Read your statistics, Request
  a change.
- 30a's Guide tab becomes this one. The guides' text is each site's; a guide
  about coupons, payments or a declined balance follows "Front end only".

### Support

From frame 0042.

- Eyebrow "HiddenGem", "Support", "Ask for a change or report a problem.";
  Updated.
- **Open a request**, a card: a featured icon, the title, "Changes, problems
  and questions all go through the HiddenGem request portal. The team picks
  each one up and tells you when it's done.", **Open request portal**
  (primary, an external-link icon) and **How requests work** (secondary), and
  the portal's address in Roboto Mono (`hgmportal.com`). Then, over a `--line`
  rule, **What helps us move fast**: The page, A screenshot, What should
  change, each with a featured icon and one line.
- **Your requests**, beside it: "From the request portal, newest first", one
  row each: the request's title (600), its kind and when it was opened in
  `--ink-faint`, and its status pill (In progress, Waiting on you, Done,
  Answered).
- 3 to 2 side by side, one column below 1024px. Flohom's Support tab becomes
  this one.

## Chart

As #161. One series, so no legend: the title names it ("Revenue", "Last 12
months").

- A line at 2px in `--accent` with the area under it in `--accent` at 12%,
  over four gridlines in `--line` with their values at the left and month
  names along the bottom, both `--text-xs` in `--ink-faint`. Phones show every
  other month's name.
- Each month is a focusable button the full height of the chart, named
  "October 2026, $18,400"; hovered or focused, it shows a `--line-strong`
  crosshair, a 10px `--accent` point and a tooltip (`--ink` with `--bg` text).
  Those twelve named buttons are the chart's text alternative.
- Colours are set in CSS, never as SVG attributes. The current month is drawn
  to date and says so. It draws at once, under any motion setting.

## Tables

One table on every tab, in a `--card` card with no padding of its own.

- **Tools row** (16px by 24px): the tab's view choice at the left where it
  has one (a segmented control on `--bg-inset`: the chosen view on `--bg`
  with `--shadow-xs`, `aria-pressed`), and a search field at the right
  (`--input-bg`, `--input-line`, a search icon, 40px tall, 44 on phones). On
  phones each takes its own row, full width, and "Last" drops from the
  periods ("7 days").
- **Header**: `--bg-soft`, `--text-xs` 600 in `--ink-soft`, sentence case,
  12px by 24px.
- **Rows**: 16px by 24px, a `--line` rule between, `--text-sm`; hover
  `--bg-soft`. The first column is the record's name in 600 with its code or
  email under it in `--ink-faint`, or a code in Roboto Mono. Amounts and
  counts right-aligned in tabular figures. Status is a pill after the data
  columns; row actions, where a tab has them, come last as small secondary
  buttons, each doing what it does today.
- **Pills.** Full radius, `--text-xs` 600, a 6px dot and the word: success
  (Confirmed, Paid, Active, Done), warning (Check amount, Paused, Waiting on
  you), error (Declined), neutral (Queued, Canceled, Expired, Refunded, In
  progress). The site's own status words stay; the standard only picks the
  tone by meaning. The word always shows.
- **25 a page**: "1 to 25 of 112" and Previous and Next under the table; a
  short table (Coupons) has its count line instead.
- **Loading**: the real column headers over six skeleton rows, with
  "Loading" beside a spinner in a polite live region. **Empty**: the reason in
  a line ("No reservations match 'Lee'") and a way out (Clear search).
  **Error**: an alert on `--error-bg` with Try again; the search and views
  stay.
- **Phones (below 768px)**: each row becomes a card: the name or code and its
  pill on the first line, then each other column as its label in
  `--ink-faint` and its value. The header row is kept for screen readers
  only, and the table, its row groups, rows, headers and cells carry their
  roles so Safari still reads it as a table.

## Empty states

A tab without its data shows an empty state, never sample rows: a
`--card` card, a 40px featured icon (`--line` border, `--radius-md`,
`--shadow-xs`), what the tab will show and what it needs (`--text-lg` 600),
one or two lines on how it gets there, then the way to get it (one primary,
at most one secondary). Statistics is the worked example. A table with no
rows yet says so in one line in its card ("No coupons yet") with the tab's
primary action.

## Sign-in screen

One look on every site, whatever the method behind it.

- `--bg-soft` page, a centred column at most 400px wide, 24px from the top on
  a phone and centred on a tall screen.
- The client's logo tile and name with "Admin dashboard", centred.
- A `--card` card (`--line` border, `--radius-card`, `--shadow-lg`, 32px
  padding, 24 on phones): "Sign in" (`--display-xs` 600), the method's fields
  in the checkout's style (44px, 16px text, `--input-line`, a `--focus-ring`
  edge): Password with a Show button for a password site; "Continue with
  Google" (secondary, full width) and an email field where a site has them.
  Then one primary button, large and full width, "Sign in". A wrong password
  or a failed link shows a line in `--error` under the field.
- "Restricted access" under the card at `--text-xs` in `--ink-faint`, in
  sentence case.
- It never says which part of a login was wrong beyond what the site says
  today, and never adds a field the method lacks.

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

Look today: every site but 30a copies Taberg's dark sidebar in the client's
brand, with its styles inside the admin page and sizes off the scale; Little
River Landing's revenue line is still CoHost's clay `#8D5F52` (Noah, and
read). 30a is a separate build. All of them move to HiddenGem's slot.

## From the sources: what the system changed

| Seen | The system |
| --- | --- |
| Every site: the admin in the client's brand, fonts and button shape (Taberg's dark sidebar; Flohom's fonts) | HiddenGem's slot on every site; only the logo tile and name are the client's |
| #161 (this file before 2026-11-02): a 240px deep sidebar in the client's ramp, groups Main, Insights, Content, Help, a sticky top bar | a 256px light sidebar on `--bg` with search and ⌘K; Dashboard, Marketing, Sales, Payments, HiddenGem, each folding; the page header in the content |
| #161: group labels and eyebrows uppercase and tracked; "RESTRICTED ACCESS" | sentence case, no tracking |
| Little River Landing: sidebar 232px; drawer below 880px | 256px; drawer below 1024px, the shared breakpoint |
| Little River Landing: the sidebar foot (Back to site, the email, Sign out) | Back to site, then the owner card with a sign-out icon |
| Eyebrows and labels 11px, sublines and the email 13px, sign-in button 13px uppercase | `--text-xs` and `--text-sm`; "Sign in" |
| Styles in a `<style>` block inside each admin page | one `admin.css` the layout imports |
| Little River Landing's chart: area `#4C8065`, line `#8D5F52`, all literal | `--accent`, `--line`, `--ink-faint` in CSS |
| Little River Landing's error pill: `#b91c1c` on `#fee2e2` | `--error` on `--error-bg` |
| Flohom: Reservations before Balances Queued; "Direct" in two labels | the standard order; "direct" in the line under the number |
| 30a: the anomaly queue as its own band above every tab | the Needs attention strip, with the same items |
| 30a: "Bookings", "Guide" | Reservations, Manual |
| "Updated" with the seconds (30a, Little River Landing) | "Updated 2:32 PM" |
| Little River Landing: the table holds 660px and scrolls sideways on phones | rows stack as cards |
| The portal's field edge, neutral 300 (1.5:1) | neutral 500 (4.7:1), the system's 3:1 rule |
| The portal's mono face, Geist Mono first | Roboto Mono, as AnhTuan asked |

Kept as is: Little River Landing's four numbers in their order, its chart, Top
Properties and Upcoming Check-ins, 25 a page and its table skeleton; the
"Updated" control and its refresh while the tab is visible from 30a and Little
River Landing; Flohom's tax row, shown only once there is tax.

## What Lucas builds from

For the rollout task due Nov 3, each site's fix card builds from:

1. **This file**: the slot, the shell, the page header, the strip, each tab
   that site has, the tables, the empty states and the sign-in screen.
2. **`tokens.css`**: the `[data-brand="hiddengem"]` block, copied into the
   site's `app/admin/admin.css` with the shared scales it uses, and
   `data-brand="hiddengem"` on the admin layout's root. Inter and Roboto Mono
   load with `next/font` in the admin layout only, so the public site does not
   load them.
3. **`components.html`, "Admin dashboard"**: the nine screens, light, at
   desktop and 390px, their markup and CSS (`.adm-*`) as the reference, the
   drawer, and the AA measures (Surfaces and contrast, Admin column; Check
   again after each screen).
4. **The site's own `/admin` code** for what each tab shows and does, which
   stays as it is ("Where each site stands").

Each card is checked for booking and money changes before it ships, and those
go to Leshan. Payments is built from its frame only once AnhTuan says what it
shows. A tab the site has no data for (Statistics everywhere today) ships as
its empty state.

## Rollout

From the Web Team Sync, 2026-11-02:

1. Noah's standard, this file and the frame in `components.html`, redrawn in
   HiddenGem's look the same day from AnhTuan's frames.
2. Before rollout, the account managers find out which clients use their
   admin dashboard and tell them it will change (Makenna asked not to
   surprise clients).
3. Lucas's team builds it into each site by a fix card on that site: batch 1
   the nine sites on Taberg's shell, batch 2 Stay on 30a.
4. Leshan's maintenance pass and API check after.

## Not seen

AnhTuan's frames that were too small to read in the Loom's stills (512px
wide; 0045 shows them only as thumbnails). None of these is drawn here; each
waits for a readable frame from AnhTuan:

- **Log in**: the sign-in screen above is #161's rules in the new look, not
  his frame.
- **Project log**
- **Website setup**
- **Listings**
- **Emails**
- **Payments detail**: what Payments shows, and any view of one payment.
- **The dark versions** of every screen.

## Not covered yet

- The forms and dialogs inside Coupons, Listings, Payments and Emails (new
  coupon, listing order and visibility, resend). They take the table and the
  checkout's fields here; their behaviour is each site's and Leshan's.
- 30a's Sync, Influencers and Redirects tabs, and Flohom's Studio link, beyond
  their place in the sidebar.
- Statistics once Google Analytics is connected.
- Leshan's stronger sign-in where the dashboard manages API keys.
- Live `/admin` pages were not seen; the parts kept from #161 are from code.
