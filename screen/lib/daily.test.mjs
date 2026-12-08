import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-daily-'))
process.env.HOME = dir // every other data file (lib/settings.mjs dataPath): never the real ~/.hgm-screen
process.env.DAILY_FILE = path.join(dir, 'daily.json')
process.env.CHATS_DIR = path.join(dir, 'chats')
process.env.GROUPS_FILE = path.join(dir, 'groups.json')
process.env.CLAUDE_BIN = '/usr/bin/false' // a write these tests do not expect fails at once, never a real claude
const { dailyPrompt, dailyUpdate, doneDays, place, sendDay, sendDaily, startReport, DAILY_SPACE, REPORT_TITLE } = await import('./daily.mjs')
const { getChat, saveChat } = await import('./chats.mjs')
const kept = () => JSON.parse(fs.readFileSync(process.env.DAILY_FILE, 'utf8'))

test('sendDay: today in Toronto all day, the day Sophia writes it at 10 AM; a weekend is Monday', () => {
  assert.equal(sendDay(Date.parse('2026-10-28T13:00:00Z')), '2026-10-28') // Wed 9 AM
  assert.equal(sendDay(Date.parse('2026-10-28T21:00:00Z')), '2026-10-28') // Wed 5 PM: no evening-before draft any more
  assert.equal(sendDay(Date.parse('2026-10-29T02:00:00Z')), '2026-10-28') // Wed 10 PM Toronto, Thursday in UTC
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
  assert.equal(kept().sent.name, 'spaces/x/messages/1')
})

test("the day's update is one Send card in a new Daily report chat of Sophia's, in the AI group, holding nobody; her tab shows it and opening it writes nothing", async () => {
  fs.writeFileSync(process.env.GROUPS_FILE, JSON.stringify([{ id: 'g-ai', name: 'AI', chatIds: [] }]))
  const now = Date.parse('2026-12-08T15:00:00Z') // Tue 10:00 Toronto
  place('Good morning, everyone.', '2026-12-08', now)
  const k = kept()
  const chat = getChat(k.chat)
  assert.deepEqual([chat.title, chat.agent, chat.turns.length], [REPORT_TITLE, 'sophia', 1])
  const card = chat.turns[0].proposal
  assert.deepEqual([card.id, card.kind, card.space, card.text, card.daily], [k.id, 'chat', DAILY_SPACE, 'Good morning, everyone.', true])
  assert.deepEqual(JSON.parse(fs.readFileSync(process.env.GROUPS_FILE, 'utf8'))[0].chatIds, [k.chat])
  // on Needs you as Sophia's Send line, which holds nobody (lib/todo.mjs, as #345's Daily chat card)
  const { holds, myTodo } = await import('./todo.mjs')
  const line = myTodo(now).find((i) => i.key === `${k.chat}-card-${k.id}`)
  assert.deepEqual([line.agent, line.text, line.daily, holds(line, now), line.holds], ['sophia', 'Check the Chat draft and tap Send', true, false, undefined])
  const tab = dailyUpdate({ now: now + 3600_000 }) // an hour on, when the old tab wrote it again
  assert.deepEqual([tab.for, tab.text, tab.sent, tab.working], ['2026-12-08', 'Good morning, everyone.', null, false])
})

test("his Refresh rewrites the day's unsent card in place; the tab's Send goes through the card, so it goes once and is never written again", async () => {
  const now = Date.parse('2026-12-08T15:30:00Z')
  const before = kept()
  place('Good morning, everyone. Again.', '2026-12-08', now)
  const k = kept()
  assert.deepEqual([k.chat, k.id], [before.chat, before.id], 'the same chat and card')
  assert.equal(getChat(k.chat).turns[0].proposal.text, 'Good morning, everyone. Again.')
  const posts = []
  const post = async (space, text, id) => (posts.push([space, text, id]), { name: 'spaces/x/messages/2', text, createTime: '2026-12-08T15:40:00Z' })
  await sendDaily('Good morning, from the tab', { post, describe: async () => ({ sendable: true }), now })
  assert.deepEqual(posts, [[DAILY_SPACE, 'Good morning, from the tab', k.id]])
  const card = getChat(k.chat).turns[0].proposal
  assert.equal(card.sent.text, 'Good morning, from the tab', 'the card shows it went')
  const { sendDraft } = await import('./gchat.mjs')
  await sendDraft(card, 'again', post) // the card's own Send (app/api/chat-send)
  assert.equal(posts.length, 1)
  assert.equal(dailyUpdate({ force: true, now }).working, false, 'no Refresh once it went')
  place('A second one', '2026-12-08', now)
  assert.equal(kept().chat, k.chat)
  assert.equal(startReport(now, () => assert.fail('written twice')), null)
})

test("the next day's update is a new chat; an earlier day's unsent card is put away with no Send left, and a Send on the card shows on the tab", async () => {
  place('Wednesday', '2026-12-09', Date.parse('2026-12-09T15:00:00Z')) // never sent
  const wed = kept()
  const thu = Date.parse('2026-12-10T15:00:00Z')
  assert.deepEqual([dailyUpdate({ now: thu }).for, dailyUpdate({ now: thu }).text], ['2026-12-10', ''], "Wednesday's is not Thursday's")
  place('Thursday', '2026-12-10', thu)
  const k = kept()
  assert.notEqual(k.chat, wed.chat)
  const old = getChat(wed.chat).turns[0].proposal
  assert.deepEqual([old.replaced, old.cancelled, old.sent], [new Date(thu).toISOString(), new Date(thu).toISOString(), undefined])
  const { myTodo } = await import('./todo.mjs')
  assert.deepEqual(myTodo(thu).filter((i) => i.agent === 'sophia').map((i) => i.key), [`${k.chat}-card-${k.id}`])
  const chat = getChat(k.chat)
  chat.turns[0].proposal.sent = { name: 'spaces/x/messages/3', text: 'Thursday', createTime: '2026-12-10T15:05:00Z' } // as app/api/chat-send marks it
  saveChat(chat)
  assert.equal(dailyUpdate({ now: thu }).sent.name, 'spaces/x/messages/3')
})

test("a card he cancelled: no text on the tab and its Send refuses, until his Refresh writes a new card", async () => {
  const mon = Date.parse('2026-12-14T15:00:00Z')
  place('Monday', '2026-12-14', mon)
  const k = kept()
  const chat = getChat(k.chat)
  chat.turns[0].proposal.cancelled = new Date(mon).toISOString() // app/api/card-cancel
  saveChat(chat)
  assert.equal(dailyUpdate({ now: mon }).text, '')
  await assert.rejects(sendDaily('Monday', { post: async () => assert.fail('sent'), describe: async () => ({ sendable: true }), now: mon }), /cancelled/)
  place('Monday again', '2026-12-14', mon + 60_000)
  assert.notEqual(kept().chat, k.chat)
  assert.equal(dailyUpdate({ now: mon }).text, 'Monday again')
})

test("startReport: the loop's 10 AM run writes today's update unless one is kept for today", () => {
  const tue = Date.parse('2026-12-15T15:00:00Z') // Tue 10:00
  const started = []
  assert.equal(startReport(tue, (now) => (started.push(now), true)), 'Daily report started')
  assert.equal(startReport(tue, () => false), null, 'Sophia already writing it (his Refresh)')
  assert.equal(startReport(Date.parse('2026-12-14T19:00:00Z'), () => assert.fail('Monday is kept')), null)
  assert.deepEqual(started, [tue])
})
