import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-cloudbeds-'))
process.env.CHATS_DIR = path.join(dir, 'chats') // never his real chats
process.env.CHANNEL_FILE = path.join(dir, 'channel.json') // nor his Team channel
process.env.REPORTS_FILE = path.join(dir, 'reports.json')
process.env.DISMISSED_FILE = path.join(dir, 'dismissed.json')
process.env.EMMA_FILE = path.join(dir, 'emma.json') // nor Emma's list, which his to-do reads
const { activityOf, cloudbeds, forTemplate, progressOf, readPrs, readProgress, REPO } = await import('./cloudbeds.mjs')
const { post } = await import('./channel.mjs')

const MD = [
  '# Cloudbeds template',
  '- [x] a line before any milestone does not count',
  '',
  '## Display side',
  '- [x] Sample and Cloudbeds adapters #1',
  '- [x] Glasscombe snapshot in Supabase (#2, see [the PR](https://github.com/hgmwebteam/Template---Cloudbeds/pull/2))',
  '- [ ] Netlify preview site',
  '  - [X] nested line counts too',
  '### Notes, not a milestone',
  '- a plain bullet is no step',
  '## Booking flow (test mode)',
  '1. numbered lines are no steps either',
  '* [ ] Availability search',
  '- [x] **Quote** with `taxes` #12 and &#13; issue#14',
  '- [ ] Stripe test checkout',
].join('\r\n') // CRLF, as a file saved on Windows

test('progressOf: milestones, ticks and #n links; the Booking flow milestone', () => {
  const p = progressOf(MD)
  assert.deepEqual(
    p.milestones.map((m) => [m.title, m.done, m.total]),
    [
      ['Display side', 3, 4],
      ['Booking flow (test mode)', 1, 3],
    ],
  )
  assert.deepEqual([p.done, p.total], [4, 7])
  const [display, booking] = p.milestones
  assert.deepEqual(display.items[0], { text: 'Sample and Cloudbeds adapters #1', done: true, prs: [1] })
  assert.equal(display.items[1].text, 'Glasscombe snapshot in Supabase (#2, see the PR)', 'a link is its label')
  assert.deepEqual(display.items[1].prs, [2])
  assert.deepEqual(display.items[2], { text: 'Netlify preview site', done: false, prs: [] })
  assert.equal(p.booking, booking)
  assert.deepEqual(
    booking.items.map((i) => [i.text, i.done, i.prs]),
    [
      ['Availability search', false, []],
      ['Quote with taxes #12 and &#13; issue#14', true, [12]],
      ['Stripe test checkout', false, []],
    ],
  )
})

test('progressOf: an empty file, or one with no milestones, has nothing to show', () => {
  for (const md of ['', '\n\n', '# Title\n- [ ] no heading above me']) assert.deepEqual(progressOf(md), { milestones: [], done: 0, total: 0, booking: null })
  assert.equal(progressOf('## Display\n- [x] one').booking, null, 'no Booking flow milestone')
})

test('readProgress: main read with gh; a 404 is a missing file, any other error keeps its text', async () => {
  let asked
  const ok = await readProgress(async (args) => ((asked = args), '## Booking flow\n- [x] Quote'))
  assert.deepEqual(asked, ['api', '-H', 'Accept: application/vnd.github.raw', `repos/${REPO}/contents/PROGRESS.md?ref=main`])
  assert.equal(ok.booking.done, 1)
  assert.equal(ok.missing, undefined)
  const missing = await readProgress(async () => {
    throw new Error('gh: Not Found (HTTP 404)')
  })
  assert.deepEqual(missing, { milestones: [], done: 0, total: 0, booking: null, missing: true })
  const down = await readProgress(async () => {
    throw new Error('error connecting to api.github.com')
  })
  assert.equal(down.error, 'error connecting to api.github.com')
  assert.equal(down.missing, undefined)
})

const PRS = [
  { number: 1, title: 'Display side', url: `https://github.com/${REPO}/pull/1`, state: 'MERGED', createdAt: '2026-11-11T14:55:46Z', mergedAt: '2026-11-11T15:16:17Z', body: '## Summary\nAdapters.' },
  { number: 4, title: 'Checkout', url: `https://github.com/${REPO}/pull/4`, state: 'OPEN', createdAt: '2026-11-17T10:00:00Z', mergedAt: null, body: 'Stripe test checkout.\n\n## Tested in test mode\n- 4242 card paid\n' },
  { number: 3, title: 'Quote', url: `https://github.com/${REPO}/pull/3`, state: 'CLOSED', createdAt: '2026-11-18T09:00:00Z', mergedAt: null, body: '## Tested in test mode\n\n## Notes' },
]

