# HGM screen as a desktop app with tabs

AnhTuan, 2026-10-16 Loom: the screen should open like Figma's desktop app, with a home view, several chats open at
once as tabs, a "+" for a new one, and pinned tabs. Approved in chat the same day ("Install from Chrome", then the
design below).

## Decisions

- **App**: installed from Chrome as a web app (manifest + icons), not Electron. Dock icon is his round photo, its own
  window, no address bar, `start_url` `/tabs`. With `display_override: window-controls-overlay` the tab row sits in
  the title bar.
- **Tabs** (`/tabs`, `components/tabs-shell.tsx`): Home first (the sidebar, Recents, group pages), then one tab per
  open chat, then "+". A pinned tab is icon-only, sits left after Home and survives restarts. Open tabs are kept per
  device in localStorage (`hgm-tabs`). Right-click (or the Context Menu key / Shift+F10) on a tab: Pin or Unpin,
  Close, Close other tabs.
- **One frame per tab**: each tab is the existing app page in an iframe, so each chat keeps its own session and a
  background reply finishes and saves. Only the tab in front speaks and listens; a tab whose reply ended while hidden
  gets a dot. A restored tab loads only when first opened, so reopening the app starts no brains.
- **One brain per chat** (2026-10-19): opening a chat that already has a live brain (a second tab or window, a page
  reloaded mid-reply, the Daily chat while the loop runs in it) joins that brain instead of starting another, which
  would resume the same claude session and overwrite its saves. A page that joins mid-turn shows the reply so far and
  does not speak the rest from mid-sentence.
- **Working dot, then green**: a tab whose turn is still open shows a pulsing grey dot (`hgm-busy`). When the reply
  lands while he is elsewhere it turns green, until he opens that tab. A plain Chrome tab gets a green circle at the
  start of its title instead, cleared when he comes back.
- **Pause and Play**: while a reply is spoken, a Pause button sits next to "Speaking"; Play carries on from the next
  word. Sending, tapping to talk or leaving the tab still stops the reply as before.
- **One voice across tabs and windows**: the screen page he used last holds the voice (`hgm-voice` BroadcastChannel),
  so two Chrome tabs never talk over each other. Hiding a page keeps its voice; using another screen page takes it.
- **Links inside a tab** (`components/frame-bridge.tsx`): a link to a chat or a new chat asks the tab row to open or
  switch to that chat's tab; in a chat tab, a link to Recents or a group goes to Home.
- **Library refresh across tabs**: `announce()` also posts on a BroadcastChannel, so a rename in one tab shows in all.
- **Framing**: `next.config.ts` sends `frame-ancestors 'self'` (was `'none'`): the tab row frames the app on its
  own origin; no other site may embed it.
- **Manifest behind Cloudflare Access**: served by a route (`/app.webmanifest`) and linked with
  `crossorigin="use-credentials"`, since a manifest fetched without the Access cookie would get the login page.

## Left out

Hover previews of a tab, dragging tabs to reorder, moving tabs between windows, keyboard shortcuts (the installed app
gives Cmd+W to the window).

## Known cost

Each open chat tab holds a live `claude -p` brain; ten open tabs are ten processes.
