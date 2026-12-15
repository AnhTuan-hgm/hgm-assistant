import fs from 'node:fs'
import path from 'node:path'
import { myTasks, torontoDay } from './asana.mjs'
import { FIX_ADD_DIRS, brainForChat, createBrain, fixRunning, getBrain } from './brain.mjs'
import { dailyChatId, getChat, newChatId, saveChat, setDailyChatId, titleFor } from './chats.mjs'
import { startReport } from './daily.mjs'
import { startReview } from './daily-review.mjs'
import { startSync } from './design-sync.mjs'
import { watchEmma } from './emma.mjs'
import { listGroups, moveChat } from './groups.mjs'
import { startLeshan } from './leshan.mjs'
import { pausedUntil } from './pause.mjs'
import { addToQueue, takeQueue } from './queue.mjs'
import { quietPhase } from './quiet.mjs'
import { recentReports, report } from './reports.mjs'
import { restartTick } from './restart.mjs'
import { retitlePass } from './retitle.mjs'
import { LESHAN_UPDATE, TZ, WEEKLY_RUNS, dataPath } from './settings.mjs'
import { isStopped } from './stop.mjs'
import { startWork } from './work.mjs'
import { TIDY_ASK, tidyReport, tidyWorktrees } from './worktrees.mjs'

// The daily loop (docs/specs/daily-loop.md) run by the screen server itself, started from instrumentation.ts
// (AnhTuan, 2026-10-16). Each slot is one brain turn in the Daily chat: one chat, made the first time a slot is due
// and remembered (lib/chats.mjs, dailyChatId), never the chat he happens to have open (AnhTuan, 2026-10-16). LOOP=off in
// the environment disables it.

export const DAILY_TITLE = 'Daily'
// Whose chat the Daily chat is (AnhTuan in Olivia's chat, 2026-12-04: Sophia runs the daily Asana check): each run carries
// her job, her standing yes, the Team channel and the reports since her last run, as a turn in her own chat does (lib/brain.mjs).
const DAILY_AGENT = 'sophia'
const TICK_MS = 20_000
const wall = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

/** Toronto wall clock of `date`, like "Fri 09:00". */
export function torontoMinute(date) {
  const p = Object.fromEntries(wall.formatToParts(date).map((x) => [x.type, x.value]))
  return `${p.weekday} ${p.hour}:${p.minute}`
}

/**
 * The skill due at this instant: weekdays, /morning 09:00, /midday every 30 min 09:30 to 16:30, /eod 17:00. Else null.
 * On the hour 10:00 to 16:00 it is the re-plan (AnhTuan, 2026-10-28), which takes in what came in as /midday does first;
 * not a skill, so no slash (replanAsk).
 */
export function slotAt(date) {
  const [day, hm] = torontoMinute(date).split(' ')
  if (day === 'Sat' || day === 'Sun') return null
  if (hm === '09:00') return '/morning'
  if (hm === '17:00') return '/eod'
  const [h, m] = hm.split(':').map(Number)
  const t = h * 60 + m
  if (m === 0 && t >= 10 * 60 && t <= 16 * 60) return 'replan'
  return (m === 0 || m === 30) && t >= 9 * 60 + 30 && t <= 16 * 60 + 30 ? '/midday' : null
}

/**
 * No run drafts a message (AnhTuan in Olivia's chat, 2026-12-08): his one report a day is Sophia's 10 AM Daily report
 * (reportTick). The skill files still have a standup and drafts to Testing, so every run's ask says the spec wins.
 */
export const NO_DRAFT = 'No Chat draft this run: no standup, no draft to Testing, no team update (docs/specs/daily-loop.md, "Daily report", wins over the skill file).'
export const slotAsk = (slot) => `${slot}\n${NO_DRAFT}`

/** Where his Asana Priority field puts a task: #1 to #9 first, in that order, then High, then everything else. */
export function rankOf(priority) {
  const n = /#\s*([1-9])\b/.exec(priority ?? '')
  if (n) return Number(n[1])
  return /^\s*high\s*$/i.test(priority ?? '') ? 10 : 11
}

