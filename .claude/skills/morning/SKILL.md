---
name: morning
description: Plan AnhTuan's day as web team lead. Use when he invokes /morning or asks to start his day, plan his day, or set up today. Reads the overview, turns new asks into his Asana tasks, blocks his calendar, drafts the standup. Writes his own tasks and calendar blocks unasked; never sends. (The synced HTML brief is `anthropic-skills:morning`, used by /brief.)
---

Spec: `docs/specs/daily-loop.md`. Times in America/Toronto. As-of time at
the top of the reply. Every item names its source. Keep the spoken reply
short: five items per list at most.

## 1. Overview

Run these in parallel, report one line per item, worst first:

- Netlify `netlify-deploy-services-reader`: latest deploy for each site in
  `registry/clients.md`. Report only failed or errored deploys, and anything
  deployed in the last 24 hours.
- `gh search prs --state open --involves @me --limit 50`: open PRs, oldest
  first, with review state.
- Asana `get_users` once to resolve Leshan, Brandon, Kyle, then `search_tasks`
  per assignee, incomplete, due this week or overdue. One line per task. Their
  tasks are read-only.
- Blocked: his `get_my_tasks` plus the team's, where a story from
  `get_task_stories` says waiting or blocked, or the task is overdue by more
  than a week. Quote the reason.

## 2. Intake

Gather asks from: the invocation text, Google Chat (`list_spaces`, then
`search_messages` last 24 hours for his name, "web team", or in the web team
space), and Gmail with the `/inbox` query from `.claude/skills/inbox/SKILL.md`.
Apply the intake rule in the spec: search Asana first, one task per ask,
client project from `registry/clients.md` else My Tasks, assigned to him, due
today, description starts with `Est: 30m` (copy fix), `Est: 2h` (page change)
or `Est: 4h` (new page). Unknown kind: `Est: 2h` and say it is a guess. Create
with `create_tasks`, no confirmation needed.

## 3. Calendar

1. `list_events` on `anhtuan@hiddengem.media` for today. Events without
   `hgm-assistant daily loop` in the description are meetings: never touch.
   Thursday without the Leshan 1:1 at 14:30: keep the slot free and say so.
2. `delete_event` on loop blocks whose task is still open; keep blocks of
   completed tasks.
3. Free time is 09:00 to 17:00 minus 11:30 to 12:00, 14:00 to 14:30, and
   meetings. Place his open tasks in due-date order (overdue first) by their
   `Est:`. A block may split across two gaps. Anything left over goes under
   "Did not fit".
4. `create_event` per block: title `Work: <task name>`, description
   `hgm-assistant daily loop · task <gid>`, no attendees.

## 4. Standup draft

Find the web team space with `list_spaces` (name contains "web"; if none,
ask which space once and stop). Write it in the spec's standup format, mark
tasks created today `[new today]`, then end the reply with:

```chat-send
spaces/<space id>
<the standup>
```

Nothing after the block. Never say it was sent.
