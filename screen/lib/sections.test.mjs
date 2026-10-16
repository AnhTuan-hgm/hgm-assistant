import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { HIDDEN, createSection, deleteSection, listSections, moveSection, placeSpace, renameSection } from './sections.mjs'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'sections-test-'))
after(() => fs.rmSync(root, { recursive: true, force: true }))
process.env.SECTIONS_FILE = path.join(root, 'sub', 'sections.json')
const ids = () => listSections().map((s) => s.id)
const spaces = () => Object.fromEntries(listSections().map((s) => [s.name, s.spaceIds]))

test('no file is just Hidden; new sections go above it and Hidden keeps its name and place', () => {
  assert.deepEqual(listSections(), [{ id: HIDDEN, name: 'Hidden', spaceIds: [] }])
  const a = createSection('  Clients  ').at(-2)
  const b = createSection('').at(-2)
  assert.equal(a.name, 'Clients')
  assert.equal(b.name, 'New section')
  assert.deepEqual(ids(), [a.id, b.id, HIDDEN])
  assert.equal(renameSection(HIDDEN, 'x'), null)
  assert.equal(renameSection(b.id, 'Web Team').at(1).name, 'Web Team')
  assert.equal(
    moveSection(a.id, b.id, true)
      .map((s) => s.id)
      .join(),
    [b.id, a.id, HIDDEN].join(),
  )
  assert.equal(moveSection(a.id, HIDDEN, true), null)
  assert.equal(moveSection(HIDDEN, a.id), null)
  assert.equal(deleteSection(HIDDEN), null)
  assert.deepEqual(
    deleteSection(a.id).map((s) => s.id),
    [b.id, HIDDEN],
  )
  deleteSection(b.id)
})

test('a space lives in one section at a time, placed at the top or next to a target', () => {
  const c = createSection('Clients').at(-2)
  const w = createSection('Web').at(-2)
  assert.equal(placeSpace('spaces/a', 'nope'), null)
  assert.equal(placeSpace('not a space', c.id), null)
  placeSpace('spaces/a', c.id)
  placeSpace('spaces/b', c.id) // top
  placeSpace('spaces/c', c.id, 'spaces/b', true) // after b
  assert.deepEqual(spaces().Clients, ['spaces/b', 'spaces/c', 'spaces/a'])
  placeSpace('spaces/c', w.id)
  placeSpace('spaces/a', HIDDEN)
  assert.deepEqual(spaces(), { Clients: ['spaces/b'], Web: ['spaces/c'], Hidden: ['spaces/a'] })
  placeSpace('spaces/a', null) // unhidden, back to Other
  assert.deepEqual(spaces().Hidden, [])
  assert.deepEqual(placeSpace('spaces/b', c.id, 'spaces/b').find((s) => s.id === c.id).spaceIds, ['spaces/b'])
  assert.deepEqual(fs.readdirSync(path.dirname(process.env.SECTIONS_FILE)), ['sections.json'])
})