/**
 * His open tasks in the order his day is planned (AnhTuan, 2026-10-28): his ranking first, then the due day, overdue
 * first and no date last. Every plan of the day uses it (docs/specs/daily-loop.md, "Plan order"), so none undoes another.
 */
export function planOrder(tasks) {
  const day = (t) => (t.due ? torontoDay(t.due) : '9999-12-31') // no date: last
  return [...tasks].sort((a, b) => rankOf(a.priority) - rankOf(b.priority) || day(a).localeCompare(day(b)))
}

/**
 * The re-plan turn: what to do (the spec holds the steps), then his open tasks in plan order, one per line. Without
 * them (Asana unreadable here) the brain orders them itself.
 */
export const replanAsk = (tasks) =>
  [
    'Hourly re-plan: do what docs/specs/daily-loop.md says under "Re-plan" (read it first).',
    NO_DRAFT,
    tasks
      ? 'His open tasks in plan order, first to take first (gid | Priority | due | name):'
      : 'The screen could not read Asana this time: put his open tasks in plan order yourself.',
    ...planOrder(tasks ?? []).map((t) => `${t.gid} | ${t.priority || '-'} | ${t.due ? torontoDay(t.due) : 'no date'} | ${t.name}`),
  ].join('\n')

/** What a plan rests on: the day, and each open task's ranking and due date. The same key means nothing changed. */
// ponytail: Asana only; a meeting added to his calendar alone waits for the next change in Asana or the next /morning.
export const planKey = (tasks, now) => [torontoDay(now.toISOString()), ...tasks.map((t) => `${t.gid}|${t.priority ?? ''}|${t.due ?? ''}`).sort()].join('\n')

/**
 * The team's own work (lib/work.mjs), around the clock: every 5 minutes in the working day, weekdays 09:00 to 17:00
 * (AnhTuan's Loom, 2026-10-28: "check everybody every 5 minutes"), every 15 otherwise (AnhTuan, 2026-10-28). An agent
 * still at work is skipped, so each takes their next item as soon as they are free.
 */
export function workSlotAt(date) {
  return Number(torontoMinute(date).slice(-2)) % (quietPhase(date) ? 5 : 15) === 0
}

/**
 * The saved Daily chat, Sophia's: one made before 2026-12-04 has no agent, so it gets hers on disk, and a page that opens
 * it after that resumes it as her chat too. Null when there is none. Run at boot (startLoop), before a page can open it.
 */
function ownDaily() {
  const saved = getChat(dailyChatId())
  if (saved && saved.agent !== DAILY_AGENT) saveChat(Object.assign(saved, { agent: DAILY_AGENT }))
  return saved
}

/**
 * The brain on the Daily chat, Sophia's (ownDaily): the live one when a page has that chat open (so the turn shows
 * there), else the saved chat resumed. A deleted Daily chat, or none yet, means a new one of hers, remembered for the
 * next slot.
 */
export function dailyBrain() {
  const saved = ownDaily()
  if (saved) return brainForChat(saved.id) ?? getBrain(createBrain(saved).session)
  const { session, chat } = createBrain(null, DAILY_AGENT)
  const brain = getBrain(session)
  brain.chat.title = DAILY_TITLE
  setDailyChatId(chat)
  return brain
}

/**
 * One tick: start the slot due this minute, once per minute, unless the Daily brain is mid-turn (then that run is
 * skipped, not queued), Sophia is stopped (lib/stop.mjs) or, for /midday and the re-plan, the team is paused
 * (lib/pause.mjs). A re-plan when his tasks are as they were at the last one runs /midday instead; Asana unreadable, it
 * plans anyway and the brain reads Asana. The run shows on her face as "daily loop" and spends none of her daily turn
 * cap (lib/turn-budget.mjs), as when the Daily chat had no agent: 17 runs a weekday would leave her 3. Resolves to a line
 * for the log, or null when nothing was due.
 */
