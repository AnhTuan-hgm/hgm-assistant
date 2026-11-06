import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { askLines, replaceCards } from './proposal.mjs'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-replaced-'))
process.env.CHATS_DIR = path.join(dir, 'chats')
process.env.EMMA_FILE = path.join(dir, 'emma.json')
process.env.QUEUE_FILE = path.join(dir, 'queue.json')
const { saveChat } = await import('./chats.mjs')
const { agentStatus, workStatus } = await import('./agent-status.mjs')

const fix = (extra = {}) => ({ id: 'p', kind: 'fix', repo: 'hgm-doc', ask: 'x', ...extra })

test('askLines: first sentence, then up to five bullets, one per sentence', () => {
  assert.deepEqual(askLines('Fix the footer. Keep the links. Add a test.'), { first: 'Fix the footer.', rest: ['Keep the links.', 'Add a test.'] })
  assert.deepEqual(askLines('One only.'), { first: 'One only.', rest: [] })
  assert.deepEqual(askLines('A. B. C. D. E. F. G.').rest, ['B.', 'C.', 'D.', 'E.', 'F.'])
  assert.deepEqual(askLines('Title line\nFirst point\n\nSecond point'), { first: 'Title line', rest: ['First point', 'Second point'] })
  assert.deepEqual(askLines(''), { first: '', rest: [] })
  assert.deepEqual(askLines(undefined), { first: '', rest: [] })
})

test('replaceCards: an earlier unrun fix card for the same repo is marked, the rest are not', () => {
  const turns = [
    { role: 'assistant', proposal: fix({ id: 'old' }) }, // unrun, same repo: replaced
    { role: 'assistant', proposal: fix({ id: 'ran', ran: 'x' }) }, // ran: kept
    { role: 'assistant', proposal: fix({ id: 'cxl', cancelled: 'x' }) }, // cancelled: kept
    { role: 'assistant', proposal: fix({ id: 'ref', refused: 'x' }) }, // refused: kept
    { role: 'assistant', proposal: fix({ id: 'other', repo: 'stay-on-30a' }) }, // other repo: kept
    { role: 'assistant', proposal: { id: 'chat', kind: 'draft', space: 's', text: 't' } }, // not a fix card: kept
  ]
  const n = replaceCards(turns, fix({ id: 'new' }), '2026-11-03T14:55:00.000Z')
  assert.equal(n, 1)
  assert.equal(turns[0].proposal.replaced, '2026-11-03T14:55:00.000Z')
  for (const t of turns.slice(1)) assert.equal(t.proposal.replaced, undefined, t.proposal.id)
})

test('replaceCards: a card already replaced is not marked again; a non-fix draft replaces nothing', () => {
  const turns = [{ role: 'assistant', proposal: fix({ replaced: 'earlier' }) }]
  assert.equal(replaceCards(turns, fix()), 0)
  assert.equal(turns[0].proposal.replaced, 'earlier')
  assert.equal(replaceCards([{ role: 'assistant', proposal: fix() }], { kind: 'step' }), 0)
  assert.equal(replaceCards([{ role: 'assistant', proposal: fix() }], null), 0)
})

test('a replaced card is not a waiting card: no review dot, no needs state', () => {
  assert.equal(workStatus([{ role: 'assistant', proposal: fix({ replaced: 't' }) }]), '')
  assert.equal(workStatus([{ role: 'assistant', proposal: fix() }]), 'needs')

  // The chat's last reply is the replaced card, and nothing came after it: it must not count as review.
  saveChat({
    id: '66666666-6666-4666-8666-666666666666',
    title: 'x',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    claudeSessionId: '',
    agent: 'leo',
    turns: [{ role: 'assistant', text: 'b', proposal: fix({ replaced: 't' }) }],
  })
  // A chat whose newest card is still waiting counts once, as before.
  saveChat({
    id: '77777777-7777-4777-8777-777777777777',
    title: 'x',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    claudeSessionId: '',
    agent: 'luke',
    turns: [
      { role: 'assistant', text: 'b', proposal: fix({ id: 'old', replaced: 't' }) },
      { role: 'assistant', text: 'c', proposal: fix({ id: 'new' }) },
    ],
  })
  const s = agentStatus()
  assert.equal(s.leo.review, 0)
  assert.equal(s.luke.review, 1)
  assert.equal(s.leo.chats['66666666-6666-4666-8666-666666666666'], undefined)
  assert.equal(s.luke.chats['77777777-7777-4777-8777-777777777777'], 'needs')
})
