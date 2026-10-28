import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-daily-'))
process.env.DAILY_FILE = path.join(dir, 'daily.json')
const { dailyPrompt, doneDays, sendDay, sendDaily, DAILY_SPACE } = await import('./daily.mjs')

test('sendDay: today until 3 PM Toronto, then the next weekday; Friday evening is Monday', () => {
  assert.equal(sendDay(Date.parse('2026-10-28T13:00:00Z')), '2026-10-28') // Wed 9 AM
  assert.equal(sendDay(Date.parse('2026-10-28T21:00:00Z')), '2026-10-29') // Wed 5 PM
  assert.equal(sendDay(Date.parse('2026-10-30T21:00:00Z')), '2026-11-02') // Fri 5 PM
  assert.equal(sendDay(Date.parse('2026-10-31T15:00:00Z')), '2026-11-02') // Sat
})

test('doneDays: this week before the send day; a Monday reports last Friday', () => {
  assert.deepEqual(doneDays('2026-10-29'), ['2026-10-26', '2026-10-27', '2026-10-28'])
  assert.deepEqual(doneDays('2026-11-02'), ['2026-10-30'])
})

test('dailyPrompt has the team format: objectives, each day done, Today, the rest of the week', () => {
  const p = dailyPrompt({ day: '2026-10-29', done: ['Wed 3:00 p.m. | Leo reported: PR #80 merged'], open: ['Friday 2026-10-30 | Stay on 30a | holiday homes page'] })
  for (const part of ['`Objectives for the week:`', '`Monday:`', '`Wednesday:`', '---\n`Thursday (Today):`', '`Friday:`', 'PR #80 merged', 'holiday homes page']) assert.ok(p.includes(part), part)
  assert.ok(!p.includes('`Saturday:`'))
})

test('sendDaily posts his text to Client Websites once, and keeps it as sent', async () => {
  const now = Date.parse('2026-10-29T13:00:00Z')
  fs.writeFileSync(process.env.DAILY_FILE, JSON.stringify({ for: '2026-10-29', at: new Date(now).toISOString(), id: 'd1', space: DAILY_SPACE, text: 'draft' }))
  const posts = []
  const post = async (space, text, id) => (posts.push([space, text, id]), { name: 'spaces/x/messages/1', text, createTime: '2026-10-29T13:05:00Z' })
  const sent = await sendDaily('Good morning, edited', { post, describe: async () => ({ sendable: true }), now })
  assert.equal(sent.text, 'Good morning, edited')
  assert.deepEqual(posts, [[DAILY_SPACE, 'Good morning, edited', 'd1']])
  await sendDaily('again', { post, describe: async () => ({ sendable: true }), now })
  assert.equal(posts.length, 1, 'a second tap sends nothing')
  assert.equal(JSON.parse(fs.readFileSync(process.env.DAILY_FILE, 'utf8')).sent.name, 'spaces/x/messages/1')
})
