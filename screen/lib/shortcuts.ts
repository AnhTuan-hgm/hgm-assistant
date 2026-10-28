import { groupLabel, isAgents, isTeam } from '@/components/group-icon'

/**
 * ⌃⌥ + a key opens a part of the screen (AnhTuan's Loom, 2026-10-28: his MX mouse's Actions Ring sends these, set up in
 * Logi Options+ for the HGM screen app only). The tab row opens the page in its tab, or switches to it.
 */
const KEYS: Record<string, string> = {
  Digit1: 'ai', // the AI team (components/agent-orbit.tsx)
  Digit2: 'team', // the TEAM orbit (components/team-orbit.tsx)
  Digit3: '/gchat',
  Digit4: '/asana',
  Digit5: '/calendar',
  KeyN: '/', // a new chat
}

/** The page a key press asks for, or null. By `code`, since Option changes `key` on a Mac (⌥1 is "¡"). */
export function shortcutFor(e: KeyboardEvent): string | null {
  if (!e.ctrlKey || !e.altKey || e.metaKey || e.shiftKey || e.repeat) return null
  return KEYS[e.code] ?? null
}

/** Where that page lives: a group's page is found by its name, like the sidebar does; null when he has no such group. */
export async function shortcutUrl(target: string): Promise<string | null> {
  if (target.startsWith('/')) return target
  const r = await fetch('/api/groups')
  if (!r.ok) return null
  const { groups } = (await r.json()) as { groups: { id: string; name: string }[] }
  const g = groups.find((x) => (target === 'ai' ? isAgents : isTeam)(groupLabel(x.name)))
  return g ? `/groups/${g.id}` : null
}
