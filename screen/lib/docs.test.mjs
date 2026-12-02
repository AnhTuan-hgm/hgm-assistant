import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-docs-'))
process.env.DOCS_FILE = path.join(dir, 'docs.json')
process.env.NOTEBOOKS_FILE = path.join(dir, 'notebooks.json')
process.env.SCREEN_UPLOADS = path.join(dir, 'uploads')
fs.mkdirSync(process.env.SCREEN_UPLOADS)
const { addDoc, docsNote, docsOf, removeDoc } = await import('./docs.mjs')

const pdf = '11111111-2222-3333-4444-555555555555.pdf'
const word = '66666666-7777-8888-9999-000000000000.docx'

test('each agent keeps their own documents, newest first, and is told where to read them', () => {
  fs.writeFileSync(path.join(dir, 'uploads', pdf), 'x')
  fs.writeFileSync(path.join(dir, 'uploads', word), 'x')
  fs.writeFileSync(path.join(dir, 'uploads', `${word}.txt`), 'x') // the Office file's text twin
  addDoc('lucas', { id: pdf, name: 'Cloudbeds API.pdf' }, new Date('2026-11-09T14:00:00Z'))
  addDoc('lucas', { id: word, name: 'Brief.docx' }, new Date('2026-11-09T15:00:00Z'))
  assert.deepEqual(docsOf('lucas').map((d) => d.name), ['Brief.docx', 'Cloudbeds API.pdf'])
  assert.deepEqual(docsOf('emma'), [])
  const note = docsNote('lucas')
  assert.match(note, /^\[Your documents\]/)
  assert.ok(note.includes(`Brief.docx: ${path.join(dir, 'uploads', word)}.txt`))
  assert.ok(note.includes(`Cloudbeds API.pdf: ${path.join(dir, 'uploads', pdf)}`))
  assert.equal(docsNote('emma'), '')
})

test('only a known agent and a real upload id; removing takes it off the list and leaves the file', () => {
  assert.equal(addDoc('nobody', { id: pdf, name: 'x' }), null)
  assert.equal(addDoc('lucas', { id: '../../etc/passwd', name: 'x' }), null)
  removeDoc('lucas', pdf)
  assert.deepEqual(docsOf('lucas').map((d) => d.name), ['Brief.docx'])
  assert.ok(fs.existsSync(path.join(dir, 'uploads', pdf)))
})

test('team files ("all") go to every agent, before their own, a spreadsheet by its text twin', () => {
  const sheet = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.xlsx'
  fs.writeFileSync(path.join(dir, 'uploads', sheet), 'x')
  fs.writeFileSync(path.join(dir, 'uploads', `${sheet}.txt`), 'x')
  assert.deepEqual(addDoc('all', { id: sheet, name: 'UAT checklist.xlsx' }).map((d) => d.name), ['UAT checklist.xlsx'])
  assert.deepEqual(docsOf('lucas').map((d) => d.name), ['Brief.docx'], "on nobody's own list")
  const lucas = docsNote('lucas')
  assert.ok(lucas.includes(`- UAT checklist.xlsx: ${path.join(dir, 'uploads', sheet)}.txt\n- Brief.docx: `))
  assert.match(docsNote('emma'), /^\[Your documents\]\n.*\n- UAT checklist\.xlsx: /)
  removeDoc('all', sheet)
  assert.equal(docsNote('emma'), '')
  assert.ok(fs.existsSync(path.join(dir, 'uploads', sheet)))
})
