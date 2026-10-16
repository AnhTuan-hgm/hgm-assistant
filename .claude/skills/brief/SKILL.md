---
name: brief
description: AnhTuan's morning brief. Use when they ask for the brief, "what's my day", or invoke /brief. Runs the synced morning skill with Asana and Wispr Flow sections added.
---

Invoke the synced `anthropic-skills:morning` skill (the HTML brief, not this
hub's `/morning` day planner) with the Skill tool and pass this Sections list:

- Asana: tasks assigned to me due today or overdue, via `get_my_tasks`. One
  line each: task name, project, due date. Overdue first.
- Wispr Flow: scratchpad notes from the last 24 hours, via
  `search_scratchpad_notes`. One line per note, in my words. Convert UTC
  timestamps to America/Toronto.

Skip Google Chat; it is broken (see `registry/connectors.md`). Say so in one
line under the brief instead of failing.

Every item must name its source. No writes: this skill reads only.
