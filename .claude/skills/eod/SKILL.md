---
name: eod
description: End of day for AnhTuan. Use when he invokes /eod, says he is done for the day, or asks to close out. Completes his finished Asana tasks with a shipped comment and actual time, drafts the team update. Never sends.
---

Spec: `docs/specs/daily-loop.md` is the source of truth. Times in
America/Toronto. Keep the spoken reply short: five items per list at most.

1. Candidates: today's loop blocks on `anhtuan@hiddengem.media` (`list_events`,
   description contains `hgm-assistant daily loop · task <gid>`) plus his
   `get_my_tasks` due today or overdue.
2. Evidence, per task, any one is enough:
   - he names it done in the invocation;
   - `gh search prs --merged --author @me --limit 20` shows a PR merged today
     that matches it;
   - `netlify-deploy-services-reader` shows a successful deploy of that
     client's site after its first block started.
   No evidence: list it under "Not confirmed" and leave it open.
3. For each finished task: `add_comment` with
   `Shipped: <what, PR or site link>. Actual time: <sum of its blocks today>`,
   then `update_tasks` completed. His tasks only; team tasks are read-only.
4. Team update draft in the spec's format (Done with actual time and link,
   Blocked with reason, Tomorrow = his remaining open tasks in due order).
   The space is Testing, the fixed id from `registry/people.md`, never a name
   lookup. End the reply with:

```chat-send
spaces/AAAA8UB1iYU
<the update>
```

Nothing after the block. Never say it was sent.
