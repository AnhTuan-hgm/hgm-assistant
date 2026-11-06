import fs from 'node:fs'
import path from 'node:path'

// The hub's design folder: designs/<client>/<page>.html (Noah's mockups). The AI page lists it read only.
const HUB_ROOT = process.env.HUB_ROOT ?? path.resolve(process.cwd(), '..')
export const DESIGNS_DIR = path.join(HUB_ROOT, 'designs')

/**
 * Every .html file under `dir`, grouped by its client folder (a file at the top is "Other"); each group and file is
 * newest first by its modified date. Empty when the folder does not exist yet.
 * @returns {{ client: string, files: { path: string, name: string, date: string }[] }[]}
 */
export function listDesigns(dir = DESIGNS_DIR) {
  if (!fs.existsSync(dir)) return []
  const byClient = new Map()
  const walk = (folder) => {
    for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) continue
      const full = path.join(folder, entry.name)
      if (entry.isDirectory()) walk(full)
      else if (entry.isFile() && entry.name.toLowerCase().endsWith('.html')) {
        const rel = path.relative(dir, full).split(path.sep).join('/')
        const client = rel.includes('/') ? rel.split('/')[0] : 'Other'
        const file = { path: rel, name: entry.name, date: fs.statSync(full).mtime.toISOString() }
        byClient.set(client, [...(byClient.get(client) ?? []), file])
      }
    }
  }
  walk(dir)
  const newest = (a, b) => Date.parse(b.date) - Date.parse(a.date)
  return [...byClient]
    .map(([client, files]) => ({ client, files: files.sort(newest) }))
    .sort((a, b) => (a.client === 'Other') - (b.client === 'Other') || a.client.localeCompare(b.client))
}

/**
 * The text of one design file, read only. `rel` is relative to `dir` and must stay inside it and end in .html.
 * @returns {string}
 */
export function readDesign(rel, dir = DESIGNS_DIR) {
  const root = path.resolve(dir)
  const full = path.resolve(root, String(rel ?? ''))
  if (!full.startsWith(root + path.sep) || !full.toLowerCase().endsWith('.html')) throw new Error('Not a design file.')
  if (!fs.existsSync(full) || !fs.statSync(full).isFile()) throw new Error('No such design file.')
  return fs.readFileSync(full, 'utf8')
}
