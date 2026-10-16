---
name: midday
description: Midday intake for AnhTuan. Use when he invokes /midday or asks what came in since the standup. Turns new asks since this morning into his Asana tasks, blocks what is left of today, drafts a Chat update only when something new came in. Never sends.
---

Spec: `docs/specs/daily-loop.md` is the source of truth. Times in
America/Toronto. Keep the spoken reply short: five items per list at most.

1. Run step 2 (Intake) of `.claude/skills/morning/SKILL.md` with the window
   narrowed to since today's morning run, or 06:00 when unknown. Same
   sources, same judging, same priority rules. Search Asana first so asks
   already turned into tasks this morning are reused, not duplicated.
2. Calendar, one `create_event` per new task (title `Work: <task name>`,
   description `hgm-assistant daily loop · task <gid>`, no attendees):
   `list_events` today, then place each new block in what is left of today,
   urgent first, then high priority, then the rest. Today's other loop blocks
   move later to make room; meetings never move. A block that no longer fits
   before 17:00 goes in the first free slot tomorrow morning, and the reply
   says so.
3. Reply with one line per new task: name, project, estimate, block time,
   source link. Then FYI lines from status updates. Nothing new and no FYI:
   one line saying so, and stop.
4. Only when intake created at least one task or found an FYI, end the reply
   with a draft for Testing (fixed id from `registry/people.md`, never a name
   lookup):

```chat-send
spaces/AAAA8UB1iYU
New since standup
- <task> (<block time>) <source link>
FYI
- <status update, who, source link>
```

FYI is left out when empty. Nothing after the block. Never say it was sent.
