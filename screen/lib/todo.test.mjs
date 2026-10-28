import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-todo-'))
process.env.CHATS_DIR = path.join(dir, 'chats')
process.env.EMMA_FILE = path.join(dir, 'emma.json')
const { saveChat } = await import('./chats.mjs')
const { myTodo } = await import('./todo.mjs')
const { takeNeeds } = await import('./proposal.mjs')

test('takeNeeds takes the needs block out, before a card, and keeps numbers that start a need', () => {
  const { rest, needs } = takeNeeds('Four things.\n```needs\n- Pick a direction\n1. Set the Netlify vars\n2 PRs to review\n```\n```fix-run\nhgm-doc\ndo x\n```')
  assert.deepEqual(needs, ['Pick a direction', 'Set the Netlify vars', '2 PRs to review'])
  assert.equal(rest, 'Four things.\n```fix-run\nhgm-doc\ndo x\n```')
  assert.deepEqual(takeNeeds('No block.'), { rest: 'No block.', needs: [] })
})

test('his to-do: an agent last reply needs and open card, Emma items for him; not what he answered past', () => {
  const now = new Date().toISOString()
  const chat = (id, agent, turns) => saveChat({ id, title: 'x', createdAt: now, updatedAt: now, claudeSessionId: '', agent, turns })
  chat('11111111-1111-4111-8111-111111111111', 'leo', [{ role: 'assistant', text: 'b', needs: ['Pick a direction'], proposal: { id: 'p', kind: 'fix', repo: 'hgm-doc', ask: 'x' } }])
  chat('22222222-2222-4222-8222-222222222222', 'lucas', [{ role: 'assistant', text: 'b', needs: ['Old ask'] }, { role: 'you', text: 'done' }])
  fs.writeFileSync(process.env.EMMA_FILE, JSON.stringify({ checked: now, seen: '', items: [{ from: 'Guest Relations', where: 'FLOHOM', what: 'Cannot sign in.', next: 'Reply.', owner: 'AnhTuan' }, { what: 'x', owner: 'team' }] }))
  const texts = myTodo().map((i) => `${i.name}: ${i.text}`)
  assert.deepEqual(texts.sort(), ['Emma: Guest Relations (FLOHOM): Cannot sign in. Next: Reply.', 'Leo: Pick a direction', 'Leo: Tap Run on the code change for hgm-doc'])
  // the part he acts on is the end of each line, for the page to highlight; Emma's carry what tapping asks her
  for (const i of myTodo()) assert.ok(i.text.endsWith(i.focus), i.key)
  const emma = myTodo().find((i) => i.agent === 'emma')
  assert.equal(emma.focus, 'Reply.')
  // the project each line is about: Leo's card from its hgm-doc repo, a need from its own words, Emma's from where it came
  const leo = Object.fromEntries(myTodo().filter((i) => i.agent === 'leo').map((i) => [i.text, i.project]))
  assert.deepEqual(leo, { 'Pick a direction': '', 'Tap Run on the code change for hgm-doc': 'HGM portal' })
  assert.equal(emma.project, 'FLOHOM')
  // the card itself rides on its line, for My to-do to show with its Run
  assert.deepEqual(myTodo().find((i) => i.key.endsWith('-card')).proposal, { id: 'p', kind: 'fix', repo: 'hgm-doc', ask: 'x' })
  assert.match(emma.ask, /^About Guest Relations in FLOHOM .*do the next step: Reply\./)
})
