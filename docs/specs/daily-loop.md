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
| Every 30 minutes, 09:30 to 16:30 | `/midday` | Intake only; a draft only when something new came in |
| On the hour, 10:00 to 16:00 | Re-plan (screen) | Midday's intake, then the rest of today planned again in plan order; `/midday` instead when nothing changed |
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
  of the morning. Description line two reads `Priority: high`, and the
  Priority field is set to High unless he ranked it #1 to #9.
- "urgent", "asap", "today", "right now", "by EOD" or the like: due today,
  Priority field High, so it comes right after what he ranked (Plan order).
  Today's other blocks of hers move later to make room; what no longer fits
  goes under "Did not fit". Meetings never move.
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
  midday run places it in what is left of today in plan order, otherwise in
  the first free slot tomorrow morning.

Chat message link: `https://chat.google.com/room/<space>/<thread>/<message>`
from the message `name` and `thread.name` (`spaces/<space>/threads/<thread>`,
`spaces/<space>/messages/<message>`); `dm` instead of `room` for a DM.

Every task created this run is listed in the draft with its source link.
Tasks created today are flagged "new today" in the standup. A task the web
team owns is read, reported, and never edited from here.

## Plan order

Every plan (morning, midday, re-plan) places his open tasks in one order
(AnhTuan, 2026-10-28), so no run undoes another's:

1. His ranking first: the Asana Priority field, #1 to #9 in that order, then
   High, then everything else.
2. Due date second, overdue first, no date last.

When he tells Sophia an order, she sets the Priority field to match. The
screen works the order out for the re-plan (`screen/lib/loop.mjs`,
`planOrder`) and hands it to the turn.

## Calendar blocks (morning)

1. Read today's events on his calendar first. Her blocks are titled
   `Work: <task name>` and carry `hgm-assistant daily loop · task <gid>` (made
   by a loop run) or `Planned by Sophia · task <gid>` (made by Sophia in her
   chat) in the description; both are hers to move. Every other event is a
   meeting and is never moved or deleted.
2. Yesterday's leftovers and today's blocks for still-open tasks are deleted
   and re-planned; blocks for completed tasks are left as the record.
3. Free time is 09:00 to 17:00 minus breaks minus meetings. Tasks are placed
   in plan order using their estimate. A task that does not fit today is
   listed under "Did not fit" in the standup; nothing spills past 17:00.
4. One `create_event` per block, no attendees, no reminders.

## Re-plan (on the hour, 10:00 to 16:00)

No skill of its own: the screen (`screen/lib/loop.mjs`) reads his open Asana
tasks first. When their Priority fields and due dates are as they were at
the last re-plan that day, it runs `/midday` instead, so intake still
happens. Otherwise it starts a turn in the Daily chat that points here and
lists his open tasks in plan order, one per line as
`gid | Priority | due | name`. Those lines are the plan, not asks. Without
them (the screen could not read Asana), read `get_my_tasks` with opt_fields
`name,due_on,due_at,notes,custom_fields.name,custom_fields.display_value`
and put them in plan order yourself. Then:

1. Intake: step 1 of `.claude/skills/midday/SKILL.md`. A task it creates
   joins the plan in its place.
2. Calendar: `list_events` on `anhtuan@hiddengem.media` for the rest of
   today. Blocks already past stay as the record. Place the open tasks in
   plan order from the next quarter hour to 17:00, each by its `Est:` (line
   one of its notes; 2h when missing), around breaks and meetings; a block
   may split across two gaps. Change only what differs: `update_event` moves
   one of her blocks, `delete_event` removes one whose task is done or no
   longer fits today, `create_event` adds a new one (title
   `Work: <task name>`, description `hgm-assistant daily loop · task <gid>`,
   no attendees, no reminders).
3. Due dates: a task due today or earlier that no longer fits before 17:00
   moves to the next weekday (`update_tasks`), unless its date was promised
   to a client; that one goes under "Did not fit" for him to decide.
4. Reply: one line per change, `Changed: <what> (<why>)`, then "Did not fit"
   when anything is left; no change at all, one line saying the plan holds.
   Then midday's FYI lines and, only when intake created a task or found an
   FYI, midday's Testing draft (its step 4), with nothing after it.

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

## Write policy: Sophia's standing yes

AnhTuan gave Sophia a standing yes on his own Asana and calendar
(2026-10-28). These skills run under it, and so does Sophia in her own chat.
Without asking she may:

- complete a task of his when it is clearly done: he said so, its PR merged,
  or it is live (the evidence in "Completing tasks" counts);
- move a slipped due date, unless the date was promised to a client;
- set the Priority field from his ranking;
- create, move or delete his own `Work:` blocks (both markers above).

After each change, one short line in the chat where it happened says what
changed and why: `Changed: <what> (<why>)`. A loop run's reply is never
spoken, so the line is silent there. She never touches another person's
task, never deletes a task, never moves or deletes a meeting or an event
with other people, never sends a Chat message or an email. Anything for
other people, client-facing or unclear still needs his yes. All other hub
rules in `CLAUDE.md` still apply.

## Scheduling

The screen server runs the skills by itself (`screen/lib/loop.mjs`), each as
a turn in its Daily chat: `/morning` at 09:00, `/midday` every 30 minutes
from 09:30 to 16:30 with the re-plan on the hour from 10:00 to 16:00, `/eod`
at 17:00, weekdays America/Toronto. The skills also run when he types them.
