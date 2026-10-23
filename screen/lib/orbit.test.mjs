import { test } from 'node:test'
import assert from 'node:assert/strict'
import { RECENT_MS, WAITING_MS, isAck, person } from './orbit.mjs'

const now = Date.parse('2026-10-23T15:00:00Z')
const at = (ago) => new Date(now - ago).toISOString()
const space = { name: 'spaces/AAA', label: 'Dustin Baker', avatars: ['https://photo'], uri: 'https://chat', last: at(0) }
const msg = (me, text, ago) => ({ sender: { me }, text, time: at(ago), attachments: [] })

test('what they sent after his last message is waiting, newest last; a file counts', () => {
  const p = person(space, [msg(false, 'old ask', 9e6), msg(true, 'on it', 8e6), msg(false, 'can you fix the menu?', 2e6), msg(false, '', 1e6)], now)
  assert.deepEqual(p.waiting, ['can you fix the menu?', 'Sent a file'])
  assert.equal(p.recent, false)
  assert.equal(p.name, 'Dustin Baker')
  assert.equal(p.avatar, 'https://photo')
})

test('his reply last means nobody is waiting', () => {
  assert.deepEqual(person(space, [msg(false, 'hi', 2e6), msg(true, 'hey', 1e6)], now).waiting, [])
})

test('a message in the last 15 minutes is recent; an unanswered one older than three days is not waiting', () => {
  assert.equal(person(space, [msg(false, 'now', RECENT_MS - 1)], now).recent, true)
  assert.equal(person(space, [msg(false, 'then', RECENT_MS + 1)], now).recent, false)
  assert.deepEqual(person(space, [msg(false, 'thanks!', WAITING_MS + 1)], now).waiting, [])
})

test('no messages: nobody waiting, not recent, last from the space', () => {
  const p = person(space, [], now)
  assert.deepEqual([p.waiting, p.recent, p.last], [[], false, space.last])
})

test('a short thank-you closes the conversation; a question or a file does not', () => {
  for (const t of ['Perfect thanks!', 'THANKSS', 'Thank you!', 'wahoooooooooo', '👍', 'ok thank you so much']) assert.equal(isAck(t), true, t)
  for (const t of ['', 'Thanks, can you also fix the footer?', 'https://www.instagram.com/p/C6oXuhELY-O/']) assert.equal(isAck(t), false, t)
  assert.deepEqual(person(space, [msg(true, 'done', 3e6), msg(false, 'can you check the menu?', 2e6), msg(false, 'Perfect thanks!', 1e6)], now).waiting, [])
  assert.deepEqual(person(space, [msg(true, 'done', 3e6), msg(false, 'thanks!', 2e6), msg(false, 'one more: the footer?', 1e6)], now).waiting, ['one more: the footer?'])
})
