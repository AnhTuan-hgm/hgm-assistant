import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-notebooks-'))
process.env.NOTEBOOKS_FILE = path.join(dir, 'notebooks.json')
process.env.DOCS_FILE = path.join(dir, 'docs.json')
process.env.SCREEN_UPLOADS = path.join(dir, 'uploads')
const nb = await import('./notebooks.mjs')
const { docsNote } = await import('./docs.mjs')
const { AGENTS } = await import('./agents.mjs')

const named = (kind, parent) => {
  const t = nb.tree()
  return kind === 'sections' ? t.sections.filter((s) => s.notebook === parent).map((s) => s.name) : t.pages.filter((p) => p.section === parent).map((p) => `${p.level}${p.title}`)
}

test('Team, Me and one notebook per agent are always there; his own are for everyone, one agent or only him', () => {
  assert.deepEqual(
    nb.tree().notebooks.map((b) => b.id),
    ['team', 'me', ...AGENTS.map((a) => a.id)],
  )
  assert.equal(nb.addNotebook('  ', 'all'), null)
  assert.equal(nb.addNotebook('Brand', 'nobody'), null)
  const brand = nb.addNotebook('  Brand   book ', 'all')
  const keys = nb.addNotebook('Keys', 'me')
  assert.deepEqual(nb.tree().notebooks.slice(-2).map((b) => [b.name, b.for, Boolean(b.builtIn)]), [
    ['Brand book', 'all', false],
    ['Keys', 'me', false],
  ])
  // his own are renamed, moved and deleted; the ones always there are not
  assert.equal(nb.rename('notebook', 'team', 'Crew'), false)
  assert.equal(nb.move('notebook', 'team', 1), false)
  assert.equal(nb.remove('notebook', 'lucas'), false)
  assert.ok(nb.move('notebook', keys, -1))
  assert.deepEqual(nb.tree().notebooks.slice(-2).map((b) => b.name), ['Keys', 'Brand book'])
  assert.ok(nb.rename('notebook', brand, 'Brand'))
  assert.ok(nb.remove('notebook', keys))
  assert.ok(nb.remove('notebook', brand))
})

test('sections: added at the foot, renamed, moved one place within their notebook', () => {
  assert.equal(nb.addSection('nope', 'Brand'), null)
  assert.equal(nb.addSection('team', ' '), null)
  const brand = nb.addSection('team', 'Brand')
  const clients = nb.addSection('team', 'Clients')
  nb.addSection('lucas', 'Cloudbeds')
  assert.ok(nb.move('section', clients, -1))
  assert.equal(nb.move('section', clients, -1), false) // already first
  assert.equal(nb.move('section', clients, 2), false)
  assert.deepEqual(named('sections', 'team'), ['Clients', 'Brand'])
  assert.ok(nb.rename('section', brand, 'Brand voice'))
  assert.equal(nb.rename('section', brand, ''), false)
  assert.deepEqual(named('sections', 'team'), ['Clients', 'Brand voice'])
  assert.ok(nb.remove('section', clients))
  assert.deepEqual(named('sections', 'team'), ['Brand voice'])
})

