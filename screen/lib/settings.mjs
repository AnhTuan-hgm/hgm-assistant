import S from '../settings.json' with { type: 'json' }

/**
 * AnhTuan's own values for the screen, kept in one file, screen/settings.json, and read only here (AnhTuan, 2026-11-04).
 * Change a value there, not in the code. The agents stay in lib/agents.mjs. No Node import at the top: lib/agents.mjs
 * reads this and the page imports that file.
 */

/** His time zone: every wall clock, day and "at 3:05 PM" the screen shows or schedules by. */
export const TZ = S.timeZone
/** The hub's own repo: pulled into the live checkout after Push live (lib/push.mjs), first in the Review list. */
export const HUB_REPO = S.hubRepo
/** Repos besides the hub with no booking or money flow: no booking check on Push live, simple cards run on their own. */
export const NO_MONEY_FLOW = S.noMoneyFlow
/** The team calendars shown beside his on the Calendar page. */
export const TEAM_CALENDARS = S.teamCalendars
/**
 * His direct message with the Jarvis bot, where portal requests are assigned to him and quiet tickets are nudged. It sits
 * in none of his Chat sections, so Emma watches it as a team space of its own (AnhTuan's Loom, 2026-10-28).
 */
export const JARVIS = S.jarvisSpace
/** The Asana project the client portal's requests land in. */
export const PORTAL_PROJECT = S.portalAsanaProject

/**
 * A file or folder in his data folder (`dataDir`, a leading ~ his home), worked out at each call so a scratch HOME
 * (scripts/check-server.mjs) counts. Server only: node:os and node:path come at call time, so the page never loads them.
 */
export function dataPath(...parts) {
  const { homedir } = process.getBuiltinModule('node:os')
  const { join } = process.getBuiltinModule('node:path')
  return join(S.dataDir.replace(/^~(?=\/|$)/, homedir()), ...parts)
}
