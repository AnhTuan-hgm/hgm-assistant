---
name: client
description: Status of one HiddenGem client with sources. Use when AnhTuan names a client and asks what they need, where things stand, or invokes /client <name>.
---

Argument: a client name, possibly partial.

1. Resolve the name in `registry/clients.md` (status, Asana gids, Supabase id,
   Netlify sites, repos). No match: list the three nearest names and stop.
   Do not guess.
2. For brand, goals, account manager and Drive doc ids read the roster memory
   at `~/.claude/projects/-Users-anhtuan-Documents-HiddenGem----hiddengem-media/memory/client-roster.md`.
3. Pull live, in this order, skipping any source that errors (say which):
   - Asana: open tasks in the client's Management (or Onboarding) project gid
     via `search_tasks`; the five most recent stories if something looks stuck.
   - Supabase project `iymhjrmmgwrxdggcvmjn`: the client's row by id, read-only
     `execute_sql` select. Never write.
   - Netlify: last production deploy for each listed site via the
     deploy-services reader.
   - Google Drive: the Master Brand and Overview docs named in the roster,
     only when the question is about brand or copy.
4. Answer: what the client is, status, current goals, what is open, what is
   blocked, last deploy. Every line names its source and as-of time.
