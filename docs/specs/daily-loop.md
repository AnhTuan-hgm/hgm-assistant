# Daily loop: be AnhTuan

Date: 2026-10-16
Owner: AnhTuan Bui (anhtuan@hiddengem.media)
Status: approved

## Purpose

AnhTuan leads the web team (Leshan, Brandon, Kyle) and does design and
development himself. Three skills run his day the way he would: `/morning`
plans it, `/midday` catches what came in, `/eod` closes it out. Each run is a
one-shot `claude` session from this folder, either typed by him or scheduled.
None of them drafts a Chat message: his one report a day is Sophia's Daily
report, which the screen writes at 10:00 ("Daily report", below). On the screen every
run is Sophia's: the Daily chat is hers (AnhTuan in Olivia's chat,
2026-12-04), so she runs his daily Asana check with her job, her standing yes
and the Team channel. Each run reads this spec first; where a skill file says
otherwise, this spec wins.

## Rhythm (America/Toronto)

| When | Skill | Does |
| --- | --- | --- |
| Morning, before 09:00 | `/morning` | Sweep of all his open tasks, overview, intake, calendar blocks |
| 10:00 (screen) | Daily report | His daily update for Client Websites, once, as one Send card |
| Every 30 minutes, 09:30 to 16:30 | `/midday` | Ticks what new reports prove done, then intake |
| On the hour, 10:00 to 16:00 | Re-plan (screen) | Ticks what new reports prove done, midday's intake, then the rest of today planned again in plan order; `/midday` instead when nothing changed |
| 17:00 | `/eod` | Complete finished tasks with a comment |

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
- GitHub: `gh search prs --state open --involves @me`. A PR a task or report
  names: `gh pr view <its https URL> --json title,state,mergedAt,url`, the one
  shell command a run has on the screen.
- Team channel and reports (screen): each run starts with the Team channel,
  the last 48 hours, and the reports the team sent since her last run, under
  `[Since your last reply]`.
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
  plus one calendar block, unless it is done or a task already ("Each task",
  below).
- A status update (tells him something, asks nothing): one FYI line in the
  reply, no task.
- Chatter (thanks, greetings, banter): ignored, not in the reply.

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

- Look first, make last (AnhTuan, 2026-12-04). First the Team channel and
  reports at the top of the run: an ask a line shows finished, sent or live
  gets no task, only an FYI line, "already done", with when and by whom. Then
  Asana: `search_tasks` with a few words of the ask in `text`, leaving out
  `completed` and `is_subtask`, so open and finished tasks and subtasks all
  come back. An open task or subtask for the ask is reused, never duplicated;
  a finished one means the work is done, so no task. Work already finished
  never becomes a task.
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

Every task created this run is listed in the reply with its source link,
flagged "new today". A task the web team owns is read, reported, and never
edited from here.

## Plan order

Every plan (morning, midday, re-plan) places his open tasks in one order
(AnhTuan, 2026-10-28), so no run undoes another's:

1. His ranking first: the Asana Priority field, #1 to #9 in that order, then
   High, then everything else.
2. Due date second, overdue first, no date last.

When he tells Sophia an order, she sets the Priority field to match. The
screen works the order out for the re-plan (`screen/lib/loop.mjs`,
`planOrder`) and hands it to the turn.

## Done tasks (every run)

A task of his counts as done when one of these is true, and only then
(AnhTuan, 2026-12-04):

