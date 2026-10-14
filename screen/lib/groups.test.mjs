import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createGroup, listGroups, moveChat, renameGroup } from './groups.mjs'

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
