import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { OWN_RUNS, addDays, calendarItems, chatDays, chatSections, finished, oneLine, prOf, weekOf, whatDone } from './team-calendar.mjs'

test('a week runs Sunday to Saturday around the day', () => {
  assert.deepEqual(weekOf('2026-11-09'), ['2026-11-08', '2026-11-09', '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13', '2026-11-14'])
  assert.deepEqual(weekOf('2026-11-08')[0], '2026-11-08')
  assert.equal(addDays('2026-11-30', 7), '2026-12-07')
})

test("an agent's chats newest first under Toronto day headings, each with its time", () => {
  // Tuesday 2026-12-01, 4 PM in Toronto (UTC-5); its week runs from Sunday the 29th
  const now = Date.parse('2026-12-01T21:00:00Z')
  const chats = [
    { id: 'sat', title: 'Last Saturday', updatedAt: '2026-11-28T15:00:00Z' },
    { id: 'pm', title: 'This afternoon', updatedAt: '2026-12-01T20:13:00Z' },
    // 04:30 UTC on the 1st is 11:30 PM on the 30th in Toronto
    { id: 'late', title: 'Late last night', updatedAt: '2026-12-01T04:30:00Z' },
    { id: 'sun', title: 'Sunday', updatedAt: '2026-11-29T15:00:00Z' },
    { id: 'old', title: 'Last year', updatedAt: '2025-12-31T15:00:00Z' },
    { id: 'am', title: 'This morning', updatedAt: '2026-12-01T14:05:00Z' },
  ]
  assert.deepEqual(
    chatDays(chats, now).map((d) => [d.label, d.chats.map((c) => `${c.id} ${c.time}`)]),
    [
      ['Today', ['pm 3:13 PM', 'am 9:05 AM']],
      ['Yesterday', ['late 11:30 PM']],
      ['Sunday', ['sun 10:00 AM']],
      ['Nov 28', ['sat 10:00 AM']],
      ['Dec 31, 2025', ['old 10:00 AM']],
    ],
  )
  // on a Sunday, Saturday is Yesterday though it is last week
  const sunday = Date.parse('2026-11-29T21:00:00Z')
  assert.deepEqual(chatDays(chats.filter((c) => Date.parse(c.updatedAt) < sunday), sunday).map((d) => d.label), ['Today', 'Yesterday', 'Dec 31, 2025'])
  assert.deepEqual(chatDays([], now), [])
})

test("an agent's chat list: his pins on top, his own chats by day, the team's own runs in a group of their own; search ignores accents", () => {
  const now = Date.parse('2026-12-01T21:00:00Z') // Tuesday, 4 PM in Toronto
  const chats = [
    { id: 'w1', title: 'Work', updatedAt: '2026-12-01T20:30:00Z' },
    { id: 'pad', title: 'Padding quá to', updatedAt: '2026-12-01T20:13:00Z' },
    { id: 'pin-old', title: 'Đổi màu header', updatedAt: '2026-11-28T15:00:00Z', pinned: true },
    { id: 'w2', title: 'Work', updatedAt: '2026-11-30T15:00:00Z' },
    { id: 'rev', title: 'Daily review', updatedAt: '2026-11-30T21:00:00Z' },
    { id: 'pin-new', title: 'Aranya landing page', updatedAt: '2026-12-01T19:00:00Z', pinned: true },
    { id: 'pin-work', title: 'Work', updatedAt: '2026-11-29T15:00:00Z', pinned: true },
    { id: 'sun', title: 'Sunday plan', updatedAt: '2026-11-29T16:00:00Z' },
  ]
  const s = chatSections(chats, '', now)
  assert.deepEqual(s.pinned.map((c) => `${c.id} ${c.time}`), ['pin-new 2:00 PM', 'pin-work Sunday', 'pin-old Nov 28'], 'pinned first, newest first, a pinned Work chat too')
  assert.deepEqual(s.days.map((d) => [d.label, d.chats.map((c) => c.id)]), [['Today', ['pad']], ['Sunday', ['sun']]])
  assert.deepEqual(s.own.map((c) => `${c.id} ${c.time}`), ['w1 3:30 PM', 'rev Yesterday', 'w2 Yesterday'])
  // his search: every word, any case, with or without accents
  assert.deepEqual(chatSections(chats, 'padding QUA', now).days.flatMap((d) => d.chats.map((c) => c.id)), ['pad'])
  assert.deepEqual(chatSections(chats, 'doi mau', now).pinned.map((c) => c.id), ['pin-old'])
  const work = chatSections(chats, 'work', now)
  assert.deepEqual([work.pinned.map((c) => c.id), work.days, work.own.map((c) => c.id)], [['pin-work'], [], ['w1', 'w2']])
  assert.deepEqual(chatSections(chats, 'nothing like it', now), { pinned: [], days: [], own: [] })
  // the titles the team's own runs get, read from the code that gives them (importing it would start a server's worth)
  const source = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8')
  assert.match(source('./work.mjs'), /brain\.chat\.title = 'Work'/)
  assert.match(source('./daily-review.mjs'), new RegExp(`REVIEW_TITLE = '${OWN_RUNS[1]}'`))
  assert.match(source('./leshan.mjs'), new RegExp(`LESHAN_TITLE = '${OWN_RUNS[2]}'`))
})

