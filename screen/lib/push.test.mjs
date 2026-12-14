import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { moneyHits, prInfo, pullHub, pushLive, pushPreapproved, runsOnItsOwn, settleCard } from './push.mjs'
import { extractProposal } from './proposal.mjs'

const PR = 'https://github.com/hgmwebteam/stay-on-30a/pull/7'
const PORTAL = 'https://github.com/hgmwebteam/hgm-doc/pull/80'
const diff = (files, lines = []) => files.map((f) => `diff --git a/${f} b/${f}\n--- a/${f}\n+++ b/${f}\n${lines.join('\n')}`).join('\n')

test('a push-live block becomes a push card; a link that is not a PR does not', () => {
  assert.deepEqual(extractProposal(`Ready.\n\`\`\`push-live\n${PR}\nPinned Stories: one action\n\`\`\``), { text: 'Ready.', draft: { kind: 'push', pr: PR, title: 'Pinned Stories: one action' } })
  assert.equal(extractProposal('x\n```push-live\nhttps://evil.example/pull/1\n```').draft, null)
})

test('runsOnItsOwn: a simple card he asked for, in a repo with no money flow, naming none of the words; anything else waits for Run', () => {
  const card = (over = {}) => ({ kind: 'fix', repo: 'hgm-doc', size: 'simple', ask: 'Footer typo on the portal. Fix "Copyrigth" in the footer.', ...over })
  assert.equal(runsOnItsOwn(card(), true), true)
  // the repos push.mjs does not check: the hub, the portal, Aranya, Gillian's AI team, hiddengem.media, the Cloudbeds template and go.hiddengem.media, any case
  for (const repo of ['hgm-assistant', 'HGM-DOC', 'Aranya-Stays', 'Gillian---Ai-Team', 'HiddenGem-Media', 'Template---Cloudbeds', 'VSL-LANDINGPAGE'])assert.equal(runsOnItsOwn(card({ repo }), true), true, repo)
  // every other repo gets the money check at Push live, so its card waits: client sites
  for (const repo of ['stay-on-30a', 'flohom', 'hgm-doc-fork', '']) assert.equal(runsOnItsOwn(card({ repo }), true), false, repo)
  // only simple: medium, complex and a card from before sizes wait
  for (const size of ['medium', 'complex', undefined]) assert.equal(runsOnItsOwn(card({ size }), true), false, String(size))
  // only in answer to his own message: a work turn, queue item, loop run or a handoff he did not start is not
  assert.equal(runsOnItsOwn(card(), false), false)
  assert.equal(runsOnItsOwn(card(), undefined), false)
  // only a code change card
  assert.equal(runsOnItsOwn(card({ kind: 'push' }), true), false)
  assert.equal(runsOnItsOwn(card({ kind: 'step' }), true), false)
  // an ask that names a booking or money flow, auth, secrets, env or SQL, in any form, waits for his Run
  for (const ask of [
    'Move the booking button.', 'Restyle BookingWidget.tsx.', 'Book now text.', 'Show availability dates.', 'Checkout page spacing.', 'check-out copy.',
    'Payment form label.', 'Pricing table heading.', 'Show the price in bold.', 'Deposits copy.', 'Refund policy link.', 'Stripe logo.',
    'Auth redirect.', 'Supabase Auth email.', 'Fix authentication.', 'Authorize staff.', 'OAuth button.', 'Login page title.', 'log in link.', 'Sign in copy.',
    'Rotate the secret.', 'Client secrets.', 'Password reset text.', 'Add the API key.', 'Update .env.local.', 'Set the ENV value.', 'Environment variable for X.',
    'Run this SQL.', 'PostgreSQL query.', 'Add a migration.',
  ]) assert.equal(runsOnItsOwn(card({ ask }), true), false, ask)
  // words that only look close still run
  for (const ask of ['Author name on the SOP page.', 'Use the design tokens for the card.', 'Social Media Management text on home and Services.', 'Envelope icon in the footer.']) {
    assert.equal(runsOnItsOwn(card({ ask }), true), true, ask)
  }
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
  calls.length = 0
  await pushLive('https://github.com/hgmwebteam/Gillian---Ai-Team/pull/2', { run: run('OPEN', diff(['CLAUDE.md'], ['+  booking system, payment and pricing questions'])) })
  assert.deepEqual(calls, ['pr view', 'pr merge'], "Gillian's AI team repo has no money flow, so its diff is not read")
  calls.length = 0
  await assert.rejects(pushLive(PR, { run: run('OPEN', diff(['a.ts']), true) }), /draft/)
  await assert.rejects(pushLive(PR, { run: run('CLOSED', '') }), /closed/)
  assert.equal((await pushLive(PR, { run: run('MERGED', '') })).said, 'It was merged already.')
  calls.length = 0
  const rules = diff(['CLAUDE.md'], ['+  (booking, availability, checkout, payment, pricing, deposits, refunds)'])
  const hub = await pushLive('https://github.com/AnhTuan-hgm/hgm-assistant/pull/9', { run: run('OPEN', rules), pull: async () => 'pulled' })
  assert.equal(hub.said, 'pulled')
  assert.deepEqual(calls, ['pr view', 'pr merge'], 'the hub has no booking or money flow, only rules that name it')
})

