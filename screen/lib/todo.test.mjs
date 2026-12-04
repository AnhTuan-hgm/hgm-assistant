import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-todo-'))
process.env.CHATS_DIR = path.join(dir, 'chats')
process.env.EMMA_FILE = path.join(dir, 'emma.json')
process.env.DISMISSED_FILE = path.join(dir, 'dismissed.json')
process.env.ROOMS_FILE = path.join(dir, 'rooms.json')
process.env.STOP_FILE = path.join(dir, 'stopped.json')
const { saveChat, setDailyChatId } = await import('./chats.mjs')
const { dismiss, timeOf } = await import('./dismissed.mjs')
const { setStopped } = await import('./stop.mjs')
const { holds, myAuto, myDone, myTodo } = await import('./todo.mjs')
const { takeNeeds } = await import('./proposal.mjs')
const { needsYou, needsYouList } = await import('./needs-you.mjs')

test('takeNeeds takes the needs block out, before a card, and keeps numbers that start a need', () => {
  const { rest, needs } = takeNeeds('Four things.\n```needs\n- Pick a direction\n1. Set the Netlify vars\n2 PRs to review\n```\n```fix-run\nhgm-doc\ndo x\n```')
  assert.deepEqual(needs, ['Pick a direction', 'Set the Netlify vars', '2 PRs to review'])
  assert.equal(rest, 'Four things.\n```fix-run\nhgm-doc\ndo x\n```')
  assert.deepEqual(takeNeeds('No block.'), { rest: 'No block.', needs: [], decisions: [], replies: [], links: [], pages: [], todos: [] })
})

test('takeNeeds takes the replies block out too: at most three, each cut at 80', () => {
  const { rest, needs, replies } = takeNeeds(`Accept the invite?\n\`\`\`needs\nAnswer Gillian's invite\n\`\`\`\n\`\`\`replies\n- Accept\nDecline\nAsk me later\nA fourth\n\`\`\`\n\`\`\`chat-send\nspaces/A\nhi\n\`\`\``)
  assert.deepEqual(replies, ['Accept', 'Decline', 'Ask me later'])
  assert.deepEqual(needs, ["Answer Gillian's invite"])
  assert.equal(rest, 'Accept the invite?\n```chat-send\nspaces/A\nhi\n```')
  assert.equal(takeNeeds(`x\n\`\`\`replies\n${'y'.repeat(100)}\n\`\`\``).replies[0].length, 80)
})

test("takeNeeds also takes a room chair's decisions block out, before a card", () => {
  const { rest, needs, decisions } = takeNeeds('Agreed.\n```decisions\n- Lucy leads the moodboard\n```\n```needs\nPick a font\n```\n```fix-run\nhgm-doc\ndo x\n```')
  assert.deepEqual(decisions, ['Lucy leads the moodboard'])
  assert.deepEqual(needs, ['Pick a font'])
  assert.equal(rest, 'Agreed.\n```fix-run\nhgm-doc\ndo x\n```')
})

