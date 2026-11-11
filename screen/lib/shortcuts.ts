import { groupLabel, isAgents, isTeam } from '@/components/group-icon'

// ⌃⌥ + a key, and Shift+R, in a .mjs so lib/shortcut-keys.test.mjs can run it.
export { shortcutFor } from '@/lib/shortcut-keys.mjs'

/** Where that page lives: a group's page is found by its name, like the sidebar does; null when he has no such group. */
export async function shortcutUrl(target: string): Promise<string | null> {
  if (target.startsWith('/')) return target
  const r = await fetch('/api/groups')
  if (!r.ok) return null
  const { groups } = (await r.json()) as { groups: { id: string; name: string }[] }
  const g = groups.find((x) => (target === 'ai' ? isAgents : isTeam)(groupLabel(x.name)))
  return g ? `/groups/${g.id}` : null
}