test("prInfo reads the PR's body, for the Push live card's screenshots (app/api/push-live shotsOf)", async () => {
  const body = '![Request form, desktop](https://github.com/hgmwebteam/hgm-doc/blob/0a1b2c3/.pr-shots/form.png?raw=true)'
  const info = await prInfo(PORTAL, async (args) => {
    assert.ok(args.at(-1).split(',').includes('body'))
    return JSON.stringify({ title: 't', state: 'OPEN', body })
  })
  assert.equal(info.body, body)
})

test('pushLive: a Cloudbeds template PR that touches booking or payment needs a "## Tested in test mode" section listing what ran', async () => {
  const TPL = 'https://github.com/hgmwebteam/Template---Cloudbeds/pull/3'
  const calls = []
  const run = (d, body) => async (args) => {
    calls.push(args.slice(0, 2).join(' '))
    if (args[1] === 'view') return JSON.stringify(args.at(-1) === 'body' ? { body } : { title: 't', state: 'OPEN', mergedAt: '', isDraft: false })
    if (args[1] === 'diff') return d
    return ''
  }
  const pay = diff(['src/lib/stripe.ts'], ['+  const intent = await stripe.paymentIntents.create({ amount })'])
  const tested = '## What changed\nCheckout.\n\n## Tested in test mode\n- Stripe test card 4242 paid a quote\n- mock Cloudbeds adapter took the reservation\n'
  await assert.rejects(pushLive(TPL, { run: run(pay, '## What changed\nCheckout.') }), /no "## Tested in test mode" section/)
  await assert.rejects(pushLive(TPL, { run: run(pay, '## Tested in test mode\n\n## Screens\n') }), /Tested in test mode/, 'an empty section lists nothing that ran')
  calls.length = 0
  assert.match((await pushLive(TPL, { run: run(pay, tested) })).said, /Netlify builds main/)
  assert.deepEqual(calls, ['pr view', 'pr diff', 'pr view', 'pr merge'])
  calls.length = 0
  await pushLive(TPL, { run: run(diff(['src/pages/about.tsx'], ['+  <p>Our cabins</p>']), '') })
  assert.deepEqual(calls, ['pr view', 'pr diff', 'pr merge'], 'a display change needs no section')
})

test('pushPreapproved: his tap made in advance merges as pushLive does, but not a PR whose body says do not merge yet or that conflicts', async () => {
  const calls = []
  const run = (body, mergeable, d = diff(['src/a.ts'])) => async (args) => {
    calls.push(args.slice(0, 2).join(' '))
    if (args[1] === 'view') return JSON.stringify(args.at(-1) === 'body,mergeable' ? { body, mergeable } : { title: 't', state: 'OPEN', mergedAt: '', isDraft: false })
    if (args[1] === 'diff') return d
    return ''
  }
  assert.match((await pushPreapproved(PR, { run: run('## What changed\nThe hero.', 'MERGEABLE') })).said, /Netlify builds main/)
  assert.deepEqual(calls, ['pr view', 'pr view', 'pr diff', 'pr merge'])
  calls.length = 0
  for (const body of ['Do not merge yet: Gillian checks the copy.', "DON'T MERGE until Monday", 'dont  merge', 'Do\nnot merge']) {
    await assert.rejects(pushPreapproved(PR, { run: run(body, 'MERGEABLE') }), /^Error: Its body says do not merge yet\.$/, body)
  }
  await assert.rejects(pushPreapproved(PR, { run: run('', 'CONFLICTING') }), /^Error: It has a merge conflict\.$/)
  assert.ok(!calls.includes('pr merge'), 'none of those merged')
  // words that only look close still go, and GitHub's UNKNOWN (not worked out yet) is left to the merge itself
  for (const [body, mergeable] of [['It does not merge the two menus.', 'MERGEABLE'], ['', 'UNKNOWN']]) {
    calls.length = 0
    await pushPreapproved(PR, { run: run(body, mergeable) })
    assert.equal(calls.at(-1), 'pr merge', body || mergeable)
  }
  // pushLive's own refusals stand: a booking or money flow goes to Leshan
  await assert.rejects(pushPreapproved(PR, { run: run('', 'MERGEABLE', diff(['src/checkout.ts'])) }), /goes to Leshan/)
  await assert.rejects(pushPreapproved('https://evil.example/pull/1', { run: run('', 'MERGEABLE') }), /not a GitHub pull request/)
})

