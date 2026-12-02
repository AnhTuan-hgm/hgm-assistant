// A DM or agent to open on the AI team page, handed over from the team strip on any other tab
// (components/web-team-strip.tsx -> components/tabs-shell.tsx -> components/agent-orbit.tsx), or his Home: the tab row's
// gem and Shift+R show that page's Home view, its open agent or room closed (AnhTuan's Loom, 2026-11-26; 2026-12-02).
// sessionStorage is shared by the tab's frames, so the AI page reads it whether it was already open or loads later.

export const OPEN_DM_KEY = 'hgm-open-dm'
/** The message the tab row sends the AI page's frame: "a pending open is waiting, take it". */
export const OPEN_DM_MESSAGE = 'hgm-open-dm'

export type OpenDm = { space?: string; agent?: string; home?: boolean }

export function sendOpenDm(d: OpenDm) {
  try {
    sessionStorage.setItem(OPEN_DM_KEY, JSON.stringify(d))
  } catch {}
}

export function peekOpenDm(): OpenDm | null {
  try {
    const raw = sessionStorage.getItem(OPEN_DM_KEY)
    return raw ? (JSON.parse(raw) as OpenDm) : null
  } catch {
    return null
  }
}

export function takeOpenDm(): OpenDm | null {
  try {
    const raw = sessionStorage.getItem(OPEN_DM_KEY)
    if (!raw) return null
    sessionStorage.removeItem(OPEN_DM_KEY)
    return JSON.parse(raw) as OpenDm
  } catch {
    return null
  }
}
