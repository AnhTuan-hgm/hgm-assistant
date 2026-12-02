/**
 * ⌃⌥ + a key opens a part of the screen (AnhTuan's Loom, 2026-10-28: his MX mouse's Actions Ring sends these, set up in
 * Logi Options+ for the HGM screen app only). The tab row opens the page in its tab, or switches to it.
 */
const KEYS = {
  Digit1: 'ai', // the AI team (components/agent-orbit.tsx)
  Digit2: 'team', // the TEAM orbit (components/team-orbit.tsx)
  Digit3: '/gchat',
  Digit4: '/asana',
  Digit5: '/calendar',
  KeyN: '/', // a new chat
}

/** Focus where a key types: an input, textarea, select or contenteditable. */
const typing = (t) => Boolean(t && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)))

/**
 * The page a key press asks for, or null. By `code`, since Option changes `key` on a Mac (⌥1 is "¡").
 * Shift+R is 'home', the tab row's gem (AnhTuan, 2026-11-11; its house icon until 2026-12-02): the AI team on its Home view, the open agent or room
 * closed (AnhTuan's Loom, 2026-11-26), where ⌃⌥1 keeps them. Not where it types a capital R; ⌘⇧R stays Chrome's reload.
 * @param {KeyboardEvent} e
 * @returns {string | null}
 */
export function shortcutFor(e) {
  if (e.repeat || e.metaKey) return null
  if (e.shiftKey && !e.ctrlKey && !e.altKey) return e.code === 'KeyR' && !typing(e.target) ? 'home' : null
  if (!e.ctrlKey || !e.altKey || e.shiftKey) return null
  return KEYS[e.code] ?? null
}
