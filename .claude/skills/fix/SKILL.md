---
name: fix
description: Make a code change in any HiddenGem project from the hub. Use when AnhTuan asks to fix, change, add or update something in a named repo or site, or invokes /fix <repo> <ask>. Branches, implements, checks, opens a PR. Never merges.
---

Arguments: a repo name (partial ok) and the ask.

1. Resolve the repo through `registry/projects.md`; take dev command, port,
   build command and deploy rule from `registry/stack.md`. Read that
   project's own `CLAUDE.md` in full. Its rules win over this hub's.
2. At the canonical path run `git status --short`. A dirty tree stops here:
   show the files and ask. Never stash, reset or discard anything.
3. `git fetch origin` then `git switch -c fix/<short-slug> origin/main`
   (or the project's stated base branch).
4. Make the smallest change that does the ask, in the project's existing
   patterns. Run its build, lint and tests from `registry/stack.md`. If the
   change is visual, start the dev server on the project's port and check
   desktop and phone widths before committing.
5. Commit with a clear message, push the branch, `gh pr create --fill`
   against the base branch. Hand back the PR link and the local preview link.

Never merge, never push to main, never deploy. "Push live" is that project's
own rule and runs only when AnhTuan says it inside that project.

Never change the booking or money flow of a client website: booking,
availability, checkout, payment, pricing, deposits, refunds, the booking
engine or payment provider. Guests book there. If the ask needs it, or the
smallest change would touch those files, stop before editing and say so:
AnhTuan takes it to Leshan (AnhTuan, 2026-10-28).