test('pages: a sub-page of the one above and back, moved with their sub-pages, bodies saved as typed', () => {
  const s = nb.addSection('team', 'Pages')
  const [a, b, c] = ['A', 'B', 'C'].map((t) => nb.addPage(s, t))
  assert.equal(nb.addPage('nope', 'X'), null)
  assert.equal(nb.setLevel(a, 1), false) // the first page has no page above it
  assert.ok(nb.setLevel(b, 1))
  assert.deepEqual(named('pages', s), ['0A', '1B', '0C'])
  assert.equal(nb.move('page', b, -1), false) // never out from under its page
  assert.equal(nb.move('page', b, 1), false)
  assert.ok(nb.move('page', c, -1)) // past A with its sub-page B
  assert.deepEqual(named('pages', s), ['0C', '0A', '1B'])
  assert.ok(nb.move('page', c, 1))
  assert.deepEqual(named('pages', s), ['0A', '1B', '0C'])
  assert.ok(nb.rename('page', c, '')) // a page's title may be empty while he types
  assert.ok(nb.rename('page', c, 'C'))

  assert.equal(nb.pageHtml(a), '')
  assert.ok(nb.savePage(a, '<p>Warm, plain words.</p>'))
  assert.equal(nb.pageHtml(a), '<p>Warm, plain words.</p>')
  assert.equal(fs.readFileSync(path.join(dir, 'uploads', 'notebooks', `${a}.html`), 'utf8'), '<p>Warm, plain words.</p>')
  assert.equal(nb.savePage(a, 'x'.repeat(2 ** 20 + 1)), false)
  assert.equal(nb.savePage('../../notebooks', 'x'), false)
  assert.equal(nb.pageHtml('11111111-2222-3333-4444-555555555555'), null)

  // deleting a page keeps its sub-pages as pages; its file goes
  assert.ok(nb.remove('page', a))
  assert.deepEqual(named('pages', s), ['0B', '0C'])
  assert.ok(!fs.existsSync(nb.pageFile(a)))
  assert.equal(nb.savePage(a, 'late'), false) // a save landing after the delete brings nothing back
  // a section takes its pages with it
  assert.ok(nb.remove('section', s))
  assert.ok(!fs.existsSync(nb.pageFile(b)) && !fs.existsSync(nb.pageFile(c)))
  assert.deepEqual(nb.tree().pages.filter((p) => p.section === s), [])
})

test('the page sends one change at a time; anything else is refused', () => {
  const s = nb.change({ op: 'add-section', notebook: 'team', name: 'Via the page' })
  assert.match(String(s), /^[0-9a-f-]{36}$/)
  assert.equal(nb.change({ op: 'move', kind: 'section', id: s, dir: '1' }), null)
  assert.equal(nb.change({ op: 'rename', kind: 'constructor', id: s, name: 'x' }), null)
  assert.equal(nb.change({ op: 'toString' }), null)
  assert.equal(nb.change({ op: 'remove', kind: 'section', id: s }), true)
})

test('each agent is told the pages of Team, their own notebook and those added for them', () => {
  const brand = nb.addSection('team', 'Brand')
  const voice = nb.addPage(brand, 'Voice')
  const examples = nb.addPage(brand, 'Examples')
  nb.addPage(brand, 'Draft') // empty: left out
  nb.setLevel(examples, 1)
  nb.savePage(voice, '<p>Warm</p>')
  nb.savePage(examples, '<p>Hi there</p>')
  const keys = nb.addPage(nb.addSection('lucas', 'Cloudbeds'), 'Keys')
  nb.savePage(keys, '<p>Sandbox only</p>')
  const taxes = nb.addPage(nb.addSection('me', 'Taxes'), 'HR Block')
  nb.savePage(taxes, '<p>His own</p>')
  const forEmma = nb.addPage(nb.addSection(nb.addNotebook('Clients', 'emma'), 'Replies'), 'Tone')
  nb.savePage(forEmma, '<p>Short</p>')

  const lucas = docsNote('lucas')
  assert.match(lucas, /^\[Your documents\]\n.*Notebook › Section › Page/)
  assert.ok(lucas.includes(`- Team › Brand › Voice: ${nb.pageFile(voice)}`))
  assert.ok(lucas.includes(`- Team › Brand › Voice › Examples: ${nb.pageFile(examples)}`))
  assert.ok(lucas.includes(`- Lucas › Cloudbeds › Keys: ${nb.pageFile(keys)}`))
  assert.ok(!lucas.includes('Draft') && !lucas.includes('HR Block') && !lucas.includes('Tone'))
  const emma = docsNote('emma')
  assert.ok(emma.includes('Team › Brand › Voice') && emma.includes(`- Clients › Replies › Tone: ${nb.pageFile(forEmma)}`))
  assert.ok(!emma.includes('Keys'))
})
