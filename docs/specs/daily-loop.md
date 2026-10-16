# Daily loop: be AnhTuan

Date: 2026-10-16
Owner: AnhTuan Bui (anhtuan@hiddengem.media)
Status: approved

## Purpose

AnhTuan leads the web team (Leshan, Brandon, Kyle) and does design and
development himself. Three skills run his day the way he would: `/morning`
plans it, `/midday` catches what came in, `/eod` closes it out. Each run is a
one-shot `claude` session from this folder, either typed by him or scheduled.
Nothing here depends on the screen, but the standup and update drafts use the
screen's `chat-send` block so they become Send cards there.

## Rhythm (America/Toronto)

| When | Skill | Does |
| --- | --- | --- |
| Morning, before 09:00 | `/morning` | Overview, intake, calendar blocks, standup draft |
| Around 12:00 | `/midday` | Intake only; a draft only when something new came in |
| 17:00 | `/eod` | Complete finished tasks with a comment, team update draft |

Work hours are 09:00 to 17:00. Breaks are 11:30 to 12:00 and 14:00 to 14:30.
Meetings on the calendar always win, including the Leshan 1:1 every Thursday
14:30 to 15:30. If that 1:1 is missing from the calendar on a Thursday the
slot stays free anyway and the morning run says so; it never invites Leshan
itself.

## Sources

- Asana: his tasks via `get_my_tasks`; the web team's via `search_tasks`
  by assignee (Leshan, Brandon, Kyle resolved with `get_users`). User gid
  1207045074636326, workspace gid 1207045074636337.
- Netlify: `netlify-deploy-services-reader`, latest deploy per site listed in
  `registry/clients.md`.
- GitHub: `gh search prs --state open --involves @me`.
- Google Chat: the local `google-chat` server (`search_messages`,
  `get_messages`). Read only; the server has `send_message` disabled. Space
  ids are in `registry/people.md`.
- Gmail: the `/inbox` query in `.claude/skills/inbox/SKILL.md`.
- Google Calendar: calendar id `anhtuan@hiddengem.media`.

## Intake rule (morning and midday)

Window: since the last run. Morning: since yesterday's morning run, or the
last 24 hours when that is unknown. Midday: since today's morning run, or
06:00 when unknown.

Sources, every run:

- Google Chat: `list_spaces`, then `search_messages` on every space and DM
  (`space_id` plus a `time_filter` for the window, no text query). Keep the
  messages that name him (AnhTuan, Anh Tuan, Tuan) or @mention him. Nothing
  else from Chat counts, whoever wrote it.
- Gmail: the `/inbox` query in `.claude/skills/inbox/SKILL.md`, same window,
  client mail only.
- The invocation text.

Judge each kept message the way a person reading it would:

- A request (wants work from him or the web team): exactly one Asana task
  plus one calendar block.
- A status update (tells him something, asks nothing): one FYI line in the
  draft, no task.
- Chatter (thanks, greetings, banter): ignored, not in the draft.

Priority, applied to Chat and client Gmail alike:

- An @mention of him, from a client or the team, is high priority. In Gmail
  the equivalent is a client mail with him in To (not only Cc). Due today when
  a block still fits before 17:00, otherwise due tomorrow in the first slot
  of the morning. Description line two reads `Priority: high`.
- "urgent", "asap", "today", "right now", "by EOD" or the like: due today,
  placed first. Today's other loop blocks move later to make room; what no
  longer fits goes under "Did not fit". Meetings never move.
- Anything else: due today unless the ask names a date.

Each task:

- Search Asana first (`search_tasks` by a few words of the ask). An existing
  task is reused, never duplicated.
- Project: the client's Asana project from `registry/clients.md` when the ask
  belongs to a client, otherwise his My Tasks (no project).
- Assignee: AnhTuan.
- Description: `Est:` on line one, `Priority: high` on line two when it
  applies, then the ask in his words and the source: the Chat message link,
  the Gmail thread link, or "AnhTuan, in person".
- Estimate: copy fix 30m, page change 2h, new page half a day (4h). Anything
  that fits none of these gets 2h and the draft says it is a guess.
- Block: the morning run places it with the rest (see Calendar blocks). The
  midday run places it in what is left of today, urgent first, otherwise in
  the first free slot tomorrow morning.

Chat message link: `https://chat.google.com/room/<space>/<thread>/<message>`
from the message `name` and `thread.name` (`spaces/<space>/threads/<thread>`,
`spaces/<space>/messages/<message>`); `dm` instead of `room` for a DM.

Every task created this run is listed in the draft with its source link.
Tasks created today are flagged "new today" in the standup. A task the web
team owns is read, reported, and never edited from here.

## Calendar blocks (morning)

1. Read today's events on his calendar first. Anything not created by this
   loop is a meeting and is never moved or deleted.
2. Loop-made blocks are titled `Work: <task name>` and carry
   `hgm-assistant daily loop · task <gid>` in the description. Yesterday's
   leftovers for still-open tasks are deleted and re-planned; blocks for
   completed tasks are left as the record.
3. Free time is 09:00 to 17:00 minus breaks minus meetings. Tasks are placed
   in due-date order, overdue first, using their estimate. A task that does not
   fit today is listed under "Did not fit" in the standup; nothing spills past
   17:00.
4. One `create_event` per block, no attendees, no reminders.

## Standup and team update

Both are Google Chat drafts ended with a `chat-send` block
(`screen/lib/proposal.mjs`). On the screen it becomes a Send card; in a
terminal he copies it. Nothing is ever sent by Claude. Spaces are fixed ids
from `registry/people.md`, never found by name: the morning standup goes to
Client Websites (`spaces/AAAAYu0NapQ`); the midday and end-of-day drafts go to
Testing (`spaces/AAAA8UB1iYU`).

Standup (morning), four short lines at most per section:

```
Today
- <task> (<block time>) [new today] <source link>
Blocked
- <task>: <why, who>
Team
- <Leshan/Brandon/Kyle>: <their due or overdue items, one line each>
FYI
- <status update, who, source link>
```

FYI is left out when empty. Midday draft only when intake created at least
one task or found an FYI: "New since standup" with each new task, its block
time and source link, then FYI.

Team update (end of day):

```
Done
- <task> (<actual time>, <PR or site>)
Blocked
- <task>: <why>
Tomorrow
- <task>
```

## Completing tasks (end of day)

A task counts as finished when one of these is true: AnhTuan names it done in
the invocation, a PR for it merged today, or the site it belongs to had a
successful Netlify deploy after its block started. Each finished task gets a
comment `Shipped: <what, link>. Actual time: <sum of its blocks today>` via
`add_comment`, then `update_tasks` sets it completed. A task with a block but
no evidence is listed as "Not confirmed" and left open; nothing is completed
on a guess.

## Write policy for these skills

They may create, update and complete AnhTuan's own Asana tasks and his
calendar work blocks without asking. They never touch another person's task,
never move a meeting, never send a Chat message or an email. All other hub
rules in `CLAUDE.md` still apply.

## Scheduling

Out of scope for this spec. The skills run on demand; a launchd or cron entry
that calls `claude -p "/morning"` can be added later (see memory note on the
scheduled brief for the classifier constraint on `launchctl`).
