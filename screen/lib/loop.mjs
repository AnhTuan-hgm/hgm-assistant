import { brainForChat, createBrain, getBrain } from './brain.mjs'
import { dailyChatId, getChat, setDailyChatId } from './chats.mjs'
import { watchEmma } from './emma.mjs'
import { pausedUntil } from './pause.mjs'
import { quietPhase } from './quiet.mjs'
import { startWork } from './work.mjs'

// The daily loop (docs/specs/daily-loop.md) run by the screen server itself, started from instrumentation.ts
// (AnhTuan, 2026-10-16). Each slot is one brain turn in the Daily chat: one chat, made the first time a slot is due
// and remembered (lib/chats.mjs, dailyChatId), never the chat he happens to have open (AnhTuan, 2026-10-16). LOOP=off in
// the environment disables it.

export const TZ = 'America/Toronto'
export const DAILY_TITLE = 'Daily'
const TICK_MS = 20_000
const wall = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

/** Toronto wall clock of `date`, like "Fri 09:00". */
export function torontoMinute(date) {
  const p = Object.fromEntries(wall.formatToParts(date).map((x) => [x.type, x.value]))
  return `${p.weekday} ${p.hour}:${p.minute}`
}

/** The skill due at this instant: weekdays, /morning 09:00, /midday every 30 min 09:30 to 16:30, /eod 17:00. Else null. */
export function slotAt(date) {
  const [day, hm] = torontoMinute(date).split(' ')
  if (day === 'Sat' || day === 'Sun') return null
  if (hm === '09:00') return '/morning'
  if (hm === '17:00') return '/eod'
  const [h, m] = hm.split(':').map(Number)
  const t = h * 60 + m
  return (m === 0 || m === 30) && t >= 9 * 60 + 30 && t <= 16 * 60 + 30 ? '/midday' : null
}

/**
 * The team's own work (lib/work.mjs), around the clock: every 5 minutes in the working day, weekdays 09:00 to 17:00
 * (AnhTuan's Loom, 2026-10-28: "check everybody every 5 minutes"), every 15 otherwise (AnhTuan, 2026-10-28). An agent
 * still at work is skipped, so each takes their next item as soon as they are free.
 */
export function workSlotAt(date) {
  return Number(torontoMinute(date).slice(-2)) % (quietPhase(date) ? 5 : 15) === 0
}

/**
 * The brain on the Daily chat: the live one when a page has that chat open (so the turn shows there), else the saved
 * chat resumed. A deleted Daily chat, or none yet, means a new one, remembered for the next slot.
 */
export function dailyBrain() {
  const saved = getChat(dailyChatId())
  if (saved) return brainForChat(saved.id) ?? getBrain(createBrain(saved).session)
  const { session, chat } = createBrain()
  const brain = getBrain(session)
  brain.chat.title = DAILY_TITLE
  setDailyChatId(chat)
  return brain
}

/**
 * One tick: start the slot due this minute, once per minute, unless the Daily brain is mid-turn (then that run is
 * skipped, not queued) or, for /midday, the team is paused (lib/pause.mjs). Returns a line for the log, or null when
 * nothing was due.
 */
export function tick(now = new Date(), state = g.__hgmLoop, brainFor = dailyBrain) {
  const slot = slotAt(now)
  const minute = Math.floor(now.getTime() / 60_000)
  if (!slot || state.last === minute) return null
  state.last = minute
  if (slot === '/midday' && pausedUntil(now.getTime())) return `${slot} skipped: the team is paused`
  const brain = brainFor()
  if (brain.busy) return `${slot} skipped: a turn is in progress`
  brain.ask(slot, { scheduled: true })
  return `${slot} started`
}

// One loop per Node process; survives Next dev hot reloads via globalThis.
const g = globalThis
g.__hgmLoop ??= { last: 0, work: 0, timer: null }

export function startLoop() {
  if (process.env.LOOP === 'off') {
    console.log('[loop] off (LOOP=off)')
    return
  }
  if (g.__hgmLoop.timer) return
  g.__hgmLoop.timer = setInterval(() => {
    try {
      const did = tick()
      if (did) console.log(`[loop] ${torontoMinute(new Date())} ${did}`)
    } catch (err) {
      console.error('[loop]', err)
    }
    // Leo, Lucas and Emma each take the next thing on their own to-do when free (lib/work.mjs), day and night.
    const now = new Date()
    const minute = Math.floor(now.getTime() / 60_000)
    if (workSlotAt(now) && g.__hgmLoop.work !== minute) {
      g.__hgmLoop.work = minute
      startWork()
        .then((lines) => lines.length && console.log(`[work] ${torontoMinute(now)} ${lines.join('; ')}`))
        .catch((err) => console.error('[work]', err.message))
    }
    // Emma watches Chat every day, all day (lib/emma.mjs); she throttles herself to one look every 5 minutes.
    watchEmma()
      .then((did) => did === 'reading' && console.log(`[emma] ${torontoMinute(new Date())} reading new messages`))
      .catch((err) => console.error('[emma]', err.message))
  }, TICK_MS)
  g.__hgmLoop.timer.unref()
  console.log(
    `[loop] on: weekdays ${TZ}, /morning 09:00, /midday every 30 min 09:30 to 16:30, /eod 17:00; the team works its to-do around the clock, checked every 5 min 09:00 to 17:00 on weekdays, every 15 min otherwise; Emma checks Chat every 5 min`,
  )
}
