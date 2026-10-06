---
name: repo
description: Status of one HiddenGem repo. Use when AnhTuan names a repo or site and asks where it is, what is uncommitted, open PRs, last deploy, or invokes /repo <name>.
---

Argument: a repo name, possibly partial.

1. Read `registry/projects.md` for the canonical path and `registry/stack.md`
   for framework, dev command, build command and deploy rule. If the
   generated-on date in `projects.md` is older than 14 days, run
   `scripts/refresh-registry.sh` first (read-only against repos).
2. Match the name. Several matches: list them and ask which. None: say so and
   show the nearest names.
3. At the canonical local path: `git status --short`, `git branch --show-current`,
   `git log -3 --format='%cs %s'`. Quote the path; many contain emoji or
   trailing spaces.
4. `gh pr list --repo <owner/name> --state open`.
5. Netlify: find the site id in `registry/clients.md` (or search by name with
   the project reader `get-projects`), then `get-project` with the site id;
   `currentDeploy` holds the last production deploy id and state. Skip
   silently if no site matches.
6. Report: path, branch, uncommitted files, last three commits, open PRs, last
   deploy, dev command. Flag duplicate clones from the registry notes.

Read only. Never commit, push, or merge from this skill.