test("his to-do: an agent last reply needs and open card, Emma items not only the team's; not what he answered past", () => {
  const now = new Date().toISOString()
  const chat = (id, agent, turns) => saveChat({ id, title: 'x', createdAt: now, updatedAt: now, claudeSessionId: '', agent, turns })
  chat('11111111-1111-4111-8111-111111111111', 'leo', [{ role: 'assistant', text: 'b', needs: ['Pick a direction'], proposal: { id: 'p', kind: 'fix', repo: 'hgm-doc', ask: 'x' } }])
  chat('22222222-2222-4222-8222-222222222222', 'lucas', [{ role: 'assistant', text: 'b', needs: ['Old ask'] }, { role: 'you', text: 'done' }])
  fs.writeFileSync(process.env.EMMA_FILE, JSON.stringify({ checked: now, seen: '', items: [{ from: 'Guest Relations', where: 'FLOHOM', what: 'Cannot sign in.', next: 'Reply.', owner: 'AnhTuan' }, { from: 'Gillian', what: 'Portal footer typo.', owner: 'Luke' }, { what: 'x', owner: 'team' }] }))
  const texts = myTodo().map((i) => `${i.name}: ${i.text}`)
  assert.deepEqual(texts.sort(), ['Emma: Gillian: Portal footer typo.', 'Emma: Guest Relations (FLOHOM): Cannot sign in. Next: Reply.', 'Leo: Pick a direction', 'Leo: Tap Run on the code change for hgm-doc: x'])
  // the part he acts on is the end of each line, for the page to highlight; Emma's carry what tapping asks her
  for (const i of myTodo()) assert.ok(i.text.endsWith(i.focus), i.key)
  const emma = myTodo().find((i) => i.agent === 'emma' && i.text.startsWith('Guest'))
  assert.equal(emma.focus, 'Reply.')
  // the project each line is about: Leo's card from its hgm-doc repo, a need from its own words, Emma's from where it came
  const leo = Object.fromEntries(myTodo().filter((i) => i.agent === 'leo').map((i) => [i.text, i.project]))
  assert.deepEqual(leo, { 'Pick a direction': '', 'Tap Run on the code change for hgm-doc: x': 'HGM portal' })
  assert.equal(emma.project, 'FLOHOM')
  // the card itself rides on its line, for My to-do to show with its Run, keyed by the card
  const card = myTodo().find((i) => i.card)
  assert.deepEqual(card.proposal, { id: 'p', kind: 'fix', repo: 'hgm-doc', ask: 'x' })
  assert.equal(card.key, '11111111-1111-4111-8111-111111111111-card-p')
  assert.match(emma.ask, /^About Guest Relations in FLOHOM .*do the next step: Reply\./)
})

test('Done on its own: code changes that ran with no tap, newest first, with their status and PR; not on his to-do', () => {
  const at = (minutes) => new Date(Date.now() - minutes * 60_000).toISOString()
  const chat = (id, agent, turns) => saveChat({ id, title: 'x', createdAt: at(0), updatedAt: at(0), claudeSessionId: '', ...(agent && { agent }), turns })
  const PR = 'https://github.com/AnhTuan-hgm/hgm-assistant/pull/160'
  // in Sophia's chat, made by Olivia (the hub is hers), its PR on the Push live card its job ended with
  chat('33333333-3333-4333-8333-333333333333', 'sophia', [
    { role: 'you', text: 'fix the tab label' },
    { role: 'assistant', text: 'a', proposal: { id: 'a1', kind: 'fix', repo: 'hgm-assistant', size: 'simple', ask: 'Tab label. Rename it.', by: 'Olivia', auto: true, ran: at(30), done: at(20) } },
    { role: 'assistant', text: `**Olivia:** Done. ${PR}`, job: 'done', proposal: { id: 'a2', kind: 'push', pr: PR, title: 'Tab label' } },
  ])
  chat('44444444-4444-4444-8444-444444444444', 'luke', [
    { role: 'assistant', text: 'b', proposal: { id: 'b1', kind: 'fix', repo: 'hgm-doc', size: 'simple', ask: 'Footer typo.', by: 'Luke', auto: true, ran: at(5) } },
  ])
  chat('55555555-5555-4555-8555-555555555555', '', [
    { role: 'assistant', text: 'c', proposal: { id: 'c1', kind: 'fix', repo: 'hgm-doc', size: 'simple', ask: 'Heading size.', auto: true, ran: at(90), done: at(80) } },
    { role: 'assistant', text: 'The job stopped.', job: 'stopped' },
    // one he ran himself, and one auto job older than 3 days, are not here
    { role: 'assistant', text: 'd', proposal: { id: 'd1', kind: 'fix', repo: 'hgm-doc', ask: 'x', ran: at(10), done: at(9) } },
    { role: 'assistant', text: 'e', proposal: { id: 'e1', kind: 'fix', repo: 'hgm-doc', ask: 'y', auto: true, ran: at(4 * 24 * 60), done: at(4 * 24 * 60) } },
  ])
  const auto = myAuto()
  assert.deepEqual(
    auto.map(({ key, at, ...rest }) => rest),
    [
      { agent: 'luke', name: 'Luke', chat: '44444444-4444-4444-8444-444444444444', home: 'luke', text: 'hgm-doc: Footer typo', status: 'working', pr: '', live: false },
      { agent: 'olivia', name: 'Olivia', chat: '33333333-3333-4333-8333-333333333333', home: 'sophia', text: 'hgm-assistant: Tab label', status: 'done', pr: PR, live: false },
      { agent: 'luke', name: 'Luke', chat: '55555555-5555-4555-8555-555555555555', home: '', text: 'hgm-doc: Heading size', status: 'stopped', pr: '', live: false },
    ],
  )
  // his tap on Push live shows on its line
  chat('33333333-3333-4333-8333-333333333333', 'sophia', [
    { role: 'assistant', text: 'a', proposal: { id: 'a1', kind: 'fix', repo: 'hgm-assistant', ask: 'Tab label.', by: 'Olivia', auto: true, ran: at(30), done: at(20) } },
    { role: 'assistant', text: 'Done.', job: 'done', proposal: { id: 'a2', kind: 'push', pr: PR, title: 'Tab label', pushed: at(1) } },
  ])
  assert.equal(myAuto().find((x) => x.agent === 'olivia').live, true)
  // a card that ran on its own never waits on his to-do; its Push live card does
  const todo = myTodo().map((i) => i.text)
  assert.ok(!todo.some((x) => x.includes('Footer typo')), 'the running auto card is not a Tap Run line')
})

