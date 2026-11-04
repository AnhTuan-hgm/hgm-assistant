import { TZ } from './settings.mjs'

/**
 * The AI team's quiet cycle (AnhTuan's ask to Olivia, 2026-10-28: the whole team talking at him at once was too much):
 * weekdays 09:00 to 17:00 Toronto, :00-:25 and :30-:55 are focus and :25-:30 and :55-:00 a break. In both, nothing is
 * said unasked: Sophia's "just finished" card stays on the page without her voice, and a turn the team starts on its own
 * (lib/loop.mjs, lib/work.mjs) shows its reply without speaking it. Sophia alone says "Break." when a break starts and
 * "Back to work" with what waits for his tap when focus starts (components/agent-orbit.tsx). After hours the team keeps
 * working (lib/work.mjs) and stays as quiet, without the two lines (AnhTuan, 2026-10-28), so neither her card nor an
 * unasked turn is ever said. Plain JS with no Node imports: the server and the pages both use it.
 */
const wall = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const HALF_HOUR = 1800_000

/** 'focus' or 'break' on a weekday from 09:00 to 17:00 Toronto, else ''. */
export function quietPhase(date) {
  const p = Object.fromEntries(wall.formatToParts(date).map((x) => [x.type, x.value]))
  const h = Number(p.hour)
  if (p.weekday === 'Sat' || p.weekday === 'Sun' || h < 9 || h >= 17) return ''
  return Number(p.minute) % 30 >= 25 ? 'break' : 'focus'
}

/**
 * Sophia's line due now: 'back' in the first 5 minutes of a focus, 'break' through a break, else null. `key` is the
 * half hour it belongs to (Toronto's offset is whole hours, so UTC half hours are its half hours), so each is said once.
 */
export function cueAt(date) {
  const phase = quietPhase(date)
  const into = date.getTime() % HALF_HOUR
  if (phase === 'break') return { kind: 'break', key: `break:${Math.floor(date.getTime() / HALF_HOUR)}` }
  if (phase === 'focus' && into < 5 * 60_000) return { kind: 'back', key: `back:${Math.floor(date.getTime() / HALF_HOUR)}` }
  return null
}

/** What Sophia says for a cue: "Break.", or "Back to work" with the three oldest cards waiting for his Run or Send. */
export function cueText(kind, cards = []) {
  if (kind === 'break') return 'Break.'
  const oldest = [...cards].sort((a, b) => a.at.localeCompare(b.at)).slice(0, 3)
  const rest = cards.length - oldest.length
  return [
    'Back to work.',
    ...oldest.map((c) => `${c.name}: ${c.text}.`),
    ...(rest ? [`${rest} more ${rest === 1 ? 'is' : 'are'} on your to-do.`] : []),
  ].join(' ')
}
