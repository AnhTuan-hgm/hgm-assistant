import S from '../settings.json' with { type: 'json' }

/**
 * AnhTuan's own values for the screen, kept in one file, screen/settings.json, and read only here (AnhTuan, 2026-11-04).
 * Change a value there, not in the code. No Node import at the top: lib/agents.mjs reads this and the page imports that
 * file.
 */

/** His time zone: every wall clock, day and "at 3:05 PM" the screen shows or schedules by. */
export const TZ = S.timeZone
/** The hub's own repo: pulled into the live checkout after Push live (lib/push.mjs), first in the Review list. */
export const HUB_REPO = S.hubRepo
/** Repos besides the hub with no booking or money flow: no booking check on Push live, simple cards run on their own. */
export const NO_MONEY_FLOW = S.noMoneyFlow
/**
 * Repos whose code changes go live on their own (AnhTuan in Olivia's chat, 2026-12-14: "any thing update related to
 * hiddengem.media just push live"): every /fix job for one is pre-approved as it starts (lib/brain.mjs #startFix).
 */
export const AUTO_PUSH_LIVE = (S.autoPushLive ?? []).map((r) => r.toLowerCase())
/** Repo names (after the owner) no developer's Websites count on the AI page (AnhTuan in Lucas's chat, 2026-11-11). */
export const HIDDEN_SITES = (S.hiddenSites ?? []).map((r) => r.toLowerCase())
/** The team calendars shown beside his on the Calendar page. */
export const TEAM_CALENDARS = S.teamCalendars
/**
 * His direct message with the Jarvis bot, where portal requests are assigned to him and quiet tickets are nudged. It sits
 * in none of his Chat sections, so Emma watches it as a team space of its own (AnhTuan's Loom, 2026-10-28).
 */
export const JARVIS = S.jarvisSpace
/** The Asana project the client portal's requests land in. */
export const PORTAL_PROJECT = S.portalAsanaProject
/** The Google Meet bot's Chrome shows a window, placed off-screen, instead of none (scripts/meet-bot.mjs). */
export const MEET_HEADED = Boolean(S.meetBot?.headed)
/**
 * Emma's 09:10 weekday Leshan draft (lib/leshan.mjs) runs only when this is true (lib/loop.mjs leshanTick). Off since
 * 2026-12-01: Leshan left the Cloudbeds template on 2026-11-18 (Asana task 1220207457804838).
 */
export const LESHAN_UPDATE = S.leshanUpdate === true
/**
 * What an agent runs every week (lib/loop.mjs weeklyTick; AnhTuan in Olivia's chat, 2026-12-09): `{ agent, days, at, ask }`,
 * days as Mon to Sun and `at` a Toronto "HH:MM". On those days from that time the ask goes on the agent's To-do list.
 */
export const WEEKLY_RUNS = S.weeklyRuns ?? []
/** The agents he can call by voice from their screen (lib/call.mjs; AnhTuan, 2026-12-04: Lucas and Sophia first). */
export const CALL_AGENTS = S.callAgents ?? []
/**
 * The Claude accounts the team can run on, picked in the tab row (lib/account.mjs; AnhTuan in Olivia's chat,
 * 2026-11-24): the first is this Mac's own login, each other one names the Keychain service that holds its token.
 */
export const CLAUDE_ACCOUNTS = S.claudeAccounts ?? []

/**
 * His AI team (job 2 after #205, AnhTuan 2026-11-04), as settings.json `agents` has them, with the field names of
 * Gillian's team file (hgmwebteam/Gillian---Ai-Team): `reportsTo` an agent id, '' for AnhTuan, and `job` the lines of the
 * job description. A `${key}` in a job line is that setting, filled in here (`${timeZone}`, `${portalAsanaProject}`).
 * `links`, `{ name, url }` with an https URL only, are the links on their Links tab the registry does not give (AnhTuan
 * in Olivia's chat, 2026-12-01: "Links tab holding like: Supabase link, Content Studio link"), a `${key}` filled the same
 * way; [] for an agent with none. lib/agents.mjs turns them into AGENTS.
 */
const fill = (line) => line.replace(/\$\{(\w+)\}/g, (m, key) => (typeof S[key] === 'string' ? S[key] : m))
export const TEAM_AGENTS = S.agents.map((a) => ({ ...a, job: a.job.map(fill), links: (a.links ?? []).map((l) => ({ ...l, url: fill(l.url) })) }))

/**
 * A file or folder in his data folder (`dataDir`, a leading ~ his home), worked out at each call so a scratch HOME
 * (scripts/check-server.mjs) counts. Server only: node:os and node:path come at call time, so the page never loads them.
 */
export function dataPath(...parts) {
  const { homedir } = process.getBuiltinModule('node:os')
  const { join } = process.getBuiltinModule('node:path')
  return join(S.dataDir.replace(/^~(?=\/|$)/, homedir()), ...parts)
}
