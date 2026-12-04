/**
 * Messages between the tab row (/tabs, components/tabs-shell.tsx) and the app pages it shows, one per tab in an iframe.
 * Same origin only, both ways.
 *
 *   tab → row   { type: 'hgm-open', url }    open a chat (or a new one) in its own tab, or switch to it
 *               { type: 'hgm-open', url, home: true }  Shift+R: the AI team tab on its Home view, as the gem
 *               { type: 'hgm-home', url }    show this page in the Home tab
 *               { type: 'hgm-reply', chat }  a reply finished; the tab's chat is this one now
 *               { type: 'hgm-chat', chat }   the page's session is open on this chat (the AI team orbit keeps it)
 *               { type: 'hgm-busy', busy }   a turn opened or closed; the row shows a working dot meanwhile
 *               { type: 'hgm-draft', space, text }  a Chat draft came; the TEAM orbit puts it in that reply box
 *               { type: 'hgm-voice', status, paused, canPlay }  the voice's state, for the TEAM orbit's Play button
 *               { type: 'hgm-queue', agent, items }  a To-do item was sent here; the AI page's To-do list shows what is left
 *   row → tab   { type: 'hgm-active', active }  only the tab in front speaks, listens and holds an event stream; a page
 *                                               passes it on to the chat pages framed in it (components/frame-bridge.tsx)
 *               { type: 'hgm-play' }  the TEAM orbit's Play/Pause, as if pressed on the page
 *               { type: 'hgm-listen', on }  the AI page's double-click on an agent: start listening, or stop and send
 *               { type: 'hgm-queue-send', agent, id }  the AI page's Send now on a queue item: send it here, as his message
 */
export type ToRow =
  | { type: 'hgm-open' | 'hgm-home'; url: string; home?: boolean }
  | { type: 'hgm-reply' | 'hgm-chat'; chat: string }
  | { type: 'hgm-busy'; busy: boolean }
  | { type: 'hgm-draft'; space: string; text: string }
  | { type: 'hgm-voice'; status: string; paused: boolean; canPlay: boolean; agent?: string }
  | { type: 'hgm-queue'; agent: string; items: QueueItem[] }
export type ToTab =
  | { type: 'hgm-active'; active: boolean }
  | { type: 'hgm-play' }
  | { type: 'hgm-listen'; on: boolean }
  | ({ type: 'hgm-queue-send' } & QueuedRef)

/**
 * One item of an agent's To-do list, his queue for them until 2026-12-04 (lib/queue.mjs): `sent` while its work is under
 * way, `back` the line saying when and why it came back, `held` once it came back twice and waits for him; `priority`
 * Low or High (none is High) and `by` the agent who added it themself (none: he did).
 */
export type QueueItem = {
  id: string
  text: string
  files: { id: string; name: string }[]
  chat: string
  at: string
  priority?: 'high' | 'low'
  by?: string
  when?: string
  sent?: { chat: string; at: string; card?: string }
  back?: string
  tries?: number
  held?: boolean
}
/** Which item to send: the drag data of a queue item (QUEUE_DRAG), and the Send now message. */
export type QueuedRef = { agent: string; id: string }
/** A dragged queue item's data type: its own, so the chat's file drop and the to-do lines take no queue item. */
export const QUEUE_DRAG = 'application/x-hgm-queue'

/**
 * The AI page while its open meeting room shares his screen (components/meeting-rooms.tsx RoomHeader): `hgmShareFrame`
 * answers a PNG of the shared surface as it is now, or null. The room's chat, in that page's frame, calls it as he sends
 * (app/page.tsx send). A call, not a message, since it answers; same origin, so the frame may.
 */
export type ShareWindow = Window & { hgmShareFrame?: () => Promise<Blob | null> }

/** The TEAM orbit's Claude chat frame (components/team-orbit.tsx): the page inside shows only the conversation. */
export const ORBIT_FRAME = 'orbit-claude'

/**
 * This browser's marks on the team's reports (lib/reports.mjs), the AI page's (the tab row's bell read them too until
 * 2026-12-02): when he last opened each agent (a reply after it is new) and the last report he heard or put off (one
 * after it is news).
 */
export const SEEN_KEY = 'hgm-agent-seen'
export const TOLD_KEY = 'hgm-report-told'

/**
 * Light or dark (localStorage 'light' or 'dark'; unset follows the Mac): his switch in the tab row, read before each page
 * paints (app/layout.tsx).
 */
export const THEME_KEY = 'hgm-theme'

/** UI language ('en' or 'vi'): his VN/EN switch in the tab row, synced across all tab frames via localStorage. */
export type Lang = 'en' | 'vi'
export const LANG_KEY = 'hgm-lang'

/** True inside a tab of the tab row. */
export const inTab = () => typeof window !== 'undefined' && window.parent !== window

export function toRow(msg: ToRow) {
  if (inTab()) window.parent.postMessage(msg, window.location.origin)
}

/** Messages from the tab row, for this page; returns the unsubscribe. */
export function fromRow(handle: (msg: ToTab) => void) {
  const listen = (e: MessageEvent) => {
    if (e.origin !== window.location.origin || e.source !== window.parent) return
    if (['hgm-active', 'hgm-play', 'hgm-listen', 'hgm-queue-send'].includes(e.data?.type)) handle(e.data as ToTab)
  }
  window.addEventListener('message', listen)
  return () => window.removeEventListener('message', listen)
}
