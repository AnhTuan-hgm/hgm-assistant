---
name: client
description: Status of one HiddenGem client with sources. Use when AnhTuan names a client and asks what they need, where things stand, or invokes /client <name>.
---

Argument: a client name, possibly partial.

1. Resolve the name against
   `~/.claude/projects/-Users-anhtuan-Documents-HiddenGem----hiddengem-media/memory/client-roster.md`.
   No match: list the three nearest roster names and stop. Do not guess.
2. Pull, in this order, and skip any source that errors (say which):
   - Supabase project `iymhjrmmgwrxdggcvmjn`: the client's row and any
     onboarding questionnaire. Use `list_tables` first, then a read-only
     `execute_sql` select. Never write.
   - Google Drive: the Master Brand and Overview docs named in the roster.
   - Asana: open tasks mentioning the client, via `search_tasks`.
   - Registry: the client's repo row in `registry/projects.md`, plus last
     Netlify deploy if a site exists.
3. Answer: what the client is, current goals, what is open, what is blocked,
   last deploy. Every line names its source and as-of time.
