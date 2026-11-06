import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-review-'))
process.env.CHATS_DIR = path.join(dir, 'chats') // never his real chats
process.env.CHANNEL_FILE = path.join(dir, 'channel.json') // nor his Team channel
process.env.REPORTS_FILE = path.join(dir, 'reports.json')
process.env.DISMISSED_FILE = path.join(dir, 'dismissed.json') // nor the rows he took off his real list
process.env.EMMA_FILE = path.join(dir, 'emma.json') // nor Emma's list, which his to-do reads
const { getChat, saveChat } = await import('./chats.mjs')
const { dismiss } = await import('./dismissed.mjs')
const { readReview, review, pushListed, settleSoon, shotFile, shotsOf, summaryOf } = await import('./review.mjs')
const { channelLines } = await import('./channel.mjs')
const { myTodo } = await import('./todo.mjs')

const SHOT = 'https://github.com/AnhTuan-hgm/hgm-assistant/blob/0a1b2c3/.pr-shots/ai-page-desktop.png?raw=true'

test('summaryOf: the first line that says something, without markdown', () => {
  assert.equal(summaryOf('## Summary\n\n- **Queue box** shows `why` it waits.\n\nMore.'), 'Queue box shows why it waits.')
  assert.equal(summaryOf(`![AI page, desktop](${SHOT})\nSee [the page](https://x.example) now`), 'See the page now')
  assert.equal(summaryOf('🤖 Generated with [Claude Code](https://claude.com/claude-code)'), '')
  assert.equal(summaryOf(undefined), '')
})

test('shots: a team repo screenshot goes through the screen; other images and other repos stay as they are', () => {
  assert.deepEqual(shotFile(SHOT), { repo: 'AnhTuan-hgm/hgm-assistant', ref: '0a1b2c3', path: '.pr-shots/ai-page-desktop.png', type: 'image/png' })
  assert.equal(shotFile('https://github.com/someone/else/blob/abc/a.png?raw=true'), null, 'not a team repo')
  assert.equal(shotFile('https://github.com/hgmwebteam/hgm-doc/blob/abc/x.svg?raw=true'), null, 'no SVG from our origin')
  assert.equal(shotFile('https://github.com/hgmwebteam/hgm-doc/blob/abc/../../secret.png'), null)
  const other = 'https://github.com/user-attachments/assets/1234'
  assert.deepEqual(shotsOf(`![AI page, desktop](${SHOT})\n<img width="300" src="${other}" />`), [
    { href: SHOT, src: `/api/review/shot?u=${encodeURIComponent(SHOT)}`, alt: 'AI page, desktop' },
    { href: other, src: other, alt: '' },
  ])
})

const PRS = {
  'AnhTuan-hgm/hgm-assistant': [{ number: 110, title: 'Review list', url: 'https://github.com/AnhTuan-hgm/hgm-assistant/pull/110', createdAt: '2026-10-30T15:00:00Z', isDraft: false, body: 'Adds it.', mergeable: 'MERGEABLE' }],
  'hgmwebteam/hgm-doc': [{ number: 86, title: 'Noindex', url: 'https://github.com/hgmwebteam/hgm-doc/pull/86', createdAt: '2026-10-29T15:00:00Z', isDraft: false, body: '', mergeable: 'CONFLICTING' }],
  'hgmwebteam/stay-on-30a': [{ number: 7, title: 'Holiday photos', url: 'https://github.com/hgmwebteam/stay-on-30a/pull/7', createdAt: '2026-10-28T15:00:00Z', isDraft: true, body: '', mergeable: 'UNKNOWN' }],
}
const run = async (args) => {
  if (args[0] === 'search') return JSON.stringify(['hgmwebteam/hgm-doc', 'hgmwebteam/stay-on-30a', 'hgmwebteam/hgm-doc', 'hgmwebteam/gone'].map((n) => ({ repository: { nameWithOwner: n } })))
  const repo = args[args.indexOf('-R') + 1]
  if (!PRS[repo]) throw new Error('Could not resolve to a Repository')
  return JSON.stringify(PRS[repo])
}

test('readReview: the hub and every org repo with an open PR, oldest first, with developer and conflict; a bad repo is named', async () => {
  const { items, errors } = await readReview(run)
  assert.deepEqual(items.map((p) => [p.number, p.dev, p.conflict, p.draft]), [[7, 'lucas', false, true], [86, 'luke', true, false], [110, 'olivia', false, false]])
  assert.deepEqual(errors, ['hgmwebteam/gone: Could not resolve to a Repository'])
})

test('pushListed: only a PR on the list; it leaves the list, and a card for it in a chat says pushed', async () => {
  const PR = 'https://github.com/hgmwebteam/hgm-doc/pull/86'
  const id = '11111111-1111-4111-8111-111111111111'
  saveChat({ id, title: 'x', createdAt: '', updatedAt: '', claudeSessionId: '', agent: 'luke', turns: [{ role: 'assistant', text: 'b', proposal: { id: 'p', kind: 'push', pr: PR, title: 'Noindex' } }] })
  await review({ fresh: true, run })
  const pushed = { mergedAt: '2026-10-30T16:00:00Z', said: 'Netlify builds main; it is live once that deploy finishes.' }
  const push = async () => pushed
  await assert.rejects(pushListed('https://github.com/someone/else/pull/1', { push }), /not on the Review list/)
  assert.equal(await pushListed(PR, { push }), pushed)
  assert.deepEqual(getChat(id).turns[0].proposal.pushed, pushed)
  assert.match(getChat(id).notes[0], /Push live on .*pull\/86 in the Review list/)
  // every other agent hears of it on the Team channel, under the PR's developer
  assert.deepEqual(channelLines().map((l) => [l.agent, l.link]), [['luke', PR]])
  assert.match(channelLines()[0].text, /^AnhTuan pushed live "Noindex" from the Review list\./)
  assert.equal((await review({ run })).items.some((p) => p.number === 86), false)
  await assert.rejects(pushListed(PR, { push }), /not on the Review list/)
})