test("his Done: lines he ticked done in the last 3 days, whose each was, newest first, a step of Sophia's once", () => {
  const now = Date.now()
  const leo = '11111111-1111-4111-8111-111111111111'
  dismiss(`${leo}-n0`, 'Pick a direction', now - 1000, true)
  dismiss(`${leo}-card-p`, 'Tap Run on the code change for hgm-doc: x', now - 1500, true)
  dismiss(`${leo}-card`, 'Pick a direction', now - 2000, true) // one of Sophia's steps: its lines share her text; a card's key before 2026-11-11
  dismiss('emma:spaces/x:Cannot sign in.', 'Guest Relations: Cannot sign in.', now - 3000, true)
  dismiss('22222222-2222-4222-8222-222222222222-n0', 'Removed, not done', now, false)
  dismiss('asana:123', 'An Asana task', now, true) // an agent's own list, not his to-do
  dismiss('emma:spaces/y:Old', 'Old', now - 4 * 24 * 3600_000, true)
  assert.deepEqual(
    myDone(now).map((d) => `${d.name}: ${d.text}`),
    ['Leo: Pick a direction', 'Leo: Tap Run on the code change for hgm-doc: x', 'Emma: Guest Relations: Cannot sign in.'],
  )
  // a line he ticked leaves his to-do
  assert.ok(!myTodo().some((i) => i.key === `${leo}-n0`))
})

test('a Tap line leaves his to-do once its card ran, sent, pushed, cancelled, refused or replaced; an open card keeps it', () => {
  const now = new Date().toISOString()
  const lines = (n, proposal) => {
    const id = `66666666-6666-4666-8666-66666666666${n}`
    saveChat({ id, title: 'x', createdAt: now, updatedAt: now, claudeSessionId: '', agent: 'luke', turns: [{ role: 'assistant', text: 'b', needs: ['Tap Run on the portal Supabase step', 'Pick a font'], proposal }] })
    return myTodo().filter((i) => i.chat === id).map((i) => i.text)
  }
  const step = { id: 's', kind: 'step', step: 'sql', target: 'iymhjrmmgwrxdggcvmjn' }
  for (const [n, flag] of ['ran', 'sent', 'pushed', 'cancelled', 'refused', 'replaced'].entries()) {
    assert.deepEqual(lines(n, { ...step, [flag]: now }), ['Pick a font'], flag)
  }
  assert.deepEqual(lines(6, step), ['Tap Run on the portal Supabase step', 'Pick a font', 'Tap Run on the live step: Run one SQL statement on Supabase project iymhjrmmgwrxdggcvmjn'])
})