test('settleCard: merged outside the card is pushed, closed without merging is cancelled; an open PR and his own stamp stay', () => {
  const card = (over = {}) => ({ id: 'p', kind: 'push', pr: PR, title: 't', ...over })
  const merged = { state: 'MERGED', mergedAt: '2026-11-05T15:42:00Z', closedAt: '2026-11-05T15:42:00Z' }
  const a = card()
  assert.equal(settleCard(a, merged), true)
  assert.deepEqual(a.pushed, { mergedAt: '2026-11-05T15:42:00Z', said: 'It was merged already.' })
  const b = card()
  assert.equal(settleCard(b, { state: 'CLOSED', mergedAt: null, closedAt: '2026-11-04T20:00:00Z' }), true)
  assert.deepEqual([b.cancelled, b.pushed], ['2026-11-04T20:00:00Z', undefined])
  const c = card()
  assert.equal(settleCard(c, { state: 'OPEN', mergedAt: null, closedAt: null }), false)
  assert.deepEqual(c, card())
  // his own Push live or Cancel stands
  const his = { mergedAt: '2026-11-05T15:00:00Z', said: 'Netlify builds main; it is live once that deploy finishes.' }
  assert.equal(settleCard(card({ pushed: his }), merged), false)
  const gone = card({ cancelled: '2026-11-05T14:00:00Z' })
  assert.equal(settleCard(gone, merged), false)
  assert.equal(gone.pushed, undefined)
})

test('pullHub backs out a pull that stops on a conflict, refuses to pull over an unfinished merge, and pulls a clean one', async () => {
  // Real git in a scratch folder: an upstream repo and a "live" clone of it, both on main.
  const env = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' }
  const cfg = ['-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', '-c', 'init.defaultBranch=main']
  const g = (dir, ...args) => execFileSync('git', [...cfg, '-C', dir, ...args], { encoding: 'utf8', stdio: 'pipe', env }).trim()
  const run = (dir) => async (args) => g(dir, ...args)
  const commit = (dir, file, text) => { writeFileSync(join(dir, file), text); g(dir, 'add', file); g(dir, 'commit', '-qm', file) }
  const root = mkdtempSync(join(tmpdir(), 'pull-hub-'))
  const up = join(root, 'up'), live = join(root, 'live')
  execFileSync('git', [...cfg, 'init', '-q', '-b', 'main', up], { env })
  commit(up, 'CLAUDE.md', 'one\n')
  execFileSync('git', [...cfg, 'clone', '-q', up, live], { env })

  // Both sides change the same line: the pull stops, is aborted, and the live screen is as it was.
  commit(live, 'CLAUDE.md', 'live\n')
  commit(up, 'CLAUDE.md', 'upstream\n')
  const before = g(live, 'rev-parse', 'HEAD')
  assert.equal(await pullHub('', run(live)), 'The pull into the live screen stopped on a conflict in CLAUDE.md, so nothing changed.')
  assert.equal(g(live, 'rev-parse', 'HEAD'), before)
  assert.equal(g(live, 'status', '--porcelain'), '')
  assert.throws(() => g(live, 'rev-parse', '-q', '--verify', 'MERGE_HEAD'), 'no merge left open')

  // A merge someone left half done is named, not called "changes not committed", and nothing is pulled.
  assert.throws(() => g(live, 'pull', '-q', '--no-rebase', '--no-edit', 'origin', 'main'))
  assert.equal(await pullHub('', run(live)), 'A merge into the live screen is unfinished (conflict in CLAUDE.md), so it was not pulled.')
  g(live, 'merge', '--abort')

  // Upstream moves on with no clash: pulled, and its line says what the pulled files need (lib/restart.mjs).
  g(live, 'reset', '-q', '--hard', 'origin/main')
  commit(up, 'notes.md', 'new\n')
  assert.equal(await pullHub('', run(live)), 'Pulled into the live screen: no server code changed, so nothing restarts; page changes show on reload.')
  assert.equal(g(live, 'show', 'HEAD:notes.md'), 'new')
  const hub = 'https://github.com/AnhTuan-hgm/hgm-assistant/pull/284'
  mkdirSync(join(up, 'screen/lib'), { recursive: true })
  commit(up, 'screen/lib/todo.mjs', 'export const HOLD_MS = 12 * 3600_000\n')
  assert.match(await pullHub(hub, run(live)), /server code changed, so the screen restarts itself once no agent, job or call is running/)
  assert.deepEqual(globalThis.__hgmRestart.owed, [hub])
  commit(up, 'screen/package.json', '{}\n')
  assert.match(await pullHub('', run(live)), /npm install in screen\/ and a restart are owed; nothing restarts on its own/)
  assert.equal(globalThis.__hgmRestart.npm, true)
  Object.assign(globalThis.__hgmRestart, { owed: [], npm: false })

  // A pull that fails with no conflict (network, auth) is still an error, and nothing is aborted.
  const calls = []
  const offline = async (args) => {
    calls.push(args[0])
    if (args[0] === 'branch') return 'main'
    if (args[0] === 'rev-parse' && args.includes('MERGE_HEAD')) throw new Error('no MERGE_HEAD')
    if (args[0] === 'pull') throw new Error('Could not resolve host: github.com')
    return ''
  }
  await assert.rejects(pullHub('', offline), /Could not resolve host/)
  assert.ok(!calls.includes('merge'), 'merge --abort only after a conflict')
})
