---
name: midday
description: Midday intake for AnhTuan. Use when he invokes /midday or asks what came in since the standup. Turns new asks since this morning into his Asana tasks; drafts a Chat update only when something new was created. Never sends.
---

Spec: `docs/specs/daily-loop.md`. Times in America/Toronto.

1. Run step 2 (Intake) of `.claude/skills/morning/SKILL.md` with the window
   narrowed to since 06:00 today. Skip asks already turned into tasks this
   morning (search Asana first, as the rule says).
2. Reply with one line per new task: name, project, estimate, source. Nothing
   new: one line saying so, and stop.
3. Only when at least one task was created, end the reply with a draft for
   the web team space (`list_spaces`, name contains "web"):

```chat-send
spaces/<space id>
New since standup
- <task> (<est>)
```

No calendar changes here; the next `/morning` plans them. Never say it was
sent.
