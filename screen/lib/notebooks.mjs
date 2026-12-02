import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { AGENTS, agentOf } from './agents.mjs'
import { uploadDir } from './media.mjs'
import { dataPath } from './settings.mjs'

/**
 * His notebooks, as OneNote keeps them (AnhTuan's Loom of 2026-12-02, his OneNote from 0:19: "on the left side you have
 * a different notebook ... for me ... for team ... the name of the individual ... a different topic and in the topic I
 * would be able to add page and ... make a sub page ... edit the text and be able to paste ... a link"). A notebook holds
 * sections, a section pages, and a page is a sub-page of the page above it or not. Team (every agent follows it), Me (his
 * only) and one per agent are always there; he adds others, each for everyone, one agent or only him (`for`: 'all', an
 * agent id or 'me'). The tree is ~/.hgm-screen/notebooks.json, each list in his order; each page's body is a file of its
 * own in uploads/notebooks/, a folder the brain reads (brain.mjs ADD_DIRS), so docsNote (lib/docs.mjs) points each agent
 * at the pages they follow. A body is stored as the page sends it; the page cleans it on paste and on show
 * (lib/page-html.mjs), and nothing serves it back as HTML.
 */
const file = () => process.env.NOTEBOOKS_FILE ?? dataPath('notebooks.json')
export const pageFile = (id) => path.join(uploadDir(), 'notebooks', `${id}.html`)
const MAX_HTML = 2 ** 20 // a page's body; its images are uploads of their own
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const LISTS = { notebook: 'notebooks', section: 'sections', page: 'pages' }
const list = (x) => (Array.isArray(x) ? x : [])
const named = (s, max) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, max)

function read() {
  try {
    const kept = JSON.parse(fs.readFileSync(file(), 'utf8'))
    return { notebooks: list(kept?.notebooks), sections: list(kept?.sections), pages: list(kept?.pages) }
  } catch {
    return { notebooks: [], sections: [], pages: [] }
  }
}

function write(to, text) {
  fs.mkdirSync(path.dirname(to), { recursive: true, mode: 0o700 })
  const tmp = `${to}.${process.pid}.tmp`
  fs.writeFileSync(tmp, text, { mode: 0o600 })
  fs.renameSync(tmp, to)
}
const save = (all) => write(file(), JSON.stringify(all, null, 2))

/** Every notebook, Team, Me and each agent's first (never renamed, moved or deleted), then his; their sections and pages. */
export function tree() {
  const all = read()
  const builtIn = [
    { id: 'team', name: 'Team', for: 'all' },
    { id: 'me', name: 'Me', for: 'me' },
    ...AGENTS.map((a) => ({ id: a.id, name: a.name, for: a.id })),
  ].map((b) => ({ ...b, builtIn: true }))
  return { ...all, notebooks: [...builtIn, ...all.notebooks] }
}

/** The stored node of a kind ('notebook', 'section' or 'page'), with its list; a built-in notebook is none. */
function find(all, kind, id) {
  const key = Object.hasOwn(LISTS, kind) ? LISTS[kind] : null
  return key ? { key, node: all[key].find((x) => x.id === id) } : { key, node: undefined }
}

/** A notebook of his: its new id, or null without a name or with nobody it is for. */
export function addNotebook(name, who, now = new Date()) {
  const n = named(name, 80)
  if (!n || !(who === 'all' || who === 'me' || agentOf(who))) return null
  const all = read()
  const id = crypto.randomUUID()
  all.notebooks.push({ id, name: n, for: who, at: now.toISOString() })
  save(all)
  return id
}

/** A section at the foot of a notebook: its new id, or null. */
export function addSection(notebook, name, now = new Date()) {
  const n = named(name, 80)
  if (!n || !tree().notebooks.some((b) => b.id === notebook)) return null
  const all = read()
  const id = crypto.randomUUID()
  all.sections.push({ id, notebook, name: n, at: now.toISOString() })
  save(all)
  return id
}

