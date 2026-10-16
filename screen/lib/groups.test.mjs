import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { FOLDER_COLORS, createGroup, deleteGroup, listGroups, moveChat, moveGroup, renameGroup, setColor, setStarred } from './groups.mjs'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'groups-test-'))
after(() => fs.rmSync(root, { recursive: true, force: true }))
process.env.GROUPS_FILE = path.join(root, 'sub', 'groups.json')

test('create, rename and move round-trip through the file', () => {
  assert.deepEqual(listGroups(), [])
  const a = createGroup('  Clients   work ')
  const b = createGroup('')
  assert.equal(a.name, 'Clients work')
  assert.equal(b.name, 'New group')
  assert.equal(renameGroup(a.id, 'x'.repeat(50)).name, 'x'.repeat(40))
  assert.equal(renameGroup('nope', 'y'), null)
  assert.equal(moveChat('chat1', 'nope'), null)
  moveChat('chat1', a.id)
  moveChat('chat2', a.id)
  moveChat('chat1', b.id) // a chat lives in one group at a time
  assert.deepEqual(listGroups().map((g) => g.chatIds), [['chat2'], ['chat1']])
  moveChat('chat2', null)
  assert.deepEqual(listGroups().map((g) => g.chatIds), [[], ['chat1']])
  assert.deepEqual(fs.readdirSync(path.dirname(process.env.GROUPS_FILE)), ['groups.json'])
})

test('a group starts unstarred; setStarred flips it, null for an unknown group', () => {
  const g = createGroup('Starry')
  assert.equal(g.starred, false)
  assert.equal(setStarred(g.id, true).starred, true)
  assert.equal(listGroups().find((x) => x.id === g.id).starred, true)
  assert.equal(setStarred(g.id, false).starred, false)
  assert.equal(setStarred('nope', true), null)
})

test('deleteGroup removes only that group; its chats simply become ungrouped', () => {
  const keep = createGroup('Keep')
  const gone = createGroup('Gone')
  moveChat('c1', gone.id)
  assert.equal(deleteGroup(gone.id), true)
  assert.equal(deleteGroup(gone.id), false)
  assert.ok(listGroups().some((x) => x.id === keep.id))
  assert.ok(!listGroups().some((x) => x.id === gone.id))
  assert.ok(!listGroups().some((x) => x.chatIds.includes('c1')))
})

test('setColor takes only the palette colors; null for an unknown group or color', () => {
  const g = createGroup('Colorful')
  assert.equal(g.color, 'slate')
  assert.deepEqual(FOLDER_COLORS, ['slate', 'lavender', 'violet', 'sage', 'pink', 'yellow', 'peach', 'sky'])
  assert.equal(setColor(g.id, 'peach').color, 'peach')
  assert.equal(listGroups().find((x) => x.id === g.id).color, 'peach')
  assert.equal(setColor(g.id, '#ff0000'), null)
  assert.equal(setColor(g.id, 'url(evil)'), null)
  assert.equal(listGroups().find((x) => x.id === g.id).color, 'peach')
  assert.equal(setColor('nope', 'sky'), null)
})

test('colors saved before the Figma palette read as their nearest new one; none or unknown reads as slate', () => {
  const file = process.env.GROUPS_FILE
  const old = (id, color) => ({ id, name: id, chatIds: [], ...(color && { color }) })
  fs.writeFileSync(file, JSON.stringify([old('a', 'gray'), old('b', 'blue'), old('c', 'green'), old('d', 'purple'), old('e'), old('f', 'magenta')]))
  assert.deepEqual(listGroups().map((g) => g.color), ['slate', 'sky', 'sage', 'violet', 'slate', 'slate'])
})

test('moveGroup puts a group before or after another; null for an unknown or the same group', () => {
  for (const g of listGroups()) deleteGroup(g.id)
  const [a, b, c] = ['A', 'B', 'C'].map((n) => createGroup(n))
  const names = () => listGroups().map((g) => g.name).join('')
  moveGroup(c.id, a.id)
  assert.equal(names(), 'CAB')
  moveGroup(c.id, b.id, true)
  assert.equal(names(), 'ABC')
  moveGroup(a.id, b.id, true)
  assert.equal(names(), 'BAC')
  assert.equal(moveGroup(a.id, a.id), null)
  assert.equal(moveGroup('nope', a.id), null)
  assert.equal(moveGroup(a.id, 'nope'), null)
  assert.equal(names(), 'BAC')
})

test('moveChat orders a group: new chats on top, or just before or after another chat; a drop on itself moves nothing', () => {
  for (const g of listGroups()) deleteGroup(g.id)
  const a = createGroup('A')
  const b = createGroup('B')
  const order = (g) => listGroups().find((x) => x.id === g.id).chatIds.join(' ')
  moveChat('parker', a.id)
  moveChat('stay', a.id)
  moveChat('away', a.id)
  assert.equal(order(a), 'away stay parker')
  moveChat('parker', a.id, 'stay') // before
  assert.equal(order(a), 'away parker stay')
  moveChat('away', a.id, 'stay', true) // after
  assert.equal(order(a), 'parker stay away')
  moveChat('stay', a.id, 'stay')
  assert.equal(order(a), 'parker stay away')
  moveChat('stay', b.id, 'not-in-b') // into another group, at its top
  assert.equal(order(a), 'parker away')
  assert.equal(order(b), 'stay')
  moveChat('parker', b.id, 'stay', true)
  assert.equal(order(b), 'stay parker')
})
