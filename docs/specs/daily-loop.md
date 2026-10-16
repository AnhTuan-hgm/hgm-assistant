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

An ask is anything that wants work from him or the web team: something he
says in the invocation, a Google Chat message in a team space or DM from the
last 24 hours that names him or the web team, or a client email that asks for
a site change. Each ask becomes exactly one Asana task:

- Search Asana first (`search_tasks` by a few words of the ask). An existing
  task is reused, never duplicated.
- Project: the client's Asana project from `registry/clients.md` when the ask
  belongs to a client, otherwise his My Tasks (no project).
- Assignee: AnhTuan. Due: today unless the ask names a date.
- Description: the ask in his words, the source (thread link, Chat space and
  time, or "AnhTuan, in person"), and the estimate on the first line as
  `Est: 30m` / `Est: 2h` / `Est: 4h`.
- Estimate: copy fix 30m, page change 2h, new page half a day (4h). Anything
  that fits none of these gets 2h and the standup says it is a guess.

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
- <task> (<block time>) [new today]
Blocked
- <task>: <why, who>
Team
- <Leshan/Brandon/Kyle>: <their due or overdue items, one line each>
```

Midday draft only when intake created at least one task: "New since
standup" and the new tasks.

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
