import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

// loop.mjs pulls in brain.mjs, which reads CLAUDE_BIN once at import: a fake claude first, then the module (dynamic, so
// the env is set before the import runs).
let dir, loop, brainMod, chats
before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-loop-'))
  process.env.HUB_ROOT = dir
  process.env.CHATS_DIR = path.join(dir, 'chats') // chats.mjs reads it per call; never the real folder
  process.env.SCREEN_UPLOADS = path.join(dir, 'uploads')
  process.env.PAUSE_FILE = path.join(dir, 'pause.json') // never the real ~/.hgm-screen files
  process.env.WORK_FILE = path.join(dir, 'work.json')
  process.env.EMMA_FILE = path.join(dir, 'emma.json')
  process.env.REPORTS_FILE = path.join(dir, 'reports.json')
  process.env.CHANNEL_FILE = path.join(dir, 'channel.json')
  process.env.TURN_BUDGET_FILE = path.join(dir, 'turn-budget.json') // slots are scheduled turns (brain.ask spendTurn)
  // and every other data file (lib/settings.mjs dataPath): a Daily turn is Sophia's, so it reads her Stop, model, docs,
  // notebooks and Meet lines too
  process.env.HOME = dir
  // Echoes each message back and resumes any session but "gone", which it cannot reopen (dies before ready).
  process.env.CLAUDE_BIN = path.join(dir, 'fake-claude')
  fs.writeFileSync(process.env.CLAUDE_BIN, `#!/usr/bin/env node
const r = process.argv.indexOf('--resume')
const session = r >= 0 ? process.argv[r + 1] : 'fake-session'
if (session === 'gone') process.exit(1)
let buf = '', started = false
const out = (o) => console.log(JSON.stringify(o))
process.stdin.setEncoding('utf8').on('data', (d) => {
  const lines = (buf + d).split('\\n')
  buf = lines.pop()
  for (const line of lines.filter(Boolean)) {
    if (!started) out({ type: 'system', subtype: 'init', session_id: session })
    started = true
    const text = JSON.parse(line).message.content[0].text
    out({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text } } })
    out({ type: 'result', subtype: 'success', result: text, session_id: session })
  }
})
`, { mode: 0o755 })
  loop = await import('./loop.mjs')
  brainMod = await import('./brain.mjs')
  chats = await import('./chats.mjs')
})
after(() => fs.rmSync(dir, { recursive: true, force: true }))

// 2026-10-16 is a Friday on EDT (UTC-4); 2026-11-02 is a Monday on EST (UTC-5), the first weekday after the clocks change.
test('slotAt: weekdays Toronto time, /morning 09:00, /midday on the half hour 09:30 to 16:30 but the re-plan on the hour 10:00 to 16:00, /eod 17:00', () => {
  const at = (iso) => loop.slotAt(new Date(iso))
  assert.equal(at('2026-10-16T13:00:00Z'), '/morning') // 09:00 EDT
  assert.equal(at('2026-10-16T13:30:00Z'), '/midday')
  assert.equal(at('2026-10-16T14:00:00Z'), 'replan') // 10:00, the first one
  assert.equal(at('2026-10-16T14:30:00Z'), '/midday')
  assert.equal(at('2026-10-16T20:00:00Z'), 'replan') // 16:00, the last one
  assert.equal(at('2026-10-16T20:30:00Z'), '/midday') // 16:30, the last one
  assert.equal(at('2026-10-16T21:00:00Z'), '/eod') // 17:00
  assert.equal(at('2026-10-16T21:30:00Z'), null)
  assert.equal(at('2026-10-16T13:15:00Z'), null)
  assert.equal(at('2026-10-16T12:30:00Z'), null) // 08:30, before the day
  assert.equal(at('2026-10-17T13:00:00Z'), null) // Saturday
  assert.equal(at('2026-11-02T14:00:00Z'), '/morning') // 09:00 EST
  assert.equal(at('2026-11-02T13:00:00Z'), null) // 08:00 EST, the EDT hour no longer
})

