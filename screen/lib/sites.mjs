import fs from 'node:fs'
import path from 'node:path'
import { devFor } from './agents.mjs'
import { HIDDEN_SITES } from './settings.mjs'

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

/**
 * The websites a developer looks after, for their page on the AI page (AnhTuan's Loom, 2026-11-09: "Lucas, how many
 * websites is he managing"): each client with a repo of theirs (lib/agents.mjs devFor), then their repos no client names.
 */
export function sitesOf(dev, { clients, stack } = (kept ??= { clients: registry('clients.json')?.clients ?? [], stack: registry('stack.json')?.repos ?? [] })) {
  const mine = (repo) => !HIDDEN_SITES.includes(repo.split('/').pop().toLowerCase()) && devFor(repo.split('/').pop()) === dev
  const sites = clients
    .filter((c) => c.repos?.some(mine))
    .map((c) => ({ name: c.name, domain: host(c.netlify?.[0]?.url ?? c.website), status: c.status ?? '', repos: c.repos.filter(mine) }))
  // the stack lists a repo once per checkout (a fork and the team's copy): one site each, with all of them
  const rest = new Map(sites.flatMap((s) => s.repos.map((r) => [r.split('/').pop().toLowerCase(), null])))
  for (const s of stack.filter((x) => mine(x.repo))) {
    const key = s.repo.split('/').pop().toLowerCase()
    if (rest.has(key)) rest.get(key)?.repos.push(s.repo)
    else rest.set(key, { name: s.repo.split('/').pop(), domain: DOMAIN.exec(s.notes ?? '')?.[0] ?? '', status: '', repos: [s.repo] })
  }
  return [...sites, ...[...rest.values()].filter(Boolean)]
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
