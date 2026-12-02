import fs from 'node:fs'
import path from 'node:path'
import { agentOf } from './agents.mjs'
import { agentPage } from './notebooks.mjs'
import { MAX_LINKS } from './proposal.mjs'
import { dataPath } from './settings.mjs'

/**
 * The links an agent keeps for themself (AnhTuan's Figma frame of 2026-12-02, Refresh on their screen): a reply of theirs
 * with a links block (lib/proposal.mjs LINKS_MARK) puts each new https link in it on their Links tab, after the ones
 * settings.json gives them, newest first, the last MAX_LINKS kept; so "save X into your links" needs no code change, as
 * Mike's #324 and Luke's #327 did. His × takes one off for good: a link he took off is never added again. Kept in
 * ~/.hgm-screen/links.json as { [agent]: { links: [{ name, url, at }], gone: [url] } }.
 */
const file = () => process.env.LINKS_FILE ?? dataPath('links.json')
const GONE = 200 // the links he took off, remembered per agent

function read() {
  try {
    const kept = JSON.parse(fs.readFileSync(file(), 'utf8'))
    return kept && typeof kept === 'object' && !Array.isArray(kept) ? kept : {}
  } catch {
    return {}
  }
}

/** Temp file then rename, like docs.mjs. */
function save(all) {
  fs.mkdirSync(path.dirname(file()), { recursive: true, mode: 0o700 })
  const tmp = `${file()}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(all, null, 2), { mode: 0o600 })
  fs.renameSync(tmp, file())
}

const href = (url) => {
  try {
    return new URL(url).href
  } catch {
    return url
  }
}
const mine = (all, agent) => ({ links: all[agent]?.links ?? [], gone: all[agent]?.gone ?? [] })

/** An agent's own links, newest first: `{ name, url, at }`. */
export const linksOf = (agent) => mine(read(), agent).links

/**
 * Puts a reply's links (lib/proposal.mjs linkOf's, so https only) on an agent's Links tab, newest first, the last
 * MAX_LINKS kept. One they have already, from settings.json or saved, or that he took off, is skipped. How many went on.
 */
export function addLinks(agent, links, now = new Date()) {
  const a = agentOf(agent)
  if (!a || !links?.length) return 0
  const all = read()
  const kept = mine(all, agent)
  const have = new Set([...(a.links ?? []).map((l) => href(l.url)), ...kept.links.map((l) => l.url), ...kept.gone])
  const fresh = []
  for (const { name, url } of links) {
    if (have.has(url)) continue
    have.add(url)
    fresh.push({ name, url, at: now.toISOString() })
  }
  if (!fresh.length) return 0
  all[agent] = { ...kept, links: [...fresh, ...kept.links].slice(0, MAX_LINKS) }
  save(all)
  return Math.min(fresh.length, MAX_LINKS)
}

/** His × on one of their own links: off their Links tab and never added again. The links left. */
export function removeLink(agent, url) {
  if (!agentOf(agent) || typeof url !== 'string') return null
  const all = read()
  const kept = mine(all, agent)
  all[agent] = { links: kept.links.filter((l) => l.url !== url), gone: [url, ...kept.gone.filter((u) => u !== url)].slice(0, GONE) }
  save(all)
  return all[agent].links
}

/**
 * What a reply of theirs keeps (lib/proposal.mjs takeNeeds): its links on their Links tab, its pages in their own notebook
 * (lib/notebooks.mjs agentPage). How many of each changed, for the line by their Refresh (lib/refresh.mjs).
 */
export function keepOwn(agent, { links = [], pages = [] } = {}) {
  if (!agentOf(agent)) return { links: 0, pages: 0 }
  return { links: addLinks(agent, links), pages: pages.filter((p) => agentPage(agent, p)).length }
}

/** "2 links, 3 pages", "1 link", or "Nothing new". */
export const changedLine = ({ links = 0, pages = 0 }) =>
  [links && `${links} link${links === 1 ? '' : 's'}`, pages && `${pages} page${pages === 1 ? '' : 's'}`].filter(Boolean).join(', ') || 'Nothing new'

/** What an agent's turn is told about their links (lib/brain.mjs), '' with none: settings.json's, then their own. */
export function linksNote(agent) {
  const all = [...(agentOf(agent)?.links ?? []), ...linksOf(agent)]
  return all.length ? `[Your links, on your Links tab]\n${all.map((l) => `- ${l.name}: ${l.url}`).join('\n')}` : ''
}