test('tick: one run per due minute, skipped when the brain is mid-turn or Sophia is stopped', async () => {
  const { setStopped } = await import('./stop.mjs')
  const asked = []
  const brain = { busy: false, ask: (text, opts) => asked.push([text, opts]) }
  const state = { last: 0 }
  const nine = new Date('2026-10-16T13:00:05Z')
  assert.equal(await loop.tick(nine, state, () => brain), '/morning started')
  assert.equal(await loop.tick(new Date('2026-10-16T13:00:45Z'), state, () => brain), null) // same minute
  assert.equal(await loop.tick(new Date('2026-10-16T13:10:00Z'), state, () => brain), null) // nothing due
  brain.busy = true
  assert.equal(await loop.tick(new Date('2026-10-16T13:30:00Z'), state, () => brain), '/midday skipped: a turn is in progress')
  brain.busy = false
  assert.equal(await loop.tick(new Date('2026-10-16T13:30:40Z'), state, () => brain), null) // skipped means skipped, not retried
  // The Daily chat is Sophia's (2026-12-04): her Stop holds every slot until Start.
  setStopped('sophia', true)
  assert.equal(await loop.tick(new Date('2026-10-16T21:00:00Z'), state, () => brain), '/eod skipped: Sophia is stopped')
  setStopped('sophia', false)
  // on her face as the daily loop's run, and none of her daily turn cap; the ask says no Chat draft (2026-12-08)
  assert.deepEqual(asked, [[`/morning\n${loop.NO_DRAFT}`, { scheduled: true, counted: false, what: '/morning', why: 'daily loop' }]])
  assert.match(loop.NO_DRAFT, /^No Chat draft this run: no standup, no draft to Testing, no team update/)
})

test('planOrder: his ranking #1 to #9 first, then High, then the rest; the due day next, overdue first, no date last', () => {
  assert.deepEqual([loop.rankOf('#1'), loop.rankOf('#9'), loop.rankOf('High'), loop.rankOf('Medium'), loop.rankOf(null)], [1, 9, 10, 11, 11])
  const tasks = [
    { gid: 'a', due: '2026-10-14', priority: null },
    { gid: 'b', due: '2026-10-20', priority: '#3' },
    { gid: 'c', due: '2026-10-16', priority: 'High' },
    { gid: 'd', due: null, priority: '#1' },
    { gid: 'e', due: null, priority: null },
    { gid: 'f', due: '2026-10-16T03:30:00.000Z', priority: null }, // 23:30 on the 15th in Toronto
    { gid: 'g', due: '2026-10-15', priority: 'High' },
  ]
  assert.deepEqual(loop.planOrder(tasks).map((t) => t.gid), ['d', 'b', 'g', 'c', 'a', 'f', 'e'])
})

