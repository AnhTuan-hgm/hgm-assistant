import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { changeKind, inFlight, pulled, restartHolds, restartNow, restartTick } from './restart.mjs'

const PR = 'https://github.com/AnhTuan-hgm/hgm-assistant/pull/284'
const PR2 = 'https://github.com/AnhTuan-hgm/hgm-assistant/pull/285'
const state = (over = {}) => ({ owed: [], npm: false, running: 0, why: '', ...over })

test('changeKind: server code under screen/ needs a restart; pages, components, public files and Markdown a reload; packages npm install', () => {
  for (const f of [
    'screen/lib/todo.mjs', 'screen/lib/tts.ts', 'screen/app/api/push-live/route.ts', 'screen/settings.json',
    'screen/instrumentation.ts', 'screen/next.config.ts', 'screen/scripts/tool-guard.mjs',
  ]) assert.equal(changeKind([f]), 'server', f)
  for (const f of [
    'screen/app/page.tsx', 'screen/app/team/page.tsx', 'screen/app/layout.tsx', 'screen/app/globals.css',
    'screen/components/fix-card.tsx', 'screen/public/agents/ivy.webp', 'screen/README.md',
    // outside screen/ nothing is the server's
    'CLAUDE.md', 'designs/hiddengem/home.html', 'docs/specs/daily-loop.md', 'registry/projects.md', 'scripts/speak.sh',
  ]) assert.equal(changeKind([f]), '', f)
  assert.equal(changeKind([]), '')
  assert.equal(changeKind(['screen/app/page.tsx', 'screen/lib/work.mjs']), 'server', 'one server file is enough')
  for (const f of ['screen/package.json', 'screen/package-lock.json']) assert.equal(changeKind(['screen/lib/work.mjs', f]), 'npm', f)
})

test("pulled: pullHub's line says which of the three it is; server code marks a restart owed once per PR; packages hold every restart", () => {
  const s = state()
  assert.equal(pulled(['CLAUDE.md', 'screen/app/page.tsx'], PR, s), 'Pulled into the live screen: no server code changed, so nothing restarts; page changes show on reload.')
  assert.deepEqual(s.owed, [])
  assert.equal(pulled(['screen/lib/todo.mjs'], PR, s), 'Pulled into the live screen: server code changed, so the screen restarts itself once no agent, job or call is running.')
  pulled(['screen/lib/todo.mjs', 'screen/lib/work.mjs'], PR, s)
  assert.deepEqual(s.owed, [PR])
  assert.equal(pulled(['screen/package.json', 'screen/package-lock.json'], PR2, s), 'Pulled into the live screen: screen/package.json or its lock changed since the screen started, so npm install in screen/ and a restart are owed; nothing restarts on its own.')
  assert.equal(s.npm, true)
  // until he restarts it, a later pull says so again and marks nothing
  assert.match(pulled(['screen/lib/queue.mjs'], PR2, s), /npm install in screen\/ and a restart are owed/)
  assert.deepEqual(s.owed, [PR])
})

test('restartHolds: a busy chat, a job, a message held for a reply, a Run step or command card, a pre-approved Push live, a one-shot or a Meet bot each hold the restart', () => {
  const brain = (over = {}) => ({ busy: false, job: null, fixBy: null, speaking: null, chat: { agent: 'lucas' }, waiting: null, later: [], held: [], ...over })
  const brains = (...list) => ({ __hgmBrains: new Map(list.map((b, i) => [String(i), b])) })
  const idle = {
    ...brains(brain(), brain({ chat: { agent: '' } })),
    __hgmRestart: { running: 0 },
    __hgmPushing: new Set(),
    __hgmEmma: { running: null },
    __hgmSummary: { running: null },
    __hgmMeetBot: { bot: { agent: 'emma', status: 'ended', child: null } },
  }
  assert.equal(restartHolds(idle), '')
  assert.equal(restartHolds({}), '', 'a server with nothing started yet')
  for (const [g, why] of [
    [brains(brain({ busy: true })), 'Lucas is at work'],
    [brains(brain({ busy: true, chat: { id: 'daily' } })), 'a chat is at work'], // the Daily chat, no agent: busyAgents misses it
    [brains(brain({ busy: true, job: {}, fixBy: 'Olivia' })), "Olivia's code change job is running"],
    [brains(brain({ busy: true, job: {}, speaking: 'leo' })), "Leo's handoff is running"],
    [brains(brain({ later: [{ text: 'and the footer too' }] })), "a message waits for Lucas's reply"],
    [brains(brain({ held: ['one more thing'] })), "a message waits for Lucas's reply"],
    [brains(brain({ waiting: { kind: 'fix' } })), "a message waits for Lucas's reply"],
    [{ __hgmRestart: { running: 1 } }, 'a Run step or command card is running'],
    [{ __hgmPushing: new Set(['card']) }, 'a pre-approved Push live is running'],
    [{ __hgmAlready: { running: Promise.resolve() } }, "Sophia's already-done check is running"],
    [{ __hgmDaily: { running: Promise.resolve() } }, "Sophia's daily update is running"],
    [{ __hgmEmma: { running: Promise.resolve() } }, "Emma's Chat check is running"],
    [{ __hgmIdeas: { running: Promise.resolve() } }, "Olivia's portal ideas is running"],
    [{ __hgmPriorities: { running: Promise.resolve() } }, "Sophia's to-do order is running"],
    [{ __hgmSummary: { running: Promise.resolve() } }, 'the Summary is running'],
    [{ __hgmMeetBot: { bot: { agent: 'lucas', status: 'in call', child: {} } } }, 'Lucas is in a Google Meet'],
  ]) assert.equal(restartHolds({ ...idle, ...g }), why, why)
})