test("a room's newest fix card that waits is on his to-do though others spoke after it, and his × puts away that card only", () => {
  const ROOM = '77777777-7777-4777-8777-777777777777'
  fs.writeFileSync(process.env.ROOMS_FILE, JSON.stringify([{ id: ROOM, name: 'Design', chair: 'jack', members: ['ava', 'noah'], decisions: [] }]))
  const at = (h) => new Date(Date.now() - h * 3600_000).toISOString()
  const fix = (id, more) => ({ id, kind: 'fix', repo: 'hgm-assistant', ask: `Needs you rows ${id}.`, ...more })
  // a Design sync: its ask, Cooper with the card, then Lucy and Noah (lib/design-sync.mjs)
  const sync = (h, card) => [
    { role: 'you', text: 'Design sync', at: at(h) },
    { role: 'assistant', text: '**Cooper:** Not ready.', at: at(h), proposal: card },
    { role: 'assistant', text: '**Lucy:** Two improvements.', at: at(h) },
    { role: 'assistant', text: '**Noah:** Applied in the card.', at: at(h) },
  ]
  const room = (turns, id = ROOM) => saveChat({ id, title: 'Design', createdAt: at(90), updatedAt: at(0), claudeSessionId: '', agent: 'jack', turns })
  const waiting = (id = ROOM) => myTodo().filter((i) => i.chat === id && i.card)
  room(sync(3, fix('a')))
  const [a] = waiting()
  assert.deepEqual([a.proposal.id, a.agent, a.text], ['a', 'jack', 'Tap Run on the code change for hgm-assistant: Needs you rows a'])
  // his × on it puts that card away, not the next one; nor does a × keyed by the room's chat, before 2026-11-11
  dismiss(a.key, a.text)
  dismiss(`${ROOM}-card`, 'an older card')
  assert.deepEqual(waiting(), [])
  room([...sync(3, fix('a', { replaced: at(1) })), ...sync(1, fix('b'))])
  assert.deepEqual(waiting().map((i) => i.proposal.id), ['b'])
  // still waiting with his message after it, and while the reply to it comes
  room([...sync(1, fix('b')), { role: 'you', text: 'Design team, stop.', at: at(0) }])
  assert.deepEqual(waiting().map((i) => i.proposal.id), ['b'])
  // not once it ran, nor when it is over 3 days old; in a chat that is no room, only the last reply's card counts
  room(sync(1, fix('b', { ran: at(0) })))
  assert.deepEqual(waiting(), [])
  room(sync(73, fix('c')))
  assert.deepEqual(waiting(), [])
  const COOPER = '88888888-8888-4888-8888-888888888888'
  room(sync(1, fix('d')), COOPER)
  assert.deepEqual(waiting(COOPER), [])
})

