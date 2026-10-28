import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-dismissed-'))
process.env.DISMISSED_FILE = path.join(dir, 'dismissed.json')
process.env.EMMA_FILE = path.join(dir, 'emma.json')
process.env.CHATS_DIR = path.join(dir, 'chats')
const { dismiss, dismissedKeys, handled } = await import('./dismissed.mjs')
const { emmaInbox, watchPrompt } = await import('./emma.mjs')
const { myTodo } = await import('./todo.mjs')
const { emmaKey } = await import('./agents.mjs')

test('a line he put away stays off Emma\'s list and his to-do, and Emma is told he handled it', () => {
  const now = new Date().toISOString()
  const poll = { space: 'spaces/AAA', where: 'HG Announcements', from: 'Gillian', when: now, what: 'Vote in the Christmas party poll.', next: 'Vote.', owner: 'AnhTuan' }
  const flohom = { space: 'spaces/BBB', where: 'FLOHOM', from: 'Guest Relations', when: now, what: 'Cannot sign in.', next: 'Reply.', owner: 'AnhTuan' }
  fs.writeFileSync(process.env.EMMA_FILE, JSON.stringify({ checked: now, seen: '', items: [poll, flohom] }))
  assert.equal(myTodo().length, 2)
  dismiss(emmaKey(poll), 'Gillian · HG Announcements: Vote in the Christmas party poll.')
  assert.deepEqual(emmaInbox().items.map((i) => i.what), ['Cannot sign in.'])
  assert.deepEqual(myTodo().map((i) => i.key), [emmaKey(flohom)])
  assert.deepEqual(handled('emma:'), ['Gillian · HG Announcements: Vote in the Christmas party poll.'])
  assert.match(watchPrompt([], handled('emma:')), /He already handled these; leave them out .*Christmas party poll/)
  assert.doesNotMatch(watchPrompt([]), /already handled/)
})

test('keys are checked, and a line put away more than 14 days ago is forgotten', () => {
  assert.throws(() => dismiss(''), /a key/)
  dismiss('asana:1', 'old', Date.now() - 15 * 24 * 3600_000)
  dismiss('asana:2', 'new')
  assert.equal(dismissedKeys().has('asana:1'), false)
  assert.equal(dismissedKeys().has('asana:2'), true)
})
