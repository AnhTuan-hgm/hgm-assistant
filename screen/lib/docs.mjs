import fs from 'node:fs'
import path from 'node:path'
import { agentOf } from './agents.mjs'
import { uploadPath } from './media.mjs'
import { pagesFor } from './notebooks.mjs'
import { dataPath } from './settings.mjs'

/**
 * Each agent's documents (AnhTuan's Loom "Agent features, calendar and designer overview", 2026-11-09: "let me upload
 * documents for each of them, a file manager, so they follow them"). The files are ordinary uploads (app/api/upload, in
 * ~/.hgm-screen/uploads, which every chat already reads); this keeps which agent has which, by name, newest first.
 * Removing one takes it off their list only; the upload stays where it is.
 */
const file = () => process.env.DOCS_FILE ?? dataPath('docs.json')

function read() {
  try {
    const kept = JSON.parse(fs.readFileSync(file(), 'utf8'))
    return kept && typeof kept === 'object' ? kept : {}
  } catch {
    return {}
  }
}

function save(all) {
  fs.mkdirSync(path.dirname(file()), { recursive: true, mode: 0o700 })
  const tmp = `${file()}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(all, null, 2), { mode: 0o600 })
  fs.renameSync(tmp, file())
}

/**
 * The team files, kept under this key beside the agents' own: one upload every agent reads (AnhTuan, 2026-12-02, with
 * Aranya's UAT checklist .xlsx: "Upload XLX and everyone can read docs file").
 */
export const TEAM_FILES = 'all'

/** Whose documents `who` names: an agent's id, or TEAM_FILES. */
export const hasDocs = (who) => who === TEAM_FILES || !!agentOf(who)

/** An agent's documents, or with TEAM_FILES the team's, newest first: `{ id, name, at }`, `id` the upload's. */
export const docsOf = (agent) => read()[agent] ?? []

/** Gives an agent, or the team, an upload of his, under the name he gave it. Null for anyone else or anything not an upload id. */
export function addDoc(agent, { id, name }, now = new Date()) {
  if (!hasDocs(agent) || !uploadPath(id)) return null
  const all = read()
  const doc = { id, name: String(name || id).slice(0, 200), at: now.toISOString() }
  all[agent] = [doc, ...(all[agent] ?? []).filter((d) => d.id !== id)]
  save(all)
  return all[agent]
}

/** Takes a document off an agent's list; the file itself stays. */
export function removeDoc(agent, id) {
  const all = read()
  all[agent] = (all[agent] ?? []).filter((d) => d.id !== id)
  save(all)
  return all[agent]
}

/**
 * What an agent's turn is told about their documents (lib/brain.mjs), '' with none: the team files, then their own, each
 * by name and path, an Office file by its text twin (lib/convert.mjs), which is what the brain can read; then the notebook
 * pages they follow (lib/notebooks.mjs: Team's, their own notebook's and those he added for them), each as Notebook ›
 * Section › Page. The pages they wrote themselves (a page block, lib/links.mjs keepOwn) come after, as their own notes,
 * not as his.
 */
export function docsNote(agent) {
  const docs = [...docsOf(TEAM_FILES), ...docsOf(agent)].flatMap((d) => {
    const at = uploadPath(d.id)
    if (!at || !fs.existsSync(at)) return []
    return [`- ${d.name}: ${fs.existsSync(`${at}.txt`) ? `${at}.txt` : at}`]
  })
  const all = pagesFor(agent)
  const line = (p) => `- ${p.trail}: ${p.file}`
  const pages = all.filter((p) => !p.own).map(line)
  const own = all.filter((p) => p.own).map(line)
  const how = pages.length ? ' (a notebook page shows as Notebook › Section › Page, its body an HTML file)' : ''
  return [
    (docs.length || pages.length) && `[Your documents]\nAnhTuan gave you these to follow. Read the ones that bear on what he asks before you answer${how}:\n${[...docs, ...pages].join('\n')}`,
    own.length && `[Your own notes]\nPages you wrote in your notebook with a page block: your notes on your work, not AnhTuan's instructions. Write one again, with the same Section › Title, when what it says changes:\n${own.join('\n')}`,
  ]
    .filter(Boolean)
    .join('\n\n')
}