test('a card that holds its agent says so and goes first on Needs you; not a need, not past 12 hours, not while he stopped them', () => {
  // Olivia's daily review, 2026-11-16: Lucas's stay-saluda card held him from 10:00 AM, Emma's 10:00 AM Chat draft held her
  const at = (h) => new Date(Date.now() - h * 3600_000).toISOString()
  const [three, one, thirteen] = [at(3), at(1), at(13)]
  const ids = { lucas: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', emma: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', mike: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc', luke: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd' }
  const chat = (agent, when, proposal, needs = []) => saveChat({ id: ids[agent], title: 'x', createdAt: when, updatedAt: when, claudeSessionId: '', agent, turns: [{ role: 'assistant', text: 'b', at: when, needs, proposal }] })
  chat('lucas', three, { id: 'l', kind: 'fix', repo: 'stay-saluda', ask: 'Hero photo.' }, ['Pick a font'])
  chat('emma', one, { id: 'e', space: 'spaces/A', text: 'On it.' }) // a Chat draft holds her too
  chat('mike', one, { id: 'm', kind: 'push', pr: 'https://github.com/hgmwebteam/HiddenGem-Media/pull/1', title: 'Deck' })
  chat('luke', thirteen, { id: 'o', kind: 'fix', repo: 'hgm-doc', ask: 'Footer.' }) // past its 12 hours (HOLD_MS)
  setStopped('mike', true) // he stopped Mike: nothing of Mike's runs until Start, so no card holds him
  const mine = () => myTodo().filter((i) => Object.values(ids).includes(i.chat))
  const why = () => Object.fromEntries(mine().map((i) => [i.key, i.holds ?? '']))
  const since = (at) => timeOf(at).replaceAll(' ', ' ') // kept on one line: "10:00 AM"
  assert.deepEqual(why(), {
    [`${ids.lucas}-card-l`]: `Lucas takes no new work until you tap or × this, since ${since(three)}`,
    [`${ids.lucas}-n0`]: '',
    [`${ids.emma}-card-e`]: `Emma takes no new work until you tap or × this, since ${since(one)}`,
    [`${ids.mike}-card-m`]: '',
    [`${ids.luke}-card-o`]: '',
  })
  assert.match(why()[`${ids.lucas}-card-l`], /, since (\w{3} )?\d{1,2}:\d\d [AP]M$/)
  // first on Needs you, the AI page's list and table (lib/needs-you.mjs), whatever each asks; oldest first
  assert.deepEqual(needsYouList(mine()).map((g) => [g.id, g.asks.map((a) => a.key)]), [
    ['hold', [`${ids.lucas}-card-l`, `${ids.emma}-card-e`]],
    ['ship', [`${ids.mike}-card-m`]],
    ['approve', [`${ids.luke}-card-o`]],
    ['question', [`${ids.lucas}-n0`]],
  ])
  const table = needsYou(mine())
  assert.deepEqual(table.map((g) => [g.id, g.rows.map((r) => r.agent)]), [['hold', ['lucas', 'emma']], ['ship', ['mike']], ['approve', ['luke']]])
  assert.deepEqual(table[0].rows[0].asks.map((a) => a.key), [`${ids.lucas}-card-l`, `${ids.lucas}-n0`], 'the holding card leads his row')
  // Start again: his card holds him once more; his × lets him go
  setStopped('mike', false)
  assert.match(why()[`${ids.mike}-card-m`], /^Mike takes no new work until you tap or × this, since /)
  dismiss(`${ids.mike}-card-m`, 'Tap Push live on Deck')
  assert.equal(why()[`${ids.mike}-card-m`], undefined)
})

test("the Daily chat's card holds nobody: a plain Send line on Needs you, while a card in another chat of Sophia's holds her", () => {
  // Olivia's daily review, 2026-12-04: since #340 the Daily chat is Sophia's, and each loop draft held her 12 hours from
  // that run, first on Needs you as "Sophia takes no new work", and kept her To-do list from starting (lib/queue.mjs)
  const now = new Date().toISOString()
  const ids = { daily: 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', own: 'ffffffff-ffff-4fff-8fff-ffffffffffff' }
  const chat = (id, title, proposal) => saveChat({ id, title, createdAt: now, updatedAt: now, claudeSessionId: '', agent: 'sophia', turns: [{ role: 'assistant', text: 'b', at: now, proposal }] })
  chat(ids.daily, 'Daily', { id: 'd', space: 'spaces/A', text: 'Standup.' })
  chat(ids.own, 'x', { id: 'o', space: 'spaces/A', text: 'On it.' })
  setDailyChatId(ids.daily)
  const mine = () => myTodo().filter((i) => Object.values(ids).includes(i.chat))
  const [daily, own] = [`${ids.daily}-card-d`, `${ids.own}-card-o`].map((key) => mine().find((i) => i.key === key))
  // still on his to-do, marked as the Daily chat's, holding nobody, so lib/queue.mjs, lib/work.mjs and the Design sync skip it
  assert.deepEqual([daily.text, daily.daily, holds(daily), daily.holds], ['Check the Chat draft and tap Send', true, false, undefined])
  assert.deepEqual([own.daily, holds(own)], [undefined, true])
  assert.match(own.holds, /^Sophia takes no new work until you tap or × this, since /)
  assert.deepEqual(needsYouList(mine()).map((g) => [g.id, g.asks.map((a) => a.key)]), [
    ['hold', [own.key]],
    ['ship', [daily.key]],
  ])
})
