import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { getChat, listChats, newChatId, saveChat, titleFor } from './chats.mjs'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'chats-test-'))
after(() => fs.rmSync(root, { recursive: true, force: true }))
// chats.mjs reads CHATS_DIR on every call, so each test gets a folder of its own.
const fresh = (name) => (process.env.CHATS_DIR = path.join(root, name))
const chat = (over = {}) => ({ id: newChatId(), title: 't', createdAt: '2026-10-14T10:00:00.000Z', updatedAt: '2026-10-14T10:00:00.000Z', claudeSessionId: '', turns: [], ...over })

test('saveChat then getChat round-trips and leaves no temp file behind', () => {
  const dir = fresh('roundtrip')
  const c = chat({ turns: [{ role: 'you', text: 'hi' }, { role: 'assistant', text: 'hello' }] })
  saveChat(c)
  assert.deepEqual(getChat(c.id), c)
  assert.deepEqual(fs.readdirSync(dir), [`${c.id}.json`])
})

test('listChats is newest first and skips files it cannot read', () => {
  const dir = fresh('list')
  const old = chat({ title: 'old', updatedAt: '2026-10-14T09:00:00.000Z' })
  const neu = chat({ title: 'new', updatedAt: '2026-10-14T11:00:00.000Z' })
  saveChat(old)
  saveChat(neu)
  fs.writeFileSync(path.join(dir, `${newChatId()}.json`), '{not json')
  fs.writeFileSync(path.join(dir, 'notes.txt'), 'x')
  assert.deepEqual(listChats(), [
    { id: neu.id, title: 'new', updatedAt: neu.updatedAt },
    { id: old.id, title: 'old', updatedAt: old.updatedAt },
  ])
})

test('listChats is empty before the folder exists', () => {
  fresh('missing')
  assert.deepEqual(listChats(), [])
})

test('getChat and saveChat refuse anything but a uuid', () => {
  fresh('ids')
  for (const id of ['../../etc/passwd', '', 'x', undefined, 42, `${newChatId()}/..`]) assert.equal(getChat(id), null)
  assert.throws(() => saveChat(chat({ id: '../escape' })), /bad chat id/)
})

test('titleFor collapses whitespace and cuts at 60 characters', () => {
  assert.equal(titleFor('  what is\n due   today  '), 'what is due today')
  const long = titleFor('a'.repeat(80))
  assert.equal(long.length, 60)
  assert.ok(long.endsWith('…'))
})
