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
const data = () => (kept ??= { clients: registry('clients.json')?.clients ?? [], stack: registry('stack.json')?.repos ?? [] })
export function siteOf(repo, { clients, stack } = data()) {
  const c = clients.find((x) => x.repos?.some((r) => same(r, repo)))
  if (c) return { name: c.name, domain: host(c.netlify?.[0]?.url ?? c.website) }
  const s = stack.find((x) => same(x.repo, repo))
  return { name: repo, domain: DOMAIN.exec(s?.notes ?? '')?.[0] ?? '' }
}

/**
 * The websites a developer looks after, for their page on the AI page (AnhTuan's Loom, 2026-11-09: "Lucas, how many
 * websites is he managing"): each client with a repo of theirs (lib/agents.mjs devFor), then their repos no client names.
 * `netlify` is the client's Netlify site names, for the admin links on their Links tab; the stack names none.
 */
export function sitesOf(dev, { clients, stack } = data()) {
  const mine = (repo) => !HIDDEN_SITES.includes(repo.split('/').pop().toLowerCase()) && devFor(repo.split('/').pop()) === dev
  const sites = clients
    .filter((c) => c.repos?.some(mine))
    .map((c) => ({ name: c.name, domain: host(c.netlify?.[0]?.url ?? c.website), status: c.status ?? '', repos: c.repos.filter(mine), netlify: (c.netlify ?? []).map((n) => n.site).filter(Boolean) }))
  // the stack lists a repo once per checkout (a fork and the team's copy): one site each, with all of them
  const rest = new Map(sites.flatMap((s) => s.repos.map((r) => [r.split('/').pop().toLowerCase(), null])))
  for (const s of stack.filter((x) => mine(x.repo))) {
    const key = s.repo.split('/').pop().toLowerCase()
    if (rest.has(key)) rest.get(key)?.repos.push(s.repo)
    else rest.set(key, { name: s.repo.split('/').pop(), domain: DOMAIN.exec(s.notes ?? '')?.[0] ?? '', status: '', repos: [s.repo], netlify: [] })
  }
  return [...sites, ...[...rest.values()].filter(Boolean)]
}

/**
 * The clients whose site the team has no repo for (WordPress or another site builder), offboarded ones aside, for Emma
 * (lib/emma.mjs watchPrompt): Lucas has no code to change there, so their website work is AnhTuan's, for the web team
 * (Olivia's daily review, 2026-11-19: Starlight Haven's REQ-6012 and Stay With Branch's REQ-6031 were listed for Lucas).
 * A client clients.json does not name is not on it, so its work stays Lucas's (Aranya-Stays is missing there, 2026-11-19).
 */
const noRepo = (clients) => clients.filter((c) => !c.repos?.length && c.status !== 'offboarded')
export const noRepoClients = ({ clients } = data()) => noRepo(clients).map((c) => c.name)

/**
 * The no-repo client (noRepoClients) one of his Asana tasks is for, else null: one of its projects is in that client's
 * `asana` entry (a value may hold several gids, comma-separated), or its name names them. lib/asana.mjs myTasks marks
 * the task with it, so lib/agents.mjs taskOwner keeps it off Lucas's list (Olivia's daily review, 2026-11-26: Lucas's
 * work turn took Starlight Haven's "Website Switch over for Black Friday" and could only say it was AnhTuan's).
 */
const literal = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
export function noRepoOf(name = '', gids = [], { clients } = data()) {
  const names = (c) => c.name.split(' / ').some((n) => new RegExp(`\\b${literal(n.trim())}\\b`, 'i').test(name))
  const projects = (c) => Object.values(c.asana ?? {}).some((v) => String(v).split(',').some((g) => gids.includes(g.trim())))
  return noRepo(clients).find((c) => projects(c) || names(c))?.name ?? null
}

// A job's plan lives in lib/proposal.mjs, which has no Node import, so the chat page reads it too (app/page.tsx Job).
export { planOf } from './proposal.mjs'