test('review: a PR he took off with its × stays off, from the kept read and a fresh one; GitHub is only read', async () => {
  const PR = 'https://github.com/AnhTuan-hgm/hgm-assistant/pull/110'
  const calls = []
  const reads = async (args) => (calls.push(args), run(args))
  const listed = async (opts) => (await review({ run: reads, ...opts })).items.map((p) => p.url)
  assert.ok((await listed({ fresh: true })).includes(PR))
  dismiss(`review:${PR}`, 'Review list') // what his × posts to /api/todo/dismiss
  const before = calls.length
  assert.deepEqual(await listed(), ['https://github.com/hgmwebteam/stay-on-30a/pull/7', 'https://github.com/hgmwebteam/hgm-doc/pull/86'])
  assert.equal(calls.length, before, 'the kept read, not GitHub again')
  assert.equal((await listed({ fresh: true })).includes(PR), false, 'a fresh read')
  assert.ok(calls.every(([cmd, sub]) => cmd === 'search' || (cmd === 'pr' && sub === 'list')), 'never closes or edits a PR')
})

test('a read stamps a Push live card whose PR was merged or closed outside it, so his to-do drops it; an open one stays', async () => {
  const MERGED = 'https://github.com/hgmwebteam/HiddenGem-Media/pull/185' // merged on GitHub at 10:42 AM, not from its card
  const CLOSED = 'https://github.com/hgmwebteam/stay-on-30a/pull/5' // closed without merging
  const OPEN = 'https://github.com/hgmwebteam/stay-on-30a/pull/7' // on the open list
  const now = new Date().toISOString()
  const chats = { mike: '22222222-2222-4222-8222-222222222222', closed: '33333333-3333-4333-8333-333333333333', open: '44444444-4444-4444-8444-444444444444' }
  const card = (id, agent, pr) =>
    saveChat({ id, title: 'x', createdAt: now, updatedAt: now, claudeSessionId: '', agent, turns: [{ role: 'assistant', text: 'PR is up.', proposal: { id: 'p', kind: 'push', pr, title: 'Deck' } }] })
  card(chats.mike, 'mike', MERGED)
  card(chats.closed, 'lucas', CLOSED)
  card(chats.open, 'lucas', OPEN)
  const views = []
  const reads = async (args) => {
    if (args[1] !== 'view') return run(args)
    views.push(args[2])
    const merged = args[2] === MERGED
    return JSON.stringify({ title: 'Deck', state: merged ? 'MERGED' : 'CLOSED', mergedAt: merged ? '2026-11-05T15:42:00Z' : null, closedAt: merged ? '2026-11-05T15:42:00Z' : '2026-11-04T20:00:00Z', isDraft: false })
  }
  const asking = () => myTodo().filter((i) => i.text.startsWith('Tap Push live')).map((i) => i.chat).sort()
  assert.deepEqual(asking(), Object.values(chats).sort())
  await review({ fresh: true, run: reads })
  assert.deepEqual(views.sort(), [MERGED, CLOSED].sort(), 'only the PRs off the open list are read')
  assert.deepEqual(getChat(chats.mike).turns[0].proposal.pushed, { mergedAt: '2026-11-05T15:42:00Z', said: 'It was merged already.' })
  assert.equal(getChat(chats.closed).turns[0].proposal.cancelled, '2026-11-04T20:00:00Z')
  assert.deepEqual(getChat(chats.open).turns[0].proposal, { id: 'p', kind: 'push', pr: OPEN, title: 'Deck' })
  assert.deepEqual(asking(), [chats.open])
  views.length = 0
  await review({ fresh: true, run: reads })
  assert.deepEqual(views, [], 'stamped once, not read again')
})

test('settleSoon: while his to-do is asked for, the list is read in the background at most every 5 minutes, settling cards', async () => {
  const PR = 'https://github.com/hgmwebteam/hgm-doc/pull/90' // merged on GitHub after the AI page had read its list
  const id = '55555555-5555-4555-8555-555555555555'
  const at = new Date().toISOString()
  saveChat({ id, title: 'x', createdAt: at, updatedAt: at, claudeSessionId: '', agent: 'luke', turns: [{ role: 'assistant', text: 'PR is up.', proposal: { id: 'p', kind: 'push', pr: PR, title: 'Awayframes link' } }] })
  const calls = []
  const reads = async (args) => {
    calls.push(args.slice(0, 2).join(' '))
    if (args[1] !== 'view') return run(args)
    return JSON.stringify({ title: 'Awayframes link', state: 'MERGED', mergedAt: '2026-11-05T19:00:00Z', closedAt: '2026-11-05T19:00:00Z', isDraft: false })
  }
  const later = Date.now() + 2 * 60_000 // the kept read is over a minute old by then
  await settleSoon({ run: reads, now: later })
  assert.deepEqual(getChat(id).turns[0].proposal.pushed, { mergedAt: '2026-11-05T19:00:00Z', said: 'It was merged already.' })
  const before = calls.length
  assert.equal(settleSoon({ run: reads, now: later + 4 * 60_000 }), null, 'not again within 5 minutes')
  assert.equal(calls.length, before)
  await settleSoon({ run: reads, now: later + 5 * 60_000 })
  assert.ok(calls.length > before, 'read again once 5 minutes are up')
  assert.equal(calls.includes('pr view') && calls.lastIndexOf('pr view') < before, true, 'a stamped card is not read again')
})
