import fs from 'node:fs'
import path from 'node:path'
import { dataPath } from './settings.mjs'

/**
 * Pause team (AnhTuan, 2026-10-28): an hour from his press (on the AI page until 2026-11-05, then in the tab row until his
 * Loom of 2026-12-02 took the button off; nothing in the screen starts one now) in which the
 * team's own work (lib/work.mjs), Emma's Chat checks (lib/emma.mjs) and the /midday runs (lib/loop.mjs) skip their
 * turns, and no agent is heard (app/api/tts). Kept on disk, so a server restart keeps it; Resume ends it early.
 */
const file = () => process.env.PAUSE_FILE ?? dataPath('pause.json')
export const PAUSE_MS = 3600_000

/** When the pause ends, an ISO time; '' when the team is not paused. */
export function pausedUntil(now = Date.now()) {
  try {
    const { until } = JSON.parse(fs.readFileSync(file(), 'utf8'))
    return Date.parse(until) > now ? until : ''
  } catch {
    return ''
  }
}

/** Pause for `ms` from now (Pause again starts the hour over); 0 is Resume. Temp file then rename, like work.mjs. */
export function pauseTeam(ms = PAUSE_MS, now = Date.now()) {
  fs.mkdirSync(path.dirname(file()), { recursive: true })
  const tmp = `${file()}.tmp`
  fs.writeFileSync(tmp, JSON.stringify({ until: new Date(now + ms).toISOString() }))
  fs.renameSync(tmp, file())
  return pausedUntil(now)
}