test('the re-plan goes by his ranking, runs /midday instead when nothing changed, and plans anyway when Asana is unreadable', async () => {
  const asked = []
  const brain = { busy: false, ask: (text, opts) => (asked.push(text), (brain.what = opts.what)) }
  const state = { last: 0, plan: '' }
  let tasks = [
    { gid: '1', name: 'Fix links', due: '2026-10-15', priority: null },
    { gid: '2', name: 'CRM sync', due: '2026-10-20', priority: '#2' },
    { gid: '3', name: 'Portal email', due: null, priority: '#1' },
  ]
  let reads = 0
  const at = (iso, tasksFor = async () => (reads++, tasks)) => loop.tick(new Date(iso), state, () => brain, tasksFor)

  assert.equal(await at('2026-10-16T14:00:00Z'), 'replan started') // 10:00, the first plan of the day
  assert.deepEqual(asked.at(-1).split('\n'), [
    'Hourly re-plan: do what docs/specs/daily-loop.md says under "Re-plan" (read it first).',
    loop.NO_DRAFT,
    'His open tasks in plan order, first to take first (gid | Priority | due | name):',
    '3 | #1 | no date | Portal email',
    '2 | #2 | 2026-10-20 | CRM sync',
    '1 | - | 2026-10-15 | Fix links',
  ])
  assert.equal(brain.what, 'Hourly re-plan') // what her face says it is at (lib/brain.mjs doingOf)
  assert.equal(await at('2026-10-16T14:30:00Z'), '/midday started') // the half hours are /midday as before, no Asana read
  assert.equal(reads, 1)

  assert.equal(await at('2026-10-16T15:00:00Z'), '/midday (nothing changed since the last plan) started')
  assert.deepEqual([asked.at(-1), brain.what], [loop.slotAsk('/midday'), '/midday']) // intake still runs on the hour

  tasks = [...tasks.slice(0, 2), { ...tasks[2], priority: '#3' }] // he ranked Portal email lower
  brain.busy = true
  assert.equal(await at('2026-10-16T16:00:00Z'), 'replan skipped: a turn is in progress')
  brain.busy = false
  assert.equal(await at('2026-10-16T17:00:00Z'), 'replan started') // a skipped plan is no plan: still changed
  assert.deepEqual(asked.at(-1).split('\n').slice(3).map((l) => l.split(' | ')[0]), ['2', '3', '1'])

  const unreadable = async () => {
    throw new Error('No Asana token yet')
  }
  assert.equal(await at('2026-10-16T18:00:00Z', unreadable), 'replan started')
  assert.match(asked.at(-1), /could not read Asana this time: put his open tasks in plan order yourself\.$/)
  assert.equal(await at('2026-10-16T19:00:00Z'), 'replan started') // unknown is not unchanged

  assert.equal(await at('2026-10-19T14:00:00Z'), 'replan started') // Monday, same tasks: a new day is a new plan
})

test('a paused team (lib/pause.mjs) skips /midday, the re-plan, its own work and Emma\'s checks until the hour is over or Resume', async (t) => {
  t.after(() => fs.rmSync(process.env.PAUSE_FILE, { force: true }))
  const pause = await import('./pause.mjs')
  const { startWork } = await import('./work.mjs')
  const { watchEmma } = await import('./emma.mjs')
  const asked = []
  const brain = { busy: false, ask: (text) => asked.push(text) }
  const state = { last: 0 }
  const at = (iso) => loop.tick(new Date(iso), state, () => brain, () => assert.fail('Asana is not read while the team is paused'))
  const nobody = () => assert.fail('no agent is asked while the team is paused')

  pause.pauseTeam(pause.PAUSE_MS, Date.parse('2026-10-16T12:45:00Z')) // 08:45 to 09:45 Toronto
  assert.equal(pause.pausedUntil(Date.parse('2026-10-16T13:00:00Z')), '2026-10-16T13:45:00.000Z')
  assert.equal(await at('2026-10-16T13:00:00Z'), '/morning started') // only /midday and the re-plan wait
  assert.equal(await at('2026-10-16T13:30:00Z'), '/midday skipped: the team is paused')
  assert.deepEqual(await startWork({ brainFor: nobody, tasks: [], inbox: [], now: Date.parse('2026-10-16T13:30:00Z') }), ['paused'])
  assert.equal(await watchEmma({ now: Date.parse('2026-10-16T13:30:00Z') }), 'paused')

  assert.equal(await at('2026-10-16T14:30:00Z'), '/midday started') // 10:30, the hour is over
  pause.pauseTeam(pause.PAUSE_MS, Date.parse('2026-10-16T14:40:00Z'))
  assert.equal(await at('2026-10-16T15:00:00Z'), 'replan skipped: the team is paused')
  assert.equal(await at('2026-10-16T15:30:00Z'), '/midday skipped: the team is paused')
  pause.pauseTeam(0, Date.parse('2026-10-16T15:35:00Z')) // Resume
  assert.equal(pause.pausedUntil(Date.parse('2026-10-16T15:35:00Z')), '')
  assert.equal(await at('2026-10-16T16:30:00Z'), '/midday started')
  assert.deepEqual(asked, ['/morning', '/midday', '/midday'].map(loop.slotAsk))
})

