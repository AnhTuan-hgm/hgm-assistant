# Design playbook

AnhTuan's design lessons for client sites and the portal. Cooper, Lucy and Noah
read this before any design job. Cooper, the design lead, reads every Loom and
design comment of AnhTuan's and writes each correction as a rule under the
heading it belongs to, with its date, as one fix card for this hub, so no note
is given twice (AnhTuan, 2026-11-02; Noah wrote them from 2026-10-30).

The AI sites design system, `docs/design-system/`, is general: one system for
every AI client site, each bringing only its brand. It lives only in this hub,
never in a client repo (AnhTuan, 2026-10-30). The lessons below point to the
part of it that carries them.

## Homepage structure

- Every AI homepage follows the Flohom and CoHost skeleton, in that order. A
  site drops a section it has nothing real for rather than filling it, so no
  sample reviews (2026-10-30). See
  `docs/design-system/README.md`, Homepage section order.

## Luxury feel

- Motion gets out of the photograph's way. Aman's rule: photos and card rows
  move; headings, body copy and sections never do (2026-10-30). See
  `docs/design-system/README.md`, Motion.
- A dark band is a surface a site chooses, not an automatic dark mode: it is
  dark only where the site sets `data-surface="deep"`, never from the
  visitor's system setting (2026-10-30). See `docs/design-system/README.md`,
  Deep surfaces.
- Every vacation rental page sells a feeling first. Wedding and event pages get
  an album feel: a page-turning photo album, one script accent and a botanical
  leaf shadow (2026-11-02).
- Real photos only: no drawn placeholders, and no "Rendering" or "Opening soon"
  badges (2026-10-30).
- No square corners: components use the radius scale; zero only on full-bleed
  photos and bands (2026-10-30).

## UI psychology

- One primary button style per site: the header Book Now, the hero Search and
  every section CTA share one fill, case, radius and height steps
  (2026-10-30). See `docs/design-system/README.md`, Do and don't.
- Dates open a Flohom-style range calendar, never the browser's own date picker
  (2026-10-30).

## Type

- Sizes only on the Untitled UI scale, with its line heights; no 17, 22 or 28px
  without AnhTuan's OK (2026-10-30).
- Two fonts per site. A wedding or event page may add one script accent: at most
  five words, display size, never in body, buttons, prices or labels
  (2026-11-02).

## Working with AnhTuan

- Every design file is saved straight into the shared folder
  "~/Documents/Client Websites 🚀/🧠 Ai Websites 💎/AI Design Team/", in a client
  folder, so Lucas's team sees it. Each hand-off gives its file:// link, which
  opens by double-click: no server and no command for AnhTuan to run
  (2026-11-03 and 2026-11-04).
- New page designs also go into his Figma working file by default ("Untitled UI
  Figma – PRO VARIABLES (v8.0) For Design Team", WORK team), on pages under a
  HiddenGem divider, built from that file's components; base pages and variables
  untouched (2026-11-02).
- Every hand-off link opens the latest version, checked first, and says when
  Figma is behind the HTML (2026-11-02).
- AnhTuan's edits in Figma travel back into the HTML; Figma never updates the
  files by itself. He names the frames he changed, with their links, and the
  change goes into the pages' source (the build script or shared stylesheet when
  the pages are generated, else the HTML file), then is checked at desktop and
  390 px. Only then do those pages go into Figma again: an import adds new
  frames and never merges into his, and his old frames go only when he says (his
  Loom in Cooper's chat, 2026-11-20; his yes there, 2026-12-02).
- Lucy's references must reach the page: each brief ends in a Noah round, and his
  reply names which references made it in (2026-11-02).
- For two weeks from 2026-11-03, AnhTuan trains Cooper: Cooper starts no design work
  and only learns from AnhTuan's Looms and comments, writing each one down here
  (2026-11-03).

## Design principles (every design job)

AnhTuan's checklist for every design job, from his Figma file "THEORIES
SMALL", Design Principles page (2026-10-31). Lucy and Noah go through it before
a design goes back to him, and Cooper checks every mockup against it, with AA
contrast and a 390 px phone width, before he tells AnhTuan it is ready
(2026-11-02).

- Empathy first: who the page is for, the information they need first, and
  the pain it removes.
- Emphasis: one focal point per section, made by size, contrast or texture.
- Hierarchy: decide what is seen first, second and third, and order the
  information that way.
- Scale and proportion: size follows importance and stays on the type and
  spacing scale. See `docs/design-system/README.md`, Type and Spacing and
  layout.
- Unity and variety: one system (type, colour, radius, spacing), with enough
  variation to keep interest.
- Gestalt: similarity, proximity, common region, closure, continuity, symmetry
  and asymmetry. Group what belongs together.
- Also weigh colour saturation, layout orientation, the intrinsic interest of
  each visual element, and perceived weight.
- Ethical design: no forced continuity, no sneaking into the basket, no hidden
  costs, no confirmshaming, no fake urgency or scarcity.

Done check. A design is done when:

- it shows the intended experience;
- placeholder text, icons and images are replaced;
- people can use it without guidance;
- it follows the design system and the platform's patterns;
- there is a clear path when something goes wrong;
- it is accessible.

Critique questions, asked before giving or asking for feedback:

- Who is it for?
- What problem does it solve?
- How does the design solve it, or not?
- Where in the process is it?
- What feedback is wanted?

Every design reply from Cooper, Lucy or Noah names the principle behind each
change.
