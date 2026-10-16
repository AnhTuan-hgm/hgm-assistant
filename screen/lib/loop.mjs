import { attachedBrain, createBrain, getBrain } from './brain.mjs'

// The daily loop (docs/specs/daily-loop.md) run by the screen server itself, started from instrumentation.ts
// (AnhTuan, 2026-10-16). Each slot is one brain turn in the chat he has open, a new chat when no page is open, so the
// reply and its chat-send card show up where he is looking. LOOP=off in the environment disables it.

export const TZ = 'America/Toronto'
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

/** The brain to ask: the one a page is watching, else a new chat that lands in Recents after its reply. */
function currentBrain() {
  return attachedBrain() ?? getBrain(createBrain().session)
}

/**
 * One tick: start the slot due this minute, once per minute, unless the current brain is mid-turn (then that run is
 * skipped, not queued). Returns a line for the log, or null when nothing was due.
 */
export function tick(now = new Date(), state = g.__hgmLoop, brainFor = currentBrain) {
  const slot = slotAt(now)
  const minute = Math.floor(now.getTime() / 60_000)
  if (!slot || state.last === minute) return null
  state.last = minute
  const brain = brainFor()
  if (brain.busy) return `${slot} skipped: a turn is in progress`
  brain.ask(slot, { scheduled: true })
  return `${slot} started`
}

// One loop per Node process; survives Next dev hot reloads via globalThis.
const g = globalThis
g.__hgmLoop ??= { last: 0, timer: null }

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
  }, TICK_MS)
  g.__hgmLoop.timer.unref()
  console.log(`[loop] on: weekdays ${TZ}, /morning 09:00, /midday every 30 min 09:30 to 16:30, /eod 17:00`)
}
