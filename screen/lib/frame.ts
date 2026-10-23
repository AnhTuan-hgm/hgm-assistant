/**
 * Messages between the tab row (/tabs, components/tabs-shell.tsx) and the app pages it shows, one per tab in an iframe.
 * Same origin only, both ways.
 *
 *   tab → row   { type: 'hgm-open', url }    open a chat (or a new one) in its own tab, or switch to it
 *               { type: 'hgm-home', url }    show this page in the Home tab
 *               { type: 'hgm-reply', chat }  a reply finished; the tab's chat is this one now
 *               { type: 'hgm-busy', busy }   a turn opened or closed; the row shows a working dot meanwhile
 *               { type: 'hgm-draft', space, text }  a Chat draft came; the TEAM orbit puts it in that reply box
 *   row → tab   { type: 'hgm-active', active }  only the tab in front speaks and listens
 */
export type ToRow =
  | { type: 'hgm-open' | 'hgm-home'; url: string }
  | { type: 'hgm-reply'; chat: string }
  | { type: 'hgm-busy'; busy: boolean }
  | { type: 'hgm-draft'; space: string; text: string }
export type ToTab = { type: 'hgm-active'; active: boolean }

/** The TEAM orbit's Claude chat frame (components/team-orbit.tsx): the page inside shows only the conversation. */
export const ORBIT_FRAME = 'orbit-claude'

/** True inside a tab of the tab row. */
export const inTab = () => typeof window !== 'undefined' && window.parent !== window

export function toRow(msg: ToRow) {
  if (inTab()) window.parent.postMessage(msg, window.location.origin)
}

/** Messages from the tab row, for this page; returns the unsubscribe. */
export function fromRow(handle: (msg: ToTab) => void) {
  const listen = (e: MessageEvent) => {
    if (e.origin === window.location.origin && e.source === window.parent && e.data?.type === 'hgm-active') handle(e.data as ToTab)
  }
  window.addEventListener('message', listen)
  return () => window.removeEventListener('message', listen)
}