test('readPrs: open first, then newest; a body line and the Tested in test mode chip', async () => {
  const { items, error } = await readPrs(async () => JSON.stringify(PRS))
  assert.equal(error, undefined)
  assert.deepEqual(
    items.map((p) => [p.number, p.state, p.mergedAt, p.tested]),
    [
      [4, 'OPEN', '', true],
      [3, 'CLOSED', '', false], // the section is empty: nothing says what ran
      [1, 'MERGED', '2026-11-11T15:16:17Z', false],
    ],
  )
  assert.equal(items[0].summary, 'Stripe test checkout.')
  const failed = await readPrs(async () => {
    throw new Error('HTTP 502')
  })
  assert.deepEqual(failed, { items: [], error: 'HTTP 502' })
})

test('activityOf: lines whose text or link names Cloudbeds or Glasscombe, the newest 15', () => {
  const line = (n, text, link = '') => ({ id: String(n), at: `2026-11-${String(30 - n).padStart(2, '0')}T10:00:00Z`, agent: 'lucas', text, link, chat: '' })
  const lines = [
    line(1, 'Done: CLOUDBEDS template builds booking in test mode'),
    line(2, 'Done: the Aranya landing page', 'https://aranya-website.netlify.app/landingpage3'),
    line(3, 'Done: snapshot merged', 'https://github.com/hgmwebteam/Template---Cloudbeds/pull/2'),
    line(4, 'Read the Glasscombe rooms'),
  ]
  assert.deepEqual(activityOf(lines).map((l) => l.id), ['1', '3', '4'])
  const many = Array.from({ length: 20 }, (_, n) => line(n + 1, `Cloudbeds step ${n + 1}`))
  assert.deepEqual(activityOf(many).map((l) => l.id), Array.from({ length: 15 }, (_, n) => String(n + 1)), 'newest 15, in the order given')
})

test('forTemplate: his to-do lines about the template, or cards for its repo and its PRs', () => {
  assert.equal(forTemplate({ project: 'Cloudbeds template', text: 'Ask Leshan for a sandbox' }), true)
  assert.equal(forTemplate({ project: '', proposal: { kind: 'fix', repo: 'Template---Cloudbeds' } }), true)
  assert.equal(forTemplate({ project: '', proposal: { kind: 'push', pr: `https://github.com/${REPO}/pull/4` } }), true)
  assert.equal(forTemplate({ project: '', proposal: { kind: 'push', pr: 'https://github.com/hgmwebteam/Aranya-Stays/pull/37' } }), false)
  assert.equal(forTemplate({ project: 'HGM portal', text: 'Tap Run on the code change for hgm-doc: x' }), false)
})

test('cloudbeds: GitHub kept a minute, one read at a time; the channel read fresh', async () => {
  let reads = 0
  const run = async (args) => {
    reads++
    if (args[0] === 'api') throw new Error('gh: Not Found (HTTP 404)')
    return JSON.stringify(PRS)
  }
  post({ agent: 'lucas', text: 'AnhTuan pushed live "Cloudbeds template: test mode"', link: 'https://github.com/AnhTuan-hgm/hgm-assistant/pull/274' })
  post({ agent: 'mike', text: 'AnhTuan pushed live "Weekly posts"', link: 'https://github.com/hgmwebteam/HiddenGem-Media/pull/207' })
  const now = Date.now()
  const [a, b] = await Promise.all([cloudbeds({ fresh: true, run, now }), cloudbeds({ fresh: true, run, now })])
  assert.equal(reads, 2, 'two calls at once share one read: PROGRESS.md and the PR list')
  assert.equal(a.progress.missing, true)
  assert.deepEqual(a.prs.items.map((p) => p.number), [4, 3, 1])
  assert.deepEqual(a.waiting, [])
  assert.deepEqual(a.activity.map((l) => l.text), ['AnhTuan pushed live "Cloudbeds template: test mode"'])
  assert.equal(a.repo, `https://github.com/${REPO}`)
  assert.deepEqual(b.prs, a.prs)
  await cloudbeds({ run, now: now + 30_000 })
  assert.equal(reads, 2, 'under a minute old: not read again')
  await cloudbeds({ run, now: Date.now() + 61_000 })
  assert.equal(reads, 4, 'over a minute: read again')
})