export async function tick(now = new Date(), state = g.__hgmLoop, brainFor = dailyBrain, tasksFor = myTasks) {
  const slot = slotAt(now)
  const minute = Math.floor(now.getTime() / 60_000)
  if (!slot || state.last === minute) return null
  state.last = minute
  if ((slot === '/midday' || slot === 'replan') && pausedUntil(now.getTime())) return `${slot} skipped: the team is paused`
  if (isStopped(DAILY_AGENT)) return `${slot} skipped: Sophia is stopped`
  let what = slot
  let label = slot
  let key = ''
  let tasks
  if (slot === 'replan') {
    // ponytail: the plan's own changes (a slipped due date moved) count as a change, so one extra re-plan may follow.
    tasks = await tasksFor().catch((err) => console.error('[loop] replan could not read Asana:', err.message))
    key = tasks ? planKey(tasks, now) : ''
    if (key && key === state.plan) [what, label] = ['/midday', '/midday (nothing changed since the last plan)']
  }
  const ask = what === 'replan' ? replanAsk(tasks) : slotAsk(what)
  const brain = brainFor()
  if (brain.busy) return `${label} skipped: a turn is in progress`
  brain.ask(ask, { scheduled: true, counted: false, what: what === 'replan' ? 'Hourly re-plan' : what, why: 'daily loop' })
  if (label === 'replan') state.plan = key
  return `${label} started`
}

/**
 * Once a Toronto day, the first tick no code change job is running (one may be in a worktree): the worktrees whose PR is
 * done go (lib/worktrees.mjs, AnhTuan's Loom 2026-10-30), and Sophia gets what went and what stayed as Leo's report, as
 * he keeps this screen. A restart the same day finds that report and does not run it again. Resolves to the report, or
 * null when not due.
 */
export async function tidyTick(now = new Date(), state = g.__hgmLoop, tidy = () => tidyWorktrees(FIX_ADD_DIRS)) {
  const day = torontoDay(now.toISOString())
  if (state.tidy === day || fixRunning()) return null
  state.tidy = day
  if (recentReports(500).some((r) => r.asked === TIDY_ASK && torontoDay(r.at) === day)) return null
  const said = tidyReport(await tidy())
  report({ agent: 'leo', asked: TIDY_ASK, said, limit: 4000 }) // every name, so 4000 not the usual 1500
  return said
}

/**
 * Olivia's daily review (lib/daily-review.mjs, AnhTuan 2026-10-30): weekdays at 16:00, once, in a new chat of hers, unless
 * the team is paused (lib/pause.mjs); skipped, like /midday, not run later. Resolves to a line for the log, or null when
 * not due.
 */
export async function reviewTick(now = new Date(), state = g.__hgmLoop, start = startReview) {
  const [weekday, hm] = torontoMinute(now).split(' ')
  const day = torontoDay(now.toISOString())
  if (hm !== '16:00' || weekday === 'Sat' || weekday === 'Sun' || state.review === day) return null
  state.review = day
  if (pausedUntil(now.getTime())) return "Olivia's daily review skipped: the team is paused"
  if (isStopped('olivia')) return "Olivia's daily review skipped: Olivia is stopped"
  await start(now.getTime())
  return "Olivia's daily review started"
}

/**
 * Emma's Leshan draft (lib/leshan.mjs, AnhTuan 2026-11-04): weekdays at 09:10, once a day, unless the team is paused or
 * Emma is stopped (lib/stop.mjs); skipped, not run later. Her draft is a Send card on his To-do, never sent here. Off
 * while settings.json `leshanUpdate` is false (2026-12-01, Leshan left the Cloudbeds template on 2026-11-18): it returns
 * before anything, so true turns it back on as it was.
 */