test('tidyTick: the worktrees are tidied once a Toronto day, not again after a restart that day, not while a code change job runs', async () => {
  const { recentReports } = await import('./reports.mjs')
  let runs = 0
  const tidy = async () => (runs++, { removed: ['site-wt-a (#1 merged)'], kept: [{ name: 'site-wt-b (#2)', why: 'PR open' }] })
  const now = Date.now()
  const state = { tidy: '' }

  const { session } = brainMod.createBrain()
  brainMod.getBrain(session).fixBy = 'Lucas' // a code change job is running (runFix)
  assert.equal(await loop.tidyTick(new Date(now), state, tidy), null)
  brainMod.closeBrain(session)

  assert.equal(await loop.tidyTick(new Date(now), state, tidy), 'Removed 1 working copy whose PR is done: site-wt-a (#1 merged).\nKept 1:\n- PR open: site-wt-b (#2)')
  assert.deepEqual([recentReports(1)[0].agent, recentReports(1)[0].asked], ['leo', 'Daily tidy of working copies'])
  assert.equal(await loop.tidyTick(new Date(now + 60_000), state, tidy), null) // the same day
  assert.equal(await loop.tidyTick(new Date(now + 60_000), { tidy: '' }, tidy), null) // a restart: today's report is there
  assert.equal(runs, 1)
  assert.match(await loop.tidyTick(new Date(now + 86_400_000), state, tidy), /^Removed 1/) // the next day
  assert.equal(runs, 2)
})

test("reviewTick: Olivia's daily review once at 16:00 on weekdays, skipped while the team is paused", async (t) => {
  t.after(() => fs.rmSync(process.env.PAUSE_FILE, { force: true }))
  const pause = await import('./pause.mjs')
  const started = []
  const start = async (now) => started.push(now)
  const state = { review: '' }
  const at = (iso) => loop.reviewTick(new Date(iso), state, start)
  assert.equal(await at('2026-10-16T19:59:00Z'), null) // 15:59
  assert.equal(await at('2026-10-16T20:00:10Z'), "Olivia's daily review started") // Fri 16:00 EDT
  assert.equal(await at('2026-10-16T20:00:50Z'), null) // once a day
  assert.equal(await at('2026-10-17T20:00:00Z'), null) // Saturday
  pause.pauseTeam(pause.PAUSE_MS, Date.parse('2026-10-19T19:30:00Z'))
  assert.equal(await at('2026-10-19T20:00:00Z'), "Olivia's daily review skipped: the team is paused")
  assert.equal(await at('2026-11-02T21:00:00Z'), "Olivia's daily review started") // Mon 16:00 EST
  assert.deepEqual(started, [Date.parse('2026-10-16T20:00:10Z'), Date.parse('2026-11-02T21:00:00Z')])
})

test("leshanTick: Emma's Leshan draft once at 09:10 on weekdays, skipped while paused, never while settings.json leshanUpdate is false", async (t) => {
  t.after(() => fs.rmSync(process.env.PAUSE_FILE, { force: true }))
  const pause = await import('./pause.mjs')
  const { LESHAN_UPDATE } = await import('./settings.mjs')
  const started = []
  const start = async (now) => started.push(now)
  const state = { leshan: '' }
  const at = (iso, on = true) => loop.leshanTick(new Date(iso), state, start, on)

  // Off (2026-12-01, Leshan left the Cloudbeds template on 2026-11-18): Fri 09:10 starts nothing and leaves the day unmarked.
  assert.equal(await at('2026-10-16T13:10:10Z', false), null)
  assert.equal(state.leshan, '')
  // Not passed, the switch is settings.json's leshanUpdate.
  const shipped = await loop.leshanTick(new Date('2026-10-16T13:10:10Z'), { leshan: '' }, async () => {})
  assert.equal(shipped, LESHAN_UPDATE ? 'Leshan update started' : null)

  // On, as it was.
  assert.equal(await at('2026-10-16T13:09:00Z'), null) // 09:09 Toronto
  assert.equal(await at('2026-10-16T13:10:10Z'), 'Leshan update started') // Fri 09:10 EDT
  assert.equal(await at('2026-10-16T13:10:50Z'), null) // once a day
  assert.equal(await at('2026-10-17T13:10:00Z'), null) // Saturday
  pause.pauseTeam(pause.PAUSE_MS, Date.parse('2026-10-19T13:00:00Z'))
  assert.equal(await at('2026-10-19T13:10:00Z'), 'Leshan update skipped: the team is paused')
  assert.equal(await at('2026-11-02T14:10:00Z'), 'Leshan update started') // Mon 09:10 EST
  assert.deepEqual(started, [Date.parse('2026-10-16T13:10:10Z'), Date.parse('2026-11-02T14:10:00Z')])
})

