# Design playbook

AnhTuan's design lessons for client sites and the portal. Jack, Ava and Noah
read this before any design job. Jack, the design lead, reads every Loom and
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

## UI psychology

- One primary button style per site: the header Book Now, the hero Search and
  every section CTA share one fill, case, radius and height steps
  (2026-10-30). See `docs/design-system/README.md`, Do and don't.

## Design principles (every design job)

AnhTuan's checklist for every design job, from his Figma file "THEORIES
SMALL", Design Principles page (2026-10-31). Ava and Noah go through it before
a design goes back to him, and Jack checks every mockup against it, with AA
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

Every design reply from Jack, Ava or Noah names the principle behind each
change.

## Jack's log

Jack's dated notes on what he learns from AnhTuan. Each entry names the
source and date. The rules above stay the checklist; this log records how
they came to be.

- 2026-11-03, Jack: AnhTuan asked for a learning log he can read and copy
  from, and for it to be read only. This file stays markdown, the source of
  truth. `docs/design-learning.html` is a read-only view of it.