test('inFlight counts a Run step or command card while it runs, thrown or not', async () => {
  const s = state()
  let done
  const step = inFlight(() => new Promise((resolve) => (done = resolve)), s)
  assert.equal(restartHolds({ __hgmRestart: s }), 'a Run step or command card is running')
  done({ ok: true, said: 'Done: set' })
  assert.deepEqual(await step, { ok: true, said: 'Done: set' })
  assert.equal(restartHolds({ __hgmRestart: s }), '')
  await assert.rejects(inFlight(async () => { throw new Error('Not run') }, s), /Not run/)
  assert.equal(s.running, 0)
})

test('restartTick waits while anything runs, then restarts once; nothing owed or packages owed restart nothing', () => {
  const restarts = []
  const restart = (prs) => restarts.push([...prs])
  const log = console.log
  console.log = () => {}
  try {
    assert.equal(restartTick({ state: state(), holds: () => '', restart }), '')
    assert.equal(restartTick({ state: state({ owed: [PR], npm: true }), holds: () => '', restart }), '')
    assert.deepEqual(restarts, [])
    // Lucas at work, then Emma's Chat check, then nothing: it waits twice, then restarts for the PR
    const s = state({ owed: [PR] })
    const g = { __hgmBrains: new Map([['l', { busy: true, chat: { agent: 'lucas' }, later: [], held: [] }]]), __hgmEmma: { running: null } }
    const holds = () => restartHolds(g)
    assert.equal(restartTick({ state: s, holds, restart }), 'Lucas is at work')
    g.__hgmBrains.get('l').busy = false
    g.__hgmEmma.running = Promise.resolve()
    assert.equal(restartTick({ state: s, holds, restart }), "Emma's Chat check is running")
    assert.deepEqual(restarts, [])
    g.__hgmEmma.running = null
    assert.equal(restartTick({ state: s, holds, restart }), 'restarting')
    assert.deepEqual(restarts, [[PR]])
  } finally {
    console.log = log
  }
})

test("restartNow puts a Team channel line naming the PRs, stops every chat's claude, and exits 77 in next dev's worker, else 0", () => {
  const env = { channel: process.env.CHANNEL_FILE, worker: process.env.NEXT_PRIVATE_WORKER, send: process.send, brains: globalThis.__hgmBrains }
  process.env.CHANNEL_FILE = join(mkdtempSync(join(tmpdir(), 'restart-')), 'channel.json')
  let closed = 0
  globalThis.__hgmBrains = new Map([['a', { close: () => closed++ }], ['b', { close: () => closed++ }]])
  const codes = []
  try {
    process.env.NEXT_PRIVATE_WORKER = '1'
    process.send ??= () => true
    restartNow([PR, PR2], (code) => codes.push(code))
    const [line] = JSON.parse(readFileSync(process.env.CHANNEL_FILE, 'utf8'))
    assert.equal(line.text, 'The screen is restarting itself to run the server code of #284 and #285, as nothing is running now.')
    assert.equal(line.link, PR2)
    assert.equal(line.agent, 'olivia')
    assert.equal(closed, 2)
    delete process.env.NEXT_PRIVATE_WORKER
    restartNow([''], (code) => codes.push(code))
    assert.match(JSON.parse(readFileSync(process.env.CHANNEL_FILE, 'utf8'))[0].text, /server code of the hub change pulled live/)
    assert.deepEqual(codes, [77, 0])
  } finally {
    for (const [key, value] of [['CHANNEL_FILE', env.channel], ['NEXT_PRIVATE_WORKER', env.worker]]) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
    process.send = env.send
    globalThis.__hgmBrains = env.brains
  }
})