test("reportTick: Sophia's Daily report from 10:00 on weekdays, once a day, late if the screen was off, waiting while paused or she is stopped", async (t) => {
  t.after(() => fs.rmSync(process.env.PAUSE_FILE, { force: true }))
  const pause = await import('./pause.mjs')
  const stop = await import('./stop.mjs')
  const started = []
  const start = (now) => (started.push(now), 'Daily report started')
  const state = { report: '' }
  const at = (iso) => loop.reportTick(new Date(iso), state, start)
  assert.equal(at('2026-12-08T14:59:00Z'), null) // Tue 09:59 Toronto
  assert.equal(at('2026-12-08T15:00:10Z'), 'Daily report started') // Tue 10:00 EST
  assert.equal(at('2026-12-08T15:00:30Z'), null) // once a day
  assert.equal(at('2026-12-08T19:00:00Z'), null)
  // the screen off all Wednesday morning: its first tick at 3:30 PM writes it; none at 5 PM, none at the weekend
  assert.equal(at('2026-12-09T20:30:00Z'), 'Daily report started')
  assert.equal(at('2026-12-10T22:00:00Z'), null) // Thu 17:00
  assert.equal(at('2026-12-12T15:00:00Z'), null) // Saturday
  // paused, or Sophia stopped: it waits, and comes once that ends, before 17:00
  pause.pauseTeam(pause.PAUSE_MS, Date.parse('2026-12-14T14:30:00Z')) // Mon 09:30 to 10:30
  assert.equal(at('2026-12-14T15:00:00Z'), null)
  assert.equal(at('2026-12-14T15:31:00Z'), 'Daily report started')
  stop.setStopped('sophia', true)
  assert.equal(at('2026-12-15T15:00:00Z'), null)
  stop.setStopped('sophia', false)
  assert.equal(at('2026-12-15T15:05:00Z'), 'Daily report started')
  assert.equal(started.length, 4)
  // a restart forgets the mark: lib/daily.mjs startReport finds today's update kept and writes nothing (lib/daily.test.mjs)
  assert.equal(loop.reportTick(new Date('2026-12-15T15:10:00Z'), { report: '' }, () => null), null)
})

test('retitleTick: a pass at most every 10 minutes, day and night', async () => {
  const passes = []
  const start = (now) => (passes.push(now), Promise.resolve(['"Work" is now "FLOHOM deposit split"']))
  const state = { retitle: 0 }
  const at = (iso) => loop.retitleTick(new Date(iso), state, start)
  assert.deepEqual(await at('2026-12-13T07:00:00Z'), ['"Work" is now "FLOHOM deposit split"'], 'a Sunday at 2 AM too')
  assert.deepEqual(await at('2026-12-13T07:09:40Z'), [])
  assert.deepEqual(await at('2026-12-13T07:10:00Z'), ['"Work" is now "FLOHOM deposit split"'])
  assert.deepEqual(passes, [Date.parse('2026-12-13T07:00:00Z'), Date.parse('2026-12-13T07:10:00Z')])
})

