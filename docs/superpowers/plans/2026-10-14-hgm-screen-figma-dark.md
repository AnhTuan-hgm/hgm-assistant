# HGM screen Figma-style dark layout: plan

Spec: `docs/superpowers/specs/2026-10-14-hgm-screen-figma-dark-design.md`. Checks after every
task: `node --test --test-timeout=20000 lib/*.test.mjs`, `npx tsc --noEmit`, `npm run lint`.
Commits only when AnhTuan asks.

1. **Data, test first.** `lib/groups.test.mjs`: setStarred flips the flag and returns the group
   (null for unknown); deleteGroup removes it and returns true (false for unknown); createGroup
   starts unstarred. `lib/emoji.test.mjs`: "💎 Branding" → { icon: "💎", label: "Branding" },
   "👨‍💻 Dev" keeps the ZWJ sequence, "Clients" → { icon: "", label: "Clients" }, "💎" alone →
   label "💎"-less fallback "Untitled". `lib/chats.test.mjs`: drop pinned expectations. Then
   implement in groups.mjs, emoji.mjs, chats.mjs; `/api/groups` PATCH/DELETE.
2. **Theme.** `app/layout.tsx` html gets `dark-mode`; `app/globals.css` sets `color-scheme: dark`
   and the measured overrides on `.dark-mode`; wordmark to the on-dark colorway.
3. **Shared pieces.** `components/rename-dialog.tsx`, `components/confirm-dialog.tsx`,
   `components/group-icon.tsx` (emoji or folder), `components/chat-list.tsx` (rows + row menu).
4. **Sidebar.** Rewrite `components/chat-sidebar.tsx` to places + starred/groups + group menu;
   mount it in `app/layout.tsx`; drop the sidebar, chats state and list refresh from `app/page.tsx`.
5. **Pages.** `app/recents/page.tsx`, `app/groups/[id]/page.tsx`.
6. **Verify** in the browser at 1280 and 390 px with a throwaway chat and group; README note.