/** A page at the foot of a section, its body empty: its new id, or null. */
export function addPage(section, title = '', now = new Date()) {
  const all = read()
  if (!all.sections.some((s) => s.id === section)) return null
  const id = crypto.randomUUID()
  write(pageFile(id), '')
  all.pages.push({ id, section, title: named(title, 200), level: 0, at: now.toISOString() })
  save(all)
  return id
}

/** A new name for a notebook of his or a section, a new title for a page (a page's may be empty). */
export function rename(kind, id, name) {
  const all = read()
  const { node } = find(all, kind, id)
  const n = named(name, kind === 'page' ? 200 : 80)
  if (!node || (!n && kind !== 'page')) return false
  node[kind === 'page' ? 'title' : 'name'] = n
  save(all)
  return true
}

/**
 * Deletes a notebook of his with its sections and pages, a section with its pages, or a page, whose sub-pages stay as
 * pages of their own. Their files go too; images in them stay, as every upload does.
 */
export function remove(kind, id) {
  const all = read()
  const { node } = find(all, kind, id)
  if (!node) return false
  let gone = []
  if (kind === 'page') {
    const rest = all.pages.filter((p) => p.section === node.section)
    for (const p of node.level ? [] : rest.slice(rest.indexOf(node) + 1)) {
      if (!p.level) break
      p.level = 0
    }
    gone = [node]
  } else {
    const sections = new Set(kind === 'section' ? [id] : all.sections.filter((s) => s.notebook === id).map((s) => s.id))
    all.notebooks = all.notebooks.filter((b) => b.id !== id)
    all.sections = all.sections.filter((s) => !sections.has(s.id))
    gone = all.pages.filter((p) => sections.has(p.section))
  }
  all.pages = all.pages.filter((p) => !gone.includes(p))
  save(all)
  for (const p of gone) fs.rmSync(pageFile(p.id), { force: true })
  return true
}

// A page and its sub-pages: from it up to the next page at its level or above.
const blockEnd = (pages, i) => {
  let j = i + 1
  while (j < pages.length && pages[j].level > pages[i].level) j++
  return j
}

/** A section's pages with page i moved one place (dir -1 or 1) with its sub-pages, never out from under its own page. */
export function movePage(pages, i, dir) {
  const level = pages[i].level
  const end = blockEnd(pages, i)
  if (dir < 0) {
    let k = i - 1
    while (k >= 0 && pages[k].level > level) k--
    if (k < 0 || pages[k].level < level) return null
    return [...pages.slice(0, k), ...pages.slice(i, end), ...pages.slice(k, i), ...pages.slice(end)]
  }
  if (end >= pages.length || pages[end].level < level) return null
  const after = blockEnd(pages, end)
  return [...pages.slice(0, i), ...pages.slice(end, after), ...pages.slice(i, end), ...pages.slice(after)]
}

/** Moves a section within its notebook, a page within its section (movePage) or a notebook of his among his, one place. */
export function move(kind, id, dir) {
  const all = read()
  const { key, node } = find(all, kind, id)
  if (!node || (dir !== -1 && dir !== 1)) return false
  const same = kind === 'section' ? (x) => x.notebook === node.notebook : kind === 'page' ? (x) => x.section === node.section : () => true
  const group = all[key].filter(same)
  const i = group.indexOf(node)
  const swapped = group[i + dir] && group.with(i, group[i + dir]).with(i + dir, node)
  const next = kind === 'page' ? movePage(group, i, dir) : swapped
  if (!next) return false
  let n = 0
  all[key] = all[key].map((x) => (same(x) ? next[n++] : x))
  save(all)
  return true
}

/** A page becomes a sub-page of the page above it (level 1) or a page again (0); a section's first page stays a page. */
export function setLevel(id, level) {
  const all = read()
  const page = all.pages.find((p) => p.id === id)
  if (!page || (level !== 0 && level !== 1)) return false
  if (level === 1 && all.pages.find((p) => p.section === page.section) === page) return false
  page.level = level
  save(all)
  return true
}

