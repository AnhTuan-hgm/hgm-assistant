import fs from 'node:fs'
import path from 'node:path'

/**
 * The website a repo builds, for the Website column of each agent's table on the AI page (AnhTuan's Loom, 2026-10-31):
 * its client's name and domain from registry/data/clients.json (its first Netlify site, else its website), else the repo
 * with the first domain its registry/data/stack.json notes name, else the repo alone.
 */
const DOMAIN = /\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|media|studio|co|net|org|io|app)\b/i
const host = (url = '') => url.replace(/^https?:\/\//, '').split(/[/\s]/)[0]
const same = (full, repo) => full.split('/').pop().toLowerCase() === String(repo).toLowerCase()

function registry(file) {
  const root = process.env.HUB_ROOT ?? path.resolve(process.cwd(), '..') // lib/brain.mjs HUB_ROOT
  try {
    return JSON.parse(fs.readFileSync(path.join(root, 'registry/data', file), 'utf8'))
  } catch {
    return null
  }
}

// ponytail: read once per server; the registry changes monthly and the screen restarts on every merge.
let kept = null
export function siteOf(repo, { clients, stack } = (kept ??= { clients: registry('clients.json')?.clients ?? [], stack: registry('stack.json')?.repos ?? [] })) {
  const c = clients.find((x) => x.repos?.some((r) => same(r, repo)))
  if (c) return { name: c.name, domain: host(c.netlify?.[0]?.url ?? c.website) }
  const s = stack.find((x) => same(x.repo, repo))
  return { name: repo, domain: DOMAIN.exec(s?.notes ?? '')?.[0] ?? '' }
}

/** A job's numbered plan, the list its output opens with (lib/brain.mjs FIX_PLAN), its lines without numbers or marks. */
export function planOf(text = '') {
  const lines = text.slice(0, 4000).split('\n')
  const start = lines.findIndex((l) => /^\s*1[.)]\s+\S/.test(l))
  if (start < 0) return []
  const plan = []
  for (const l of lines.slice(start)) {
    const m = /^\s*\d+[.)]\s+(.*)/.exec(l)
    if (m) plan.push(m[1].replace(/\*\*|`/g, '').trim())
    else if (l.trim()) break // a line that is no step ends the list; a blank one between steps does not
  }
  return plan.slice(0, 12)
}