// ponytail: the once-a-day mark is in memory, so a restart at 09:10 itself would draft a second one.
export async function leshanTick(now = new Date(), state = g.__hgmLoop, start = startLeshan, on = LESHAN_UPDATE) {
  if (!on) return null
  const [weekday, hm] = torontoMinute(now).split(' ')
  const day = torontoDay(now.toISOString())
  if (weekday === 'Sat' || weekday === 'Sun' || hm !== '09:10' || state.leshan === day) return null
  state.leshan = day
  if (pausedUntil(now.getTime())) return 'Leshan update skipped: the team is paused'
  if (isStopped('emma')) return 'Leshan update skipped: Emma is stopped'
  await start(now.getTime())
  return 'Leshan update started'
}

/**
 * Sophia's Daily report (lib/daily.mjs, AnhTuan in Olivia's chat, 2026-12-08: "Sophia thi hang sang 10hAM write report to
 * group 1 lan, doi a duyet"): on weekdays the first tick from 10:00 to before 17:00 Toronto writes his daily update once,
 * as a Send card in a new chat of hers, so one the screen was off for at 10:00 still comes that day. An update kept for
 * today (startReport) means it is never written twice, a restart included; this mark only stops a failed one being tried
 * again every tick (his Refresh tries it again). While the team is paused or Sophia is stopped it waits, unmarked.
 * A line for the log, or null.
 */
export function reportTick(now = new Date(), state = g.__hgmLoop, start = startReport) {
  const [weekday, hm] = torontoMinute(now).split(' ')
  const day = torontoDay(now.toISOString())
  if (weekday === 'Sat' || weekday === 'Sun' || hm < '10:00' || hm >= '17:00' || state.report === day) return null
  if (pausedUntil(now.getTime()) || isStopped('sophia')) return null
  state.report = day
  return start(now.getTime())
}

// The day each weekly run last went on a To-do list, { "<agent> <ask>": "2026-12-14" }: on disk, so a restart keeps it.
const weeklyFile = () => dataPath('weekly-runs.json')

function weeklyMarks() {
  try {
    return JSON.parse(fs.readFileSync(weeklyFile(), 'utf8')) ?? {}
  } catch {
    return {}
  }
}

