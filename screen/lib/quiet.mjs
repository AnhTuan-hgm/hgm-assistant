import { TZ } from './settings.mjs'

/**
 * The AI team's working day, weekdays 09:00 to 17:00 Toronto: the team's own work every 5 minutes and Lucas's research
 * (lib/loop.mjs, lib/work.mjs) and the Design sync (lib/loop.mjs) run in it. Day and night the team is quiet (AnhTuan's
 * ask to Olivia, 2026-10-28: the whole team talking at him at once was too much): nothing is said unasked, so Sophia's
 * "just finished" card stays on the page without her voice, and a turn the team or the loop starts on its own shows its
 * reply without speaking it. The 25-minute focus and 5-minute break inside the day, with Sophia's "Break." and "Back to
 * work", are gone (AnhTuan to Olivia, 2026-11-13: "remove 25' work then 5' break"). Plain JS with no Node imports: the
 * server and the pages both use it.
 */
const wall = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', hour: '2-digit', hourCycle: 'h23' })

/** True on a weekday from 09:00 to 17:00 Toronto. */
export function quietPhase(date) {
  const p = Object.fromEntries(wall.formatToParts(date).map((x) => [x.type, x.value]))
  const h = Number(p.hour)
  return p.weekday !== 'Sat' && p.weekday !== 'Sun' && h >= 9 && h < 17
}
