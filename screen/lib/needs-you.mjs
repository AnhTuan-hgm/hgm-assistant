// The Needs you table on the AI page (AnhTuan's Loom 16dc0b0d, 2026-11-05; designs/hub/needs-you-table.html): what
// /api/todo already returns (lib/todo.mjs: cards, needs lines, Emma items), grouped one row per agent. Pure: no store,
// no clock but `now`, nothing read or written here.

/**
 * The groups, most urgent first; a row sits in the group of its most urgent ask. First, a card that holds its agent's own
 * work (lib/todo.mjs `holds`, its why), whatever it asks (Olivia's daily review, 2026-11-16).
 */
export const GROUPS = [
  { id: 'hold', label: 'Holding their work' },
  { id: 'ship', label: 'Ready to ship' },
  { id: 'approve', label: 'Approvals' },
  { id: 'question', label: 'Questions' },
]

/** What an item asks of him: Push live, Send, Run (a fix or live step), Agree (a command), else a question. */
export function askKind(item) {
  const p = item.proposal
  if (!p) return 'question'
  if (p.kind === 'push') return 'push'
  if (p.kind === 'fix' || p.kind === 'step') return 'run'
  if (p.kind === 'command') return 'agree'
  return 'send' // a Chat draft has no kind
}

const GROUP_OF = { push: 'ship', send: 'ship', run: 'approve', agree: 'approve', question: 'question' }
const rank = (id) => GROUPS.findIndex((g) => g.id === id)
const waited = (a, b) => Date.parse(a.at || '') - Date.parse(b.at || '') || 0

/**
 * `items` as /api/todo returns them; `gone` the keys he has just handled (they fade out on the page, then leave the list
 * by themselves). Rows: { agent, name, at (the oldest ask's), asks: [{ ...item, kind, group }] }, asks most urgent group
 * first and oldest first inside it, rows oldest first inside their group. Empty groups are left out.
 */
export function needsYou(items, gone = new Set()) {
  const rows = new Map()
  for (const item of items ?? []) {
    if (gone.has(item.key)) continue
    const kind = askKind(item)
    const ask = { ...item, kind, group: item.holds ? 'hold' : GROUP_OF[kind] }
    const row = rows.get(item.agent) ?? { agent: item.agent, name: item.name, at: item.at, asks: [] }
    row.asks.push(ask)
    rows.set(item.agent, row)
  }
  for (const row of rows.values()) {
    row.asks.sort((a, b) => rank(a.group) - rank(b.group) || waited(a, b))
    row.at = row.asks.reduce((old, a) => (waited(a, { at: old }) < 0 ? a.at : old), row.asks[0].at)
  }
  return GROUPS.map((g) => ({
    ...g,
    rows: [...rows.values()].filter((r) => r.asks[0].group === g.id).sort(waited),
  })).filter((g) => g.rows.length)
}

/**
 * The same asks as the AI page's right column lists them (AnhTuan's Loom of 2026-11-27: "for notification ... so less"):
 * each ask a row of its own, in its own group rather than its agent's most urgent one, oldest first. Empty groups are
 * left out.
 */
export function needsYouList(items, gone = new Set()) {
  const asks = needsYou(items, gone).flatMap((g) => g.rows.flatMap((r) => r.asks))
  return GROUPS.map((g) => ({ ...g, asks: asks.filter((a) => a.group === g.id).sort(waited) })).filter((g) => g.asks.length)
}

/**
 * The report Hear plays for an ask (as Hear from does, app/api/agents/reports): that agent's report for the ask's chat,
 * else their latest, else null, which the page says as "Nothing new to report".
 */
export function reportFor(reports, agent, chat) {
  const mine = (reports ?? []).filter((r) => r.agent === agent)
  const latest = (list) => list.reduce((best, r) => (!best || r.at > best.at ? r : best), null)
  return latest(mine.filter((r) => chat && r.chat === chat)) ?? latest(mine)
}