function keepWeekly(marks) {
  fs.mkdirSync(path.dirname(weeklyFile()), { recursive: true, mode: 0o700 })
  const tmp = `${weeklyFile()}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(marks), { mode: 0o600 })
  fs.renameSync(tmp, weeklyFile())
}

const minutes = (hm) => {
  const [h, m] = String(hm).split(':').map(Number)
  return h * 60 + m
}

/**
 * His weekly runs (settings.json `weeklyRuns`; AnhTuan in Olivia's chat, 2026-12-09: "Sophia ơi, hàng thứ Hai, thứ Sáu hàng
 * tuần, run this: /buildparter:improve-system"): on a listed day the first tick at or after its time, Toronto, puts the ask
 * on that agent's To-do list (lib/queue.mjs) as an item scheduled for that minute, so it goes as "scheduled by you" once
 * they are free, waits while the team is paused or they are stopped, and comes back if it fails, as his own Schedule
 * does; a screen that was off at that time still does it that day. It runs in a new chat of theirs titled with the ask,
 * in the AI group: with no chat the item would take their latest, for Sophia often the Daily chat, where a long turn
 * skips the daily loop's next slot. Once a day each, a restart included: the day's mark is on disk, written before the
 * item goes on, so one that fails is logged once, not tried every tick. Lines for the log.
 */
export function weeklyTick(now = new Date(), runs = WEEKLY_RUNS) {
  const [weekday, hm] = torontoMinute(now).split(' ')
  const day = torontoDay(now.toISOString())
  const lines = []
  for (const { agent, days, at, ask } of runs) {
    if (!days?.includes(weekday) || !(minutes(hm) >= minutes(at))) continue // an `at` that is no time never runs
    const key = `${agent} ${ask}`
    const marks = weeklyMarks()
    if (marks[key] === day) continue
    keepWeekly({ ...marks, [key]: day })
    try {
      const chat = { id: newChatId(), title: titleFor(ask), agent, createdAt: now.toISOString(), updatedAt: now.toISOString(), claudeSessionId: '', turns: [] }
      addToQueue(agent, { text: ask, chat: chat.id, when: chat.createdAt }, now.getTime()) // throws before the chat is saved
      saveChat(chat)
      const ai = listGroups().find((x) => /\bai\b/i.test(x.name.replace(/_/g, ' '))) // the AI group, as lib/daily.mjs finds it
      if (ai) moveChat(chat.id, ai.id)
      lines.push(`${agent}: "${ask}" is on their To-do list`)
    } catch (err) {
      lines.push(`${agent}: "${ask}" did not go on their To-do list: ${err.message}`)
    }
  }
  return lines
}

/**
 * The Design room's sync (lib/design-sync.mjs, AnhTuan 2026-11-02): every 15 minutes of the working day, weekdays 09:00
 * to 17:00, once a slot. A line for the log, or null when not due.
 */
export function syncTick(now = new Date(), state = g.__hgmLoop, start = startSync) {
  const minute = Math.floor(now.getTime() / 60_000)
  if (!quietPhase(now) || Number(torontoMinute(now).slice(-2)) % 15 !== 0 || state.sync === minute) return null
  state.sync = minute
  return `design sync ${start(now.getTime())}`
}

/**
 * Chats name themselves from what is in them (lib/retitle.mjs, AnhTuan's Loom, 2026-12-15): a pass at most every 10
 * minutes, day and night; one due while the last still runs is skipped (retitlePass). Lines for the log.
 */
export async function retitleTick(now = new Date(), state = g.__hgmLoop, start = retitlePass) {
  if (now.getTime() - (state.retitle ?? 0) < 10 * 60_000) return []
  state.retitle = now.getTime()
  return start(now.getTime())
}

// One loop per Node process; survives Next dev hot reloads via globalThis.
const g = globalThis
g.__hgmLoop ??= { last: 0, work: 0, plan: '', tidy: '', review: '', leshan: '', report: '', sync: 0, retitle: 0, held: false, timer: null }

const LOOP_JOBS = { restartTick, tick, weeklyTick, takeQueue, startWork, watchEmma, tidyTick, reviewTick, leshanTick, reportTick, syncTick, retitleTick }

/**
 * One tick of the loop, every 20 seconds. A hub change with server code, pulled live, restarts the screen first, once
 * nothing runs (lib/restart.mjs): this loop keeps the code it started with, so until then the change does not run. While
 * that restart waits (a package change aside, whose restart is his), the team starts no work of its own: no work slot
 * (startWork), no Chat check of Emma's (watchEmma), no Design sync (syncTick), no chat naming (retitleTick), so the
 * turns running end and the restart comes within minutes (Olivia's daily review, 2026-12-01: #318, #320, #321 and #322
 * went live 3:15 to 3:37 PM, but the last restart was #317's at 2:01 PM, as the loop kept starting turns). The daily
 * loop's slots, his weekly runs, his Queue, the daily review, the Leshan draft, Sophia's Daily report and the tidy still
 * run, as do his own chats and taps.
 */
export function loopTick(now = new Date(), state = g.__hgmLoop, jobs = LOOP_JOBS) {
  const { restartTick, tick, weeklyTick, takeQueue, startWork, watchEmma, tidyTick, reviewTick, leshanTick, reportTick, syncTick, retitleTick } = jobs
  const waits = restartTick()
  if (waits === 'restarting') return
  if (waits && !state.held) console.log(`[loop] ${torontoMinute(now)} the team starts no work, Chat check or Design sync until the screen restarts`)
  state.held = Boolean(waits)
  tick()
    .then((did) => did && console.log(`[loop] ${torontoMinute(new Date())} ${did}`))
    .catch((err) => console.error('[loop]', err))
  // His weekly runs go on their agent's To-do list on their days (settings.json weeklyRuns), before the lists are looked at.
  try {
    const lines = weeklyTick()
    if (lines.length) console.log(`[weekly] ${torontoMinute(new Date())} ${lines.join('; ')}`)
  } catch (err) {
    console.error('[weekly]', err.message)
  }
  // What he queued for an agent goes first, as soon as they are free (lib/queue.mjs), so every tick.
  try {
    const queued = takeQueue()
    if (queued.length) console.log(`[queue] ${torontoMinute(new Date())} ${queued.join('; ')}`)
  } catch (err) {
    console.error('[queue]', err.message)
  }
  // Leo, Lucas and Emma each take the next thing on their own to-do when free (lib/work.mjs), day and night.
  const minute = Math.floor(now.getTime() / 60_000)
  if (!waits && workSlotAt(now) && state.work !== minute) {
    state.work = minute
    startWork()
      .then((lines) => lines.length && console.log(`[work] ${torontoMinute(now)} ${lines.join('; ')}`))
      .catch((err) => console.error('[work]', err.message))
  }
  // Emma watches Chat every day, all day (lib/emma.mjs); she throttles herself to one look every 15 minutes.
  if (!waits)
    watchEmma()
      .then((did) => did === 'reading' && console.log(`[emma] ${torontoMinute(new Date())} reading new messages`))
      .catch((err) => console.error('[emma]', err.message))
  // Finished worktrees go once a day (lib/worktrees.mjs).
  tidyTick()
    .then((said) => said && console.log(`[tidy] ${torontoMinute(new Date())} ${said.split('\n')[0]}`))
    .catch((err) => console.error('[tidy]', err.message))
  // Olivia reviews the team's day at 16:00 on weekdays (lib/daily-review.mjs).
  reviewTick()
    .then((did) => did && console.log(`[review] ${torontoMinute(new Date())} ${did}`))
    .catch((err) => console.error('[review]', err.message))
  // Emma drafts Leshan's Cloudbeds update at 09:10 on weekdays (lib/leshan.mjs) when settings.json leshanUpdate is
  // true, off since 2026-12-01; the draft waits on his Send.
  leshanTick()
    .then((did) => did && console.log(`[leshan] ${torontoMinute(new Date())} ${did}`))
    .catch((err) => console.error('[leshan]', err.message))
  // Sophia writes his daily update once on weekdays from 10:00 (lib/daily.mjs); the card waits on his Send.
  try {
    const did = reportTick()
    if (did) console.log(`[report] ${torontoMinute(new Date())} ${did}`)
  } catch (err) {
    console.error('[report]', err.message)
  }
  // Cooper, Lucy and Noah sync in the Design room every 15 minutes of the working day when the design work moved (lib/design-sync.mjs).
  if (waits) return
  try {
    const did = syncTick()
    if (did) console.log(`[design] ${torontoMinute(new Date())} ${did}`)
  } catch (err) {
    console.error('[design]', err.message)
  }
  // Quiet chats the screen named take a name from what is in them, a pass at most every 10 minutes (lib/retitle.mjs).
  retitleTick()
    .then((lines) => lines.length && console.log(`[retitle] ${torontoMinute(new Date())} ${lines.join('; ')}`))
    .catch((err) => console.error('[retitle]', err.message))
}

export function startLoop() {
  if (process.env.LOOP === 'off') {
    console.log('[loop] off (LOOP=off)')
    return
  }
  if (g.__hgmLoop.timer) return
  try {
    ownDaily() // before a page can open the Daily chat, so its claude starts as Sophia's
  } catch (err) {
    console.error('[loop] could not make the Daily chat Sophia\'s:', err.message)
  }
  g.__hgmLoop.timer = setInterval(() => loopTick(), TICK_MS)
  g.__hgmLoop.timer.unref()
  console.log(
    `[loop] on: weekdays ${TZ}, /morning 09:00, Sophia's Daily report 10:00, /midday every 30 min 09:30 to 16:30 with the re-plan on the hour 10:00 to 16:00, the Design sync every 15 min 09:00 to 17:00, Olivia's daily review 16:00, /eod 17:00; the team works its to-do around the clock, checked every 5 min 09:00 to 17:00 on weekdays, every 15 min otherwise; Emma checks Chat every 15 min`,
  )
}
