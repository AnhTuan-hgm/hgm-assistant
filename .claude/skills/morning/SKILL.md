---
name: morning
description: Plan AnhTuan's day as web team lead. Use when he invokes /morning or asks to start his day, plan his day, or set up today. Reads the overview, turns new asks into his Asana tasks, blocks his calendar, drafts the standup. Writes his own tasks and calendar blocks unasked; never sends. (The synced HTML brief is `anthropic-skills:morning`, used by /brief.)
---

Spec: `docs/specs/daily-loop.md` is the source of truth; this file is the
short form. Times in America/Toronto. As-of time at the top of the reply.
Every item names its source. Keep the spoken reply short: five items per list
at most.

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

Window: since yesterday's morning run, or the last 24 hours when unknown.

Sources, every run:

- Google Chat: `list_spaces`, then `search_messages` on every space and DM
  (`space_id` plus a `time_filter` for the window, no text query). Keep only
  the messages that name him (AnhTuan, Anh Tuan, Tuan) or @mention him.
  Nothing else from Chat counts, whoever wrote it.
- Gmail: the `/inbox` query in `.claude/skills/inbox/SKILL.md`, same window,
  client mail only.
- The invocation text.

Judge each kept message the way a person reading it would:

- A request (wants work from him or the web team): exactly one Asana task
  plus one calendar block.
- A status update (tells him something, asks nothing): one FYI line in the
  standup, no task.
- Chatter (thanks, greetings, banter): ignored, not in the draft.

Priority, Chat and client Gmail alike:

- An @mention of him (in Gmail: a client mail with him in To, not only Cc)
  is high priority. Due today when a block still fits before 17:00, otherwise
  due tomorrow in the first slot of the morning. Description line two reads
  `Priority: high`.
- "urgent", "asap", "today", "right now", "by EOD" or the like: due today,
  block placed first. Today's other loop blocks move later to make room; what
  no longer fits goes under "Did not fit". Meetings never move.
- Anything else: due today unless the ask names a date.

Each task: `search_tasks` by a few words of the ask first; an existing task
is reused, never duplicated. Project: the client's from `registry/clients.md`
when the ask belongs to a client, else My Tasks. Assignee: AnhTuan.
Description: `Est:` on line one (copy fix 30m, page change 2h, new page 4h;
anything else 2h and the draft says it is a guess), `Priority: high` on line
two when it applies, then the ask in his words and the source: the Chat
message link, the Gmail thread link, or "AnhTuan, in person". Create with
`create_tasks`, no confirmation needed.

Chat message link: `https://chat.google.com/room/<space>/<thread>/<message>`
from the message `name` and `thread.name`; `dm` instead of `room` for a DM.

## 3. Calendar

1. `list_events` on `anhtuan@hiddengem.media` for today. Events without
   `hgm-assistant daily loop` in the description are meetings: never touch.
   Thursday without the Leshan 1:1 at 14:30: keep the slot free and say so.
2. `delete_event` on loop blocks whose task is still open; keep blocks of
   completed tasks.
3. Free time is 09:00 to 17:00 minus 11:30 to 12:00, 14:00 to 14:30, and
   meetings. Place his open tasks by their `Est:`: urgent (due today by the
   intake rule) first, then due-date order, overdue first. A block may split
   across two gaps. Anything left over goes under "Did not fit"; nothing
   spills past 17:00.
4. `create_event` per block: title `Work: <task name>`, description
   `hgm-assistant daily loop · task <gid>`, no attendees, no reminders.

## 4. Standup draft

Spec format: Today, Blocked, Team, FYI (FYI left out when empty). Every task
created this run is listed with its block time, `[new today]` and its source
link. The space is the fixed id from `registry/people.md`, never a name
lookup. End the reply with:

```chat-send
spaces/AAAAYu0NapQ
<the standup>
```

Nothing after the block. Never say it was sent.