test('loopTick: while a restart is owed and something runs, no work slot, Chat check, Design sync or chat naming starts; the rest still run', async () => {
  const { restartHolds, restartTick } = await import('./restart.mjs')
  const PR = 'https://github.com/AnhTuan-hgm/hgm-assistant/pull/318'
  const ran = []
  const job = (name, out) => () => (ran.push(name), out)
  const restarts = []
  const lucasAtWork = { __hgmBrains: new Map([['l', { busy: true, chat: { agent: 'lucas' }, later: [], held: [] }]]) }
  const jobs = (restart, holds = () => restartHolds(lucasAtWork)) => ({
    restartTick: () => restartTick({ state: restart, holds, restart: (prs) => restarts.push(prs) }),
    tick: job('tick', Promise.resolve(null)),
    weeklyTick: job('weeklyTick', []),
    takeQueue: job('takeQueue', []),
    startWork: job('startWork', Promise.resolve([])),
    watchEmma: job('watchEmma', Promise.resolve(null)),
    tidyTick: job('tidyTick', Promise.resolve(null)),
    reviewTick: job('reviewTick', Promise.resolve(null)),
    leshanTick: job('leshanTick', Promise.resolve(null)),
    reportTick: job('reportTick', null),
    syncTick: job('syncTick', null),
    retitleTick: job('retitleTick', Promise.resolve([])),
  })
  const owed = (over = {}) => ({ owed: [PR], npm: false, running: 0, why: '', ...over })
  const now = new Date('2026-12-01T20:45:00Z') // Tue 15:45 Toronto: a work slot and a Design sync slot
  const later = (min) => new Date(now.getTime() + min * 60_000)
  const all = ['tick', 'weeklyTick', 'takeQueue', 'startWork', 'watchEmma', 'tidyTick', 'reviewTick', 'leshanTick', 'reportTick', 'syncTick', 'retitleTick']
  const rest = ['tick', 'weeklyTick', 'takeQueue', 'tidyTick', 'reviewTick', 'leshanTick', 'reportTick']
  const lines = []
  const log = console.log
  console.log = (line) => lines.push(line)
  try {
    // #318 owed while Lucas is at work: two ticks start none of the three, and the hold is logged once.
    const state = { work: 0, held: false }
    const waiting = owed()
    loop.loopTick(now, state, jobs(waiting))
    loop.loopTick(later(1 / 3), state, jobs(waiting))
    assert.deepEqual(ran, [...rest, ...rest])
    assert.deepEqual(lines, [
      `[restart] owed for ${PR}; waits: Lucas is at work`,
      '[loop] Tue 15:45 the team starts no work, Chat check or Design sync until the screen restarts',
    ])
    assert.deepEqual(restarts, [])

    // Nothing owed: all of them, the work slot too, as none was taken while held.
    ran.length = 0
    loop.loopTick(now, state, jobs(owed({ owed: [] })))
    assert.deepEqual(ran, all)
    assert.equal(state.held, false)

    // Packages owed: npm install and the restart are his, so nothing holds the team.
    ran.length = 0
    loop.loopTick(later(5), state, jobs(owed({ npm: true })))
    assert.deepEqual(ran, all)

    // Nothing runs any more: the restart, and nothing else this tick.
    ran.length = 0
    loop.loopTick(later(10), state, jobs(owed(), () => ''))
    assert.deepEqual([ran, restarts], [[], [[PR]]])
  } finally {
    console.log = log
  }
})

const until = (brain, type) => new Promise((resolve) => brain.emitter.on('event', (ev) => ev.type === type && resolve(ev)))
const daily = () => brainMod.brainForChat(chats.dailyChatId())