1. He said so: in the chat she is working in (a run's text included), or in
   a Chat message or Asana comment of his that she read.
2. Its PR (linked in the task, its comments, or a report that names the
   task) merged, on any day, and is live: `gh pr view` shows it `MERGED`, and
   the site's production deploy after its `mergedAt` finished
   (`netlify-deploy-services-reader`), or for this hub the Team channel says
   it was pulled into the live screen. Merged but not live yet is not done.
3. A teammate's report or Team channel line links that proof, a PR or the
   live page. The link is checked as in 2 and must match the task; a report
   with no link that checks out is not proof.

Before she writes, she opens the proof herself. Then `add_comment` with
`Shipped: <what, the proof link>` (at `/eod` followed by
`. Actual time: <sum of its blocks today>`), then `update_tasks` completed,
then one line in the reply: `Changed: completed <task> (<the proof>)`. No
proof: the task stays open. Nothing is completed on a guess.

Every run starts here: what the reports and Team channel lines since the last
run prove done is ticked first. The reports reach only the run that comes
next (each run takes them), so `/midday` does this too, not only the re-plan.

## Morning sweep

`/morning` starts with all his open tasks, not only today's:

1. `get_my_tasks` with `completed_since` `now` and opt_fields
   `name,due_on,notes,parent.name,projects.name,permalink_url`, every page.
2. Done ones are ticked by "Done tasks".
3. Duplicates (two open tasks for one ask: the same or nearly the same name,
   or the same source link) and nameless tasks (an empty name, or one like
   "Untitled" or "New task") are listed together, each with its link, under
   one question for his one yes. On his yes a duplicate is completed with the
   comment `Duplicate of <the kept task's link>`, keeping the older one or
   the one with more on it; a nameless task with notes is named from them,
   and one with nothing is completed with the comment
   `Empty task, closed on AnhTuan's yes`. Never a delete.
4. Late ones (due before today) are re-dated to the day the plan places
   them, unless the date was promised to a client. One late two weeks or
   more goes on the same list instead, asking whether to drop it; on his yes
   it is completed with the comment `Dropped on AnhTuan's yes`.
5. The list's question goes in the reply's `needs` block, with a `replies`
   block (for example "Yes, all of them", "Not now"), at the end of the
   reply. His to-do shows only the Daily chat's last reply, so
   until he answers, each later run that day ends with the same question
   again. The next morning makes a new list.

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
   listed under "Did not fit" in the reply; nothing spills past 17:00.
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

1. Done: each report and Team channel line since the last run that proves a
   task of his done is ticked by "Done tasks", and that task leaves the plan.
2. Intake: step 1 of `.claude/skills/midday/SKILL.md`, by the intake rule
   above. A task it creates joins the plan in its place.
3. Calendar: `list_events` on `anhtuan@hiddengem.media` for the rest of
   today. Blocks already past stay as the record. Place the open tasks in
   plan order from the next quarter hour to 17:00, each by its `Est:` (line
   one of its notes; 2h when missing), around breaks and meetings; a block
   may split across two gaps. Change only what differs: `update_event` moves
   one of her blocks, `delete_event` removes one whose task is done or no
   longer fits today, `create_event` adds a new one (title
   `Work: <task name>`, description `hgm-assistant daily loop · task <gid>`,
   no attendees, no reminders).
4. Due dates: a task due today or earlier that no longer fits before 17:00
   moves to the next weekday (`update_tasks`), unless its date was promised
   to a client; that one goes under "Did not fit" for him to decide.
5. Reply: one line per change, `Changed: <what> (<why>)`, then "Did not fit"
   when anything is left; no change at all, one line saying the plan holds.
   Then midday's FYI lines. No draft ("Daily report").

## Daily report

One report a day, and no other draft (AnhTuan in Olivia's chat, 2026-12-08:
"Sophia thi hang sang 10hAM write report to group 1 lan, doi a duyet"). On
weekdays at 10:00, or at the first loop tick after that and before 17:00 when
the screen was off, the screen writes his daily update for Client Websites
(`spaces/AAAAYu0NapQ`) once (`screen/lib/daily.mjs`, `reportTick` in
`screen/lib/loop.mjs`): a one-shot Sophia, in `dailyPrompt`'s format
(objectives for the week, each day done, Today, the rest of the week), from
the week's reports and his open Asana tasks. It lands as one Send card in a
new chat of hers titled "Daily report", in the AI group, and waits on his
Needs you; her Daily update tab shows and sends that same draft, so it goes
once. An update kept for today (his Refresh's, or one written before a
restart) is never written again that day; an earlier day's unsent card is
replaced. Its card holds nobody, and its Send closes none of Emma's items in
Client Websites. Nothing is ever sent by Claude.

`/morning`, `/midday`, the re-plan and `/eod` draft nothing: no standup, no
draft to Testing (`spaces/AAAA8UB1iYU`), no team update and no `chat-send`
block. What a run found (the plan, new tasks, FYI lines, "Did not fit",
"Not confirmed") goes in its reply. The skill files still describe those
drafts, so each run's ask says this section wins (`NO_DRAFT` in
`screen/lib/loop.mjs`).

## Completing tasks (end of day)

Candidates: today's blocks, his open tasks due today or earlier, and any task
a report since the morning names. Each one "Done tasks" proves done gets
`Shipped: <what, link>. Actual time: <sum of its blocks today>` via
`add_comment`, then `update_tasks` sets it completed. A deploy after its
block started is no proof by itself. A task with a block but no proof is
listed as "Not confirmed" and left open; nothing is completed on a guess.

## A plan for the week

A plan of the week (his ask, or Sophia's own) names each existing task by its
link (`permalink_url`), in plan order, and leaves the task as it is. It never
copies a task as a subtask of a plan task: that makes a second task for the
same work, left open when the real one is ticked. Work with no task yet gets
one by the intake rule, in its own project, never under the plan.

## Write policy: Sophia's standing yes

AnhTuan gave Sophia a standing yes on his own Asana and calendar
(2026-10-28). These skills run under it as Sophia (on the screen the Daily
chat is hers), and so does she in her own chat. Without asking she may:

- complete a task of his when "Done tasks" proves it done: he said so, its
  PR merged on any day and is live, or a teammate's report links that proof,
  which she opens before she comments and ticks it;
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
The Daily report at 10:00 is not a skill or a Daily chat turn: it gets a new
"Daily report" chat each day ("Daily report", above).

The Daily chat is Sophia's (`dailyBrain`; one made before 2026-12-04 becomes
hers at the server's start and at the next run). Each run carries her job,
her standing yes, the Team channel and the reports since her last run, shows
on her face as "daily loop", is skipped while she is stopped, and spends none
of her daily turn cap. Its asks and cards reach his Needs you as hers.