const pageOf = (id) => (UUID.test(String(id)) ? read().pages.find((p) => p.id === id) : undefined)

/** A page's body as he left it ('' for a new one), or null for no such page. */
export function pageHtml(id) {
  if (!pageOf(id)) return null
  try {
    return fs.readFileSync(pageFile(id), 'utf8')
  } catch {
    return ''
  }
}

/**
 * Keeps a page's body as he types; false for no such page, or a body over 1 MB. A page an agent wrote (agentPage) is his
 * from his first edit, so they never write over it again.
 */
export function savePage(id, html) {
  const page = pageOf(id)
  if (!page || typeof html !== 'string' || html.length > MAX_HTML) return false
  write(pageFile(id), html)
  if (page.by) {
    const all = read()
    delete all.pages.find((p) => p.id === id).by
    save(all)
  }
  return true
}

/**
 * A page an agent writes from a page block in a reply of theirs (lib/proposal.mjs PAGE_MARK, lib/links.mjs keepOwn;
 * AnhTuan's Figma frame of 2026-12-02): only in their own notebook, in the section of that name (made when there is none),
 * marked `by` them. It replaces only a page of theirs with that section and title; a page he wrote or edited, Team, Me and
 * every other notebook stay as they are, and nothing is deleted. True when it wrote something new.
 */
export function agentPage(agent, { section, title, html } = {}, now = new Date()) {
  const [s, t] = [named(section, 80), named(title, 200)]
  if (!agentOf(agent) || !s || !t || typeof html !== 'string' || !html.trim() || html.length > MAX_HTML) return false
  const all = read()
  const same = (a, b) => a.toLowerCase() === b.toLowerCase()
  let sec = all.sections.find((x) => x.notebook === agent && same(x.name, s))
  let page = sec && all.pages.find((p) => p.section === sec.id && p.by === agent && same(p.title, t))
  if (page && pageHtml(page.id) === html) return false
  if (!sec) all.sections.push((sec = { id: crypto.randomUUID(), notebook: agent, name: s, at: now.toISOString() }))
  if (!page) all.pages.push((page = { id: crypto.randomUUID(), section: sec.id, title: t, level: 0, by: agent }))
  page.at = now.toISOString() // when they last wrote it, which the page shows
  write(pageFile(page.id), html)
  save(all)
  return true
}

/** One change from the page (app/api/notebooks): an add's new id, true for the rest, null when refused. */
export function change({ op, kind, id, name, for: who, notebook, section, dir, level } = {}) {
  if (op === 'add-notebook') return addNotebook(name, who)
  if (op === 'add-section') return addSection(notebook, name)
  if (op === 'add-page') return addPage(section, name)
  const done = { rename: () => rename(kind, id, name), remove: () => remove(kind, id), move: () => move(kind, id, dir), level: () => setLevel(id, level) }
  return Object.hasOwn(done, op) && done[op]() ? true : null
}

/**
 * The pages an agent follows, for docsNote: those of Team, of their own notebook and of any he added for everyone or for
 * them, as Notebook › Section › Page (a sub-page after its page) with the file to read; empty ones left out. `own`: a page
 * they wrote themselves (agentPage), their note rather than his.
 */
// ponytail: every page each turn; a cap or a per-notebook summary once he keeps hundreds.
export function pagesFor(agent) {
  const { notebooks, sections, pages } = tree()
  const out = []
  for (const b of notebooks.filter((x) => x.for === 'all' || x.for === agent))
    for (const s of sections.filter((x) => x.notebook === b.id)) {
      let above = ''
      for (const p of pages.filter((x) => x.section === s.id)) {
        const title = p.title || 'Untitled page'
        if (!p.level) above = title
        const at = pageFile(p.id)
        const trail = [b.name, s.name, ...(p.level ? [above] : []), title].join(' › ')
        if (fs.statSync(at, { throwIfNoEntry: false })?.size) out.push({ trail, file: at, own: p.by === agent })
      }
    }
  return out
}