test("every slot lands in the one Daily chat, Sophia's: made once, reused live, reopened after a restart, remade when deleted", async (t) => {
  t.after(() => brainMod.closeChatBrains(chats.dailyChatId()))
  const { report } = await import('./reports.mjs')
  const state = { last: 0 }
  assert.equal(chats.dailyChatId(), '')
  report({ agent: 'lucas', asked: 'Stay on 30a holiday photos', said: 'Done: holiday photos live https://github.com/hgmwebteam/stay-on-30a/pull/7' })

  // First slot ever: a new chat titled Daily, Sophia's (2026-12-04), remembered. Her face shows the run.
  assert.equal(await loop.tick(new Date('2026-10-16T13:00:00Z'), state), '/morning started')
  const id = chats.dailyChatId()
  assert.deepEqual([brainMod.doingOf('sophia')?.what, brainMod.doingOf('sophia')?.why], ['/morning', 'daily loop'])
  await until(daily(), 'turn_end')
  assert.deepEqual([chats.getChat(id).title, chats.getChat(id).agent], [loop.DAILY_TITLE, 'sophia'])
  // The fake claude says back what it got: the Team channel and the report she had not had, then the slot.
  const [you, said] = chats.getChat(id).turns
  assert.equal(you.text, loop.slotAsk('/morning'))
  assert.match(said.text, /^\[Team channel, last 48 hours/)
  assert.match(said.text, /\[Since your last reply\]\n(?:[\s\S]*\n)?Lucas \([^)]+\), on "Stay on 30a holiday photos": Done: holiday photos live https:\/\/github\.com\/hgmwebteam\/stay-on-30a\/pull\/7\n/)
  assert.ok(said.text.endsWith(`[AnhTuan]\n${loop.slotAsk('/morning')}`))

  // Next slot: same chat, same live brain, even though another chat has a page on it.
  const other = brainMod.getBrain(brainMod.createBrain().session)
  other.attach()
  t.after(() => other.close())
  const first = daily()
  assert.equal(await loop.tick(new Date('2026-10-16T13:30:00Z'), state), '/midday started')
  assert.equal(daily(), first)
  await until(first, 'turn_end')
  assert.equal(chats.dailyChatId(), id)
  assert.equal(chats.getChat(id).turns.length, 4)
  assert.equal(chats.listChats().length, 1) // the other chat never replied, so it is not on disk

  // A page that has the Daily chat open gets the turn, not a second brain on the same chat.
  const page = brainMod.getBrain(brainMod.createBrain(chats.getChat(id)).session)
  page.attach()
  const shown = until(page, 'turn_start')
  assert.equal(await loop.tick(new Date('2026-10-16T14:30:00Z'), state), '/midday started')
  assert.equal((await shown).text, loop.slotAsk('/midday'))
  await until(page, 'turn_end')
  page.detach()
  brainMod.closeChatBrains(id)

  // After a server restart the saved chat is reopened: its claude session resumed.
  assert.equal(await loop.tick(new Date('2026-10-16T15:30:00Z'), state), '/midday started')
  // Both waits before either event: ready and turn_end can reach the brain in one stdout chunk and go out in one pass, so
  // a turn_end wait added once ready resolved missed it and hung the file (2026-11-05, under a busy machine).
  const resumed = until(daily(), 'turn_end')
  assert.deepEqual(await until(daily(), 'ready'), { type: 'ready', sessionId: 'fake-session' })
  await resumed
  assert.equal(chats.getChat(id).turns.length, 8)
  assert.equal(chats.listChats().length, 1)

  // A session claude cannot reopen: that slot errors, the next starts a fresh session in the same chat instead of
  // failing for good.
  brainMod.closeChatBrains(id)
  chats.saveChat({ ...chats.getChat(id), claudeSessionId: 'gone' })
  assert.equal(await loop.tick(new Date('2026-10-16T16:30:00Z'), state), '/midday started')
  assert.match((await until(daily(), 'error')).message, /could not reopen/)
  assert.equal(await loop.tick(new Date('2026-10-16T16:45:00Z'), state), null) // nothing due at a quarter to
  assert.equal(await loop.tick(new Date('2026-10-16T17:30:00Z'), state), '/midday started')
  await until(daily(), 'turn_end')
  assert.equal(chats.getChat(id).claudeSessionId, 'fake-session')
  assert.equal(chats.listChats().length, 1)

  // Deleted from the sidebar: the next slot makes a new Daily chat.
  brainMod.closeChatBrains(id)
  chats.deleteChat(id)
  assert.equal(await loop.tick(new Date('2026-10-16T18:30:00Z'), state), '/midday started')
  assert.notEqual(chats.dailyChatId(), id)
  await until(daily(), 'turn_end')
  assert.deepEqual([chats.getChat(chats.dailyChatId()).title, chats.getChat(chats.dailyChatId()).agent], [loop.DAILY_TITLE, 'sophia'])
})