test("each due task sits on its day on its agent's list, each report on the Toronto day it came", () => {
  const groups = {
    overdue: [{ gid: '1', name: 'Fix the portal ticket form', due: '2026-11-06', url: 'u1', projects: [] }],
    today: [{ gid: '2', name: 'Call with Leshan', due: '2026-11-09', url: 'u2', projects: [] }],
    upcoming: [{ gid: '3', name: 'Flohom website footer', due: '2026-11-12', url: 'u3', projects: [] }],
    none: [{ gid: '4', name: 'Screen light mode', due: '', url: 'u4', projects: [] }],
  }
  // 01:30 UTC on the 10th is still the 9th in Toronto
  const reports = [
    { id: 'r1', at: '2026-11-10T01:30:00Z', agent: 'lucas', chat: 'c1', asked: 'x', said: '**Lucas:** Done\nFooter fixed. https://github.com/x/pull/1' },
    // a research turn or a Chat check is not a finished job
    { id: 'r2', at: '2026-11-09T15:00:00Z', agent: 'lucas', chat: 'c2', asked: 'y', said: "**Guesty's webhooks are a different shape.**" },
  ]
  const { days, undated } = calendarItems(groups, reports, '2026-11-09')
  assert.deepEqual(days['2026-11-06'].map((i) => [i.agent, i.late]), [['luke', true]])
  assert.deepEqual(days['2026-11-09'].map((i) => [i.kind, i.agent, i.title]), [
    ['due', 'sophia', 'Call with Leshan'],
    ['done', 'lucas', 'Footer fixed.'],
  ])
  assert.deepEqual(days['2026-11-12'].map((i) => i.agent), ['lucas'])
  assert.deepEqual(undated.map((i) => i.agent), ['olivia'])
})

test('a report shows one line', () => {
  assert.equal(oneLine('**Emma:** 3 still need someone.\nMore here'), '3 still need someone.')
})

test('a finished job says Done first; what it did and its PR come out of it', () => {
  const r = { said: '**Mike:** **Done**\nDeck titles are 48px. https://github.com/hgmwebteam/HiddenGem-Media/pull/196' }
  assert.equal(finished(r), true)
  assert.equal(finished({ said: '**Lucas:** Not done: the build fails.' }), false)
  assert.equal(finished({ said: 'Emma: 3 still need someone.' }), false)
  assert.equal(whatDone(r), 'Deck titles are 48px.')
  assert.equal(prOf(r.said), 'https://github.com/hgmwebteam/HiddenGem-Media/pull/196')
  assert.equal(prOf('no link'), '')
})

test('a task he scheduled for an agent sits on its day, after what is due and before what is done', () => {
  const groups = { overdue: [], today: [{ gid: '2', name: 'Call with Leshan', due: '2026-11-09', url: 'u2', projects: [] }], upcoming: [], none: [] }
  const reports = [{ id: 'r1', at: '2026-11-09T16:00:00Z', agent: 'lucas', chat: 'c1', asked: 'x', said: '**Lucas:** Done\nFooter fixed.' }]
  const queues = { leo: [{ id: 'q1', text: 'Review the SOP PRs', when: '2026-11-09T22:30:00Z' }, { id: 'q2', text: 'no time' }] }
  const { days } = calendarItems(groups, reports, '2026-11-09', queues)
  assert.deepEqual(days['2026-11-09'].map((i) => [i.kind, i.agent]), [['due', 'sophia'], ['scheduled', 'leo'], ['done', 'lucas']])
})
