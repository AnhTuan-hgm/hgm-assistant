# HGM screen: Figma-style dark layout

Date: 2026-10-14. From AnhTuan's Loom of Figma's dark file browser; design approved in chat.

## Decisions

- Dark only, Figma gray. Colors measured from the Loom: page and sidebar #2c2c2c (#2b2b2b in the
  recording), hover #383838, selected item #394360, dividers #3a3a3a. Untitled UI's `.dark-mode`
  tokens with these overrides. The wordmark uses the brand's on-dark colorway (gem #FFD602, word
  white, from hiddengem-media `src/components/hgm/wordmark.tsx`).
- Figma-style places: the sidebar lists places, not chats. Chats are listed in the main area.
- Chat pins are dropped; groups are starred instead.

## Pages (each a full page load, as before)

- `/`: the conversation (unchanged behavior, `?chat=<id>`).
- `/recents`: all chats, newest first.
- `/groups/<id>`: one group's chats. Unknown id: "That group was not found."

List pages start no brain. The sidebar lives in the root layout, so every page has it.

## Sidebar

New chat, Recents, divider, Starred (starred groups), divider, Groups (the rest) with a + to add
one. A group whose name starts with an emoji shows that emoji as its icon and the rest as its
label; otherwise a folder icon. The current page is highlighted. Group ⋯ menu: Star / Unstar,
Rename…, Delete group (confirm; its chats become ungrouped). Dropping a chat row on a group moves
it there. Drag-to-resize stays. Below lg it is the mobile header's drawer, as now.

## Lists

Header with icon and name (and the group's ⋯ menu on a group page). Rows: title, group (Recents
only), time since last use. Row click opens the chat. Row ⋯: Rename…, Move to group, Delete
(confirm). Empty states say so.

## Rename dialog

One dialog for chats and groups: input prefilled and selected, Save and Cancel, Enter saves,
the macOS emoji picker works in it, a live icon preview for groups.

## Data

- `lib/groups.mjs`: groups get `starred` (default false); `setStarred(id, starred)`,
  `deleteGroup(id)`. `/api/groups` PATCH takes `{ id, name?, starred? }`, DELETE `{ id }`.
- `lib/chats.mjs`: `pinned` is removed from `cleanPatch`, `listChats` and the typedef.
- `lib/emoji.mjs`: `splitIcon(name)` → `{ icon, label }` (icon '' when no leading emoji).
- Lists and the sidebar refresh each other through a `hgm-groups-changed` window event.

## Testing

Unit: setStarred, deleteGroup, splitIcon, chats without pinned. Browser: all three pages at 1280
and 390 px, star/unstar, rename with an emoji, delete group, move a chat, text contrast on #2c2c2c.
