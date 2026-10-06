---
name: tasks
description: AnhTuan's Asana tasks grouped by urgency. Use when they ask what is due, what is overdue, "my tasks", or invoke /tasks. Proposes changes, applies them only on an explicit yes.
---

1. Asana `get_my_tasks` (incomplete only). Workspace gid 1207045074636337.
2. Group: overdue, due today, due this week, no due date. Within a group,
   sort by due date then project.
3. One line per task: name, project, due date, assignee if not me. Link each
   task.
4. If anything looks blocked (a story says "waiting", or the task is overdue
   by more than a week), call it out under "Possibly blocked" with the reason
   quoted from `get_task_stories`.
5. Suggest at most three changes (reschedule, complete, reassign). Apply with
   `update_tasks` only after AnhTuan says yes to a specific one. Never create or
   delete tasks without being asked.

As-of time goes at the top of the list.
