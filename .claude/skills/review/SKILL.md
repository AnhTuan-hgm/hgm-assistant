---
name: review
description: Review or refine a page in any HiddenGem project from the hub. Use when AnhTuan asks to review, critique, or improve a client site's page, homepage, logic or copy, or invokes /review <repo> [route]. Delivers fixes as a PR in that repo, never merged.
---

Arguments: a repo name (partial ok) and an optional route, default `/`.

1. Resolve the repo through `registry/projects.md` as the `repo` skill does.
   Read that project's own `CLAUDE.md` first; its rules (dev port, tokens,
   components, "push live" meaning) win over this hub's.
2. Start its dev server from the canonical path if not running, open the
   route, and take desktop, iPad and phone screenshots (Chrome or Playwright
   tools; see the project's device-mockup conventions).
3. Review with the existing agents, in this order, and keep each to its lane:
   `ui-designer` for layout, type, colour, responsive; `ui-motion` only if
   the ask is about movement; the Sentinel `review_score` tool for a scored
   pass; copy against the project's voice rules.
4. Report: at most eight findings, severity first, each tied to a file and
   line in that repo. Then ask which to fix.
5. Fix on yes: branch from `origin/main` in that repo, commit, open a PR with
   `gh pr create`. Never merge, never push to main, never deploy. Hand back the
   PR link and the local preview link.

Logic and knowledge reviews (no UI) follow the same steps without
screenshots; use `ecc:code-reviewer` instead of `ui-designer`.
