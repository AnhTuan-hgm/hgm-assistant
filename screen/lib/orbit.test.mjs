import { test, after } from 'node:test'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import assert from 'node:assert/strict'
import { PEOPLE, RECENT_MS, SEATS, WAITING_MS, isAck, markSeen, person, readSeen, seat } from './orbit.mjs'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'orbit-test-'))
after(() => fs.rmSync(root, { recursive: true, force: true }))
process.env.ORBIT_SEEN_FILE = path.join(root, 'sub', 'seen.json')
const texts = (p) => p.waiting.map((w) => w.text)

const now = Date.parse('2026-10-23T15:00:00Z')
const at = (ago) => new Date(now - ago).toISOString()
const space = { name: 'spaces/AAA', label: 'Dustin Baker', avatars: ['https://photo'], uri: 'https://chat', last: at(0) }
const msg = (me, text, ago) => ({ sender: { me }, text, time: at(ago), attachments: [] })

test('what they sent after his last message is waiting, newest last; a file counts', () => {
  const p = person(space, [msg(false, 'old ask', 9e6), msg(true, 'on it', 8e6), msg(false, 'can you fix the menu?', 2e6), msg(false, '', 1e6)], now)
  assert.deepEqual(texts(p), ['can you fix the menu?', 'Sent a file'])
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
  assert.deepEqual(texts(person(space, [msg(true, 'done', 3e6), msg(false, 'thanks!', 2e6), msg(false, 'one more: the footer?', 1e6)], now)), ['one more: the footer?'])
})

test('what he has seen stops counting; a newer message counts again', () => {
  const thread = [msg(true, 'done', 3e6), msg(false, 'can you check the menu?', 2e6), msg(false, 'and the footer?', 1e6)]
  assert.deepEqual(texts(person(space, thread, now, at(2e6))), ['and the footer?'])
  assert.deepEqual(person(space, thread, now, at(1e6)).waiting, [])
})

test('markSeen keeps one time per space and refuses anything else', () => {
  assert.deepEqual(readSeen(), {})
  assert.equal(markSeen('spaces/AAA', at(1e6)), true)
  assert.equal(markSeen('spaces/BBB', at(2e6)), true)
  assert.equal(markSeen('spaces/AAA', at(0)), true)
  assert.deepEqual(readSeen(), { 'spaces/AAA': at(0), 'spaces/BBB': at(2e6) })
  for (const [s, t] of [['../etc', at(0)], ['spaces/AAA', 'yesterday'], ['spaces/AAA', 5]]) assert.equal(markSeen(s, t), false)
})

test('seats: Dustin first, the account side, the rest by recency, the web team last; never more than PEOPLE', () => {
  const dm = (label) => ({ name: `spaces/${label.replace(/\W/g, '')}`, label })
  const others = ['Pooja Murugavel', 'Makenna Moran', 'Lily Phanthavong', 'Someone Else'].map(dm) // most recent first
  const named = [...SEATS.first, ...SEATS.last].reverse().map(dm) // in any order, mixed in
  const seated = seat([others[0], ...named.slice(0, 5), others[1], ...named.slice(5), others[2], others[3]]).map((s) => s.label)
  assert.equal(seated.length, PEOPLE)
  assert.deepEqual(seated, [...SEATS.first, 'Pooja Murugavel', 'Makenna Moran', ...SEATS.last])
  assert.deepEqual(seat([dm('Kyle Zinger'), dm('Pooja Murugavel')]).map((s) => s.label), ['Pooja Murugavel', 'Kyle Zinger'])
})