test("a Daily chat made before it was Sophia's is hers from the next slot, on disk too, and her runs spend none of her turn cap", async (t) => {
  t.after(() => brainMod.closeChatBrains(chats.dailyChatId()))
  const { budgetOf } = await import('./turn-budget.mjs')
  const at = '2026-11-03T14:00:00.000Z'
  const old = { id: chats.newChatId(), title: loop.DAILY_TITLE, createdAt: at, updatedAt: at, claudeSessionId: '', turns: [] }
  chats.saveChat(old)
  chats.setDailyChatId(old.id)

  assert.equal(await loop.tick(new Date('2026-10-19T13:00:00Z'), { last: 0 }), '/morning started')
  // on disk before the turn ends, so a page that opens the chat now resumes it as hers
  assert.deepEqual([chats.getChat(old.id).agent, daily().chat.agent], ['sophia', 'sophia'])
  await until(daily(), 'turn_end')
  assert.deepEqual([chats.getChat(old.id).agent, chats.getChat(old.id).turns.length], ['sophia', 2])
  assert.equal(budgetOf('sophia').used, 0) // this run and every one before it in this file
})

test("weeklyTick: settings.json weeklyRuns go on the agent's To-do list once on each listed day from their time, in a new chat of theirs, a restart and a failure included", async (t) => {
  const { WEEKLY_RUNS } = await import('./settings.mjs')
  const queue = await import('./queue.mjs')
  const groups = await import('./groups.mjs')
  const ai = groups.createGroup('AI team')
  t.after(() => {
    for (const x of queue.queueOf('sophia')) chats.deleteChat(x.chat)
    queue.queueOf('sophia').forEach((x) => queue.removeFromQueue('sophia', x.id))
    groups.deleteGroup(ai.id)
  })
  // AnhTuan in Olivia's chat, 2026-12-09: Sophia, every Monday and Friday
  assert.deepEqual(WEEKLY_RUNS, [{ agent: 'sophia', days: ['Mon', 'Fri'], at: '09:30', ask: '/buildparter:improve-system' }])
  const at = (iso, runs) => loop.weeklyTick(new Date(iso), runs)

  assert.deepEqual(at('2026-12-14T09:29:00-05:00'), []) // Mon 09:29 Toronto
  const now = new Date('2026-12-14T09:30:10-05:00')
  assert.deepEqual(at(now.toISOString()), ['sophia: "/buildparter:improve-system" is on their To-do list'])
  // his words, timed for now: due at once, and it goes as "scheduled by you" (lib/queue.mjs takeQueue)
  const [item] = queue.queueOf('sophia')
  assert.deepEqual([item.text, item.when, item.by], ['/buildparter:improve-system', now.toISOString(), undefined])
  assert.equal(queue.dueItem([item], now.getTime()), item)
  // in a new chat of hers in the AI group, never her latest (the Daily chat's next slot would be skipped)
  const chat = chats.getChat(item.chat)
  assert.deepEqual([chat.title, chat.agent, chat.turns], ['/buildparter:improve-system', 'sophia', []])
  assert.ok(groups.listGroups().find((g) => g.id === ai.id).chatIds.includes(item.chat))

  // Nothing is kept in memory: each call reads the day's mark on disk, as the first tick after a restart does.
  assert.deepEqual(at('2026-12-14T11:00:00-05:00'), [])
  assert.deepEqual(at('2026-12-15T09:30:00-05:00'), []) // Tuesday
  assert.equal(queue.queueOf('sophia').length, 1)
  // Friday with the screen off until 3 PM: its first tick still puts it on
  assert.equal(at('2026-12-18T15:00:00-05:00').length, 1)
  assert.equal(queue.queueOf('sophia').length, 2)

  // A run that cannot go on is logged once that day, not tried every tick, and leaves no chat; one with no time never runs.
  const count = chats.listChats().length
  const bad = [{ agent: 'nobody', days: ['Fri'], at: '09:30', ask: 'Tidy up' }]
  assert.deepEqual(at('2026-12-18T15:00:00-05:00', bad), ['nobody: "Tidy up" did not go on their To-do list: unknown agent'])
  assert.deepEqual(at('2026-12-18T15:00:20-05:00', bad), [])
  assert.deepEqual(at('2026-12-18T15:00:20-05:00', [{ agent: 'sophia', days: ['Fri'], ask: 'Untimed' }]), [])
  assert.equal(chats.listChats().length, count)
})
