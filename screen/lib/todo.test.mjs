import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-todo-'))
process.env.CHATS_DIR = path.join(dir, 'chats')
process.env.EMMA_FILE = path.join(dir, 'emma.json')
process.env.DISMISSED_FILE = path.join(dir, 'dismissed.json')
const { saveChat } = await import('./chats.mjs')
const { dismiss } = await import('./dismissed.mjs')
const { myDone, myTodo } = await import('./todo.mjs')
const { takeNeeds } = await import('./proposal.mjs')

test('takeNeeds takes the needs block out, before a card, and keeps numbers that start a need', () => {
  const { rest, needs } = takeNeeds('Four things.\n```needs\n- Pick a direction\n1. Set the Netlify vars\n2 PRs to review\n```\n```fix-run\nhgm-doc\ndo x\n```')
  assert.deepEqual(needs, ['Pick a direction', 'Set the Netlify vars', '2 PRs to review'])
  assert.equal(rest, 'Four things.\n```fix-run\nhgm-doc\ndo x\n```')
  assert.deepEqual(takeNeeds('No block.'), { rest: 'No block.', needs: [], decisions: [] })
})

test("takeNeeds also takes a room chair's decisions block out, before a card", () => {
  const { rest, needs, decisions } = takeNeeds('Agreed.\n```decisions\n- Ava leads the moodboard\n```\n```needs\nPick a font\n```\n```fix-run\nhgm-doc\ndo x\n```')
  assert.deepEqual(decisions, ['Ava leads the moodboard'])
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
  // the card itself rides on its line, for My to-do to show with its Run
  assert.deepEqual(myTodo().find((i) => i.key.endsWith('-card')).proposal, { id: 'p', kind: 'fix', repo: 'hgm-doc', ask: 'x' })
  assert.match(emma.ask, /^About Guest Relations in FLOHOM .*do the next step: Reply\./)
})

test("his Done: lines he ticked done in the last 3 days, whose each was, newest first, a step of Sophia's once", () => {
  const now = Date.now()
  const leo = '11111111-1111-4111-8111-111111111111'
  dismiss(`${leo}-n0`, 'Pick a direction', now - 1000, true)
  dismiss(`${leo}-card`, 'Pick a direction', now - 2000, true) // one of Sophia's steps: its lines share her text
  dismiss('emma:spaces/x:Cannot sign in.', 'Guest Relations: Cannot sign in.', now - 3000, true)
  dismiss('22222222-2222-4222-8222-222222222222-n0', 'Removed, not done', now, false)
  dismiss('asana:123', 'An Asana task', now, true) // an agent's own list, not his to-do
  dismiss('emma:spaces/y:Old', 'Old', now - 4 * 24 * 3600_000, true)
  assert.deepEqual(
    myDone(now).map((d) => `${d.name}: ${d.text}`),
    ['Leo: Pick a direction', 'Emma: Guest Relations: Cannot sign in.'],
  )
  // a line he ticked leaves his to-do
  assert.ok(!myTodo().some((i) => i.key === `${leo}-n0`))
})
