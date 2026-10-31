import { test } from 'node:test'
import assert from 'node:assert/strict'
import { moneyHits, pushLive } from './push.mjs'
import { extractProposal } from './proposal.mjs'

const PR = 'https://github.com/hgmwebteam/stay-on-30a/pull/7'
const PORTAL = 'https://github.com/hgmwebteam/hgm-doc/pull/80'
const diff = (files, lines = []) => files.map((f) => `diff --git a/${f} b/${f}\n--- a/${f}\n+++ b/${f}\n${lines.join('\n')}`).join('\n')

test('a push-live block becomes a push card; a link that is not a PR does not', () => {
  assert.deepEqual(extractProposal(`Ready.\n\`\`\`push-live\n${PR}\nPinned Stories: one action\n\`\`\``), { text: 'Ready.', draft: { kind: 'push', pr: PR, title: 'Pinned Stories: one action' } })
  assert.equal(extractProposal('x\n```push-live\nhttps://evil.example/pull/1\n```').draft, null)
})

test('moneyHits: booking or payment files and lines stop it; copy about surveys does not', () => {
  assert.deepEqual(moneyHits(diff(['src/pages/survey.tsx'], ['+  <p>Post-stay survey answers</p>'])), [])
  assert.deepEqual(moneyHits(diff(['src/components/BookingWidget.tsx'])), ['src/components/BookingWidget.tsx'])
  assert.deepEqual(moneyHits(diff(['src/lib/api.ts'], ['+  const price = nights * rate'])), ['+  const price = nights * rate'])
  assert.deepEqual(moneyHits(diff(['src/lib/api.ts'], ['--- a/x', '+++ b/x'])), [], 'file header lines are not changes')
})

test('pushLive merges an open, clear PR; refuses money, drafts and closed; a merged one is just said; hgm-doc and the hub are not checked', async () => {
  const calls = []
  const run = (state, d, draft = false) => async (args) => {
    calls.push(args.slice(0, 2).join(' '))
    if (args[1] === 'view') return JSON.stringify({ title: 't', state, mergedAt: state === 'MERGED' ? '2026-10-28T21:23:24Z' : '', isDraft: draft })
    if (args[1] === 'diff') return d
    return ''
  }
  const ok = await pushLive(PR, { run: run('OPEN', diff(['src/a.ts'])) })
  assert.match(ok.said, /Netlify builds main/)
  assert.deepEqual(calls, ['pr view', 'pr diff', 'pr merge'])
  await assert.rejects(pushLive(PR, { run: run('OPEN', diff(['src/checkout.ts'])) }), /goes to Leshan/)
  calls.length = 0
  assert.match((await pushLive(PORTAL, { run: run('OPEN', diff(['src/cart.ts'])) })).said, /Netlify builds main/)
  assert.deepEqual(calls, ['pr view', 'pr merge'], 'the portal has no booking or money flow, so its diff is not read')
  calls.length = 0
  await pushLive('https://github.com/hgmwebteam/Aranya-Stays/pull/12', { run: run('OPEN', diff(['public/checkout.html'], ['+  <p>Check availability</p>'])) })
  assert.deepEqual(calls, ['pr view', 'pr merge'], 'Aranya-Stays has mockup booking pages only, so its diff is not read')
  await assert.rejects(pushLive(PR, { run: run('OPEN', diff(['a.ts']), true) }), /draft/)
  await assert.rejects(pushLive(PR, { run: run('CLOSED', '') }), /closed/)
  assert.equal((await pushLive(PR, { run: run('MERGED', '') })).said, 'It was merged already.')
  calls.length = 0
  const rules = diff(['CLAUDE.md'], ['+  (booking, availability, checkout, payment, pricing, deposits, refunds)'])
  const hub = await pushLive('https://github.com/AnhTuan-hgm/hgm-assistant/pull/9', { run: run('OPEN', rules), pull: async () => 'pulled' })
  assert.equal(hub.said, 'pulled')
  assert.deepEqual(calls, ['pr view', 'pr merge'], 'the hub has no booking or money flow, only rules that name it')
})
