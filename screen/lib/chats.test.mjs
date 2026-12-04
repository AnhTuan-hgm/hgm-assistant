import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { cleanPatch, deleteChat, getChat, listChats, newChatId, saveChat, titleFor, updateChat } from './chats.mjs'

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

test('updateChat renames, and changes nothing else', () => {
  fresh('update')
  const c = chat({ title: 'old title', turns: [{ role: 'you', text: 'hi' }] })
  saveChat(c)
  const after = updateChat(c.id, { title: '  New\n name ', pinned: true, turns: [], updatedAt: 'x' })
  assert.equal(after.title, 'New name')
  assert.equal(after.pinned, undefined)
  assert.deepEqual(getChat(c.id).turns, c.turns)
  assert.equal(getChat(c.id).updatedAt, c.updatedAt)
  assert.equal(updateChat(newChatId(), { title: 'x' }), null)
})

test('cleanPatch keeps only a non-empty title', () => {
  assert.deepEqual(cleanPatch({ title: '   ', pinned: true, claudeSessionId: 'x' }), {})
  assert.equal(cleanPatch({ title: 'a'.repeat(80) }).title.length, 60)
})

test('deleteChat removes the file, and only a uuid ever names one', () => {
  const dir = fresh('delete')
  const c = chat()
  saveChat(c)
  assert.equal(deleteChat(c.id), true)
  assert.equal(getChat(c.id), null)
  assert.equal(deleteChat(c.id), false)
  assert.equal(deleteChat('../escape'), false)
  assert.deepEqual(fs.readdirSync(dir), [])
})

// A title can be renamed, and deferred work is an ordinary chat even when its title starts with Call.
test('listChats keeps the call marker independent of titles and call-origin follow-up work', () => {
  fresh('call-history')
  const call = chat({ title: 'Weekly check-in', agent: 'emma', call: true })
  const followup = chat({ title: 'Call · Check tasks', agent: 'emma', callOrigin: true })
  const regular = chat({ title: 'Call', agent: 'lucas' })
  for (const c of [call, followup, regular]) saveChat(c)
  const list = listChats()
  assert.equal(list.find((c) => c.id === call.id).call, true)
  assert.equal(list.find((c) => c.id === followup.id).call, undefined)
  assert.equal(list.find((c) => c.id === regular.id).call, undefined)
  assert.equal(list.find((c) => c.id === call.id).agent, 'emma')
  assert.equal('turns' in list[0], false)
})
