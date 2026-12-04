import { agentOf } from './agents.mjs'
import { post } from './channel.mjs'

/**
 * The screen restarts itself after a hub change goes live (Olivia's daily review, 2026-11-25: #284 merged Wed 2:19 PM,
 * but the screen had last started Tue 1:41 PM, and the loop keeps the code it started with, so the 12-hour hold was not
 * running and Lucas, Luke and Emma stayed held). pullHub (lib/push.mjs) hands over the files its pull changed: app pages,
 * components, public files and Markdown show on reload; any other file under screen/ is server code, and a restart is
 * owed, kept in memory, which the loop's tick (lib/loop.mjs) carries out once nothing runs. A change to screen/package.json
 * or its lock restarts nothing, as the server would come back without the packages it needs: npm install and a restart
 * are his, and until then nothing restarts on its own. All on globalThis, so it outlives Next dev's hot reloads.
 */
const kept = (globalThis.__hgmRestart ??= { owed: [], npm: false, running: 0, why: '' })

const NPM = /^screen\/package(-lock)?\.json$/
// ponytail: paths, not imports. A lib file only pages use counts as server code too, as the loop, the chats' brains and
// their timers keep the code they started with; a restart too many costs a few seconds, one too few runs old code all week.
const PAGE = /^screen\/(app\/(?!api\/)|components\/|public\/)|\.md$/i

/** What a pull that changed these files (paths from the repo's root) needs: 'npm', 'server', or '' when a reload shows it. */
export function changeKind(files) {
  if (files.some((f) => NPM.test(f))) return 'npm'
  return files.some((f) => f.startsWith('screen/') && !PAGE.test(f)) ? 'server' : ''
}

/** pullHub's line for a pull that changed `files`, for the PR `pr` (a link, or ''), with a restart marked owed when it is. */
export function pulled(files, pr = '', state = kept) {
  const kind = changeKind(files)
  if (kind === 'npm') state.npm = true
  if (state.npm) return 'Pulled into the live screen: screen/package.json or its lock changed since the screen started, so npm install in screen/ and a restart are owed; nothing restarts on its own.'
  if (!kind) return 'Pulled into the live screen: no server code changed, so nothing restarts; page changes show on reload.'
  if (!state.owed.includes(pr)) state.owed.push(pr)
  return 'Pulled into the live screen: server code changed, so the screen restarts itself once no agent, job or call is running.'
}

/** A Run step or command card he tapped (app/api/run-step, app/api/run-command), counted while it runs so no restart cuts it. */
export async function inFlight(job, state = kept) {
  state.running += 1
  try {
    return await job()
  } finally {
    state.running -= 1
  }
}

// The one-shot claudes that keep their run on globalThis as `running`, each null once it ends.
const ONE_SHOTS = [
  ['__hgmAlready', "Sophia's already-done check"],
  ['__hgmDaily', "Sophia's daily update"],
  ['__hgmEmma', "Emma's Chat check"],
  ['__hgmIdeas', "Olivia's portal ideas"],
  ['__hgmPriorities', "Sophia's to-do order"],
  ['__hgmRefresh', "an agent's Refresh"], // lib/refresh.mjs: `running` counts the runs
  ['__hgmSummary', 'the Summary'],
]

/**
 * Why a restart must wait now, or '' when nothing runs: a chat mid-turn (every agent busyAgents names, and the Daily chat,
 * which has none), a code change job or handoff (fixRunning), a message held for a reply, a Run step or command card, a
 * pre-approved Push live, a one-shot claude, or an agent in a Google Meet. `g` is globalThis, where each keeps its state.
 */
export function restartHolds(g = globalThis) {
  for (const b of g.__hgmBrains?.values() ?? []) {
    const who = agentOf(b.speaking ?? b.chat?.agent)?.name ?? 'a chat'
    if (b.job) return `${b.fixBy ?? who}'s ${b.fixBy ? 'code change job' : 'handoff'} is running`
    if (b.busy) return `${who} is at work`
    if (b.waiting || b.later?.length || b.held?.length) return `a message waits for ${who}'s reply`
  }
  if (g.__hgmRestart?.running) return 'a Run step or command card is running'
  if (g.__hgmPushing?.size) return 'a pre-approved Push live is running' // lib/brain.mjs pushWhenDone
  for (const [key, what] of ONE_SHOTS) if (g[key]?.running) return `${what} is running`
  if (g.__hgmMeetBot?.bot?.child) return `${agentOf(g.__hgmMeetBot.bot.agent)?.name ?? 'An agent'} is in a Google Meet`
  if (g.__hgmCall?.proc) return `${agentOf(g.__hgmCall.agent)?.name ?? 'An agent'} is on a call with him` // lib/call.mjs
  return ''
}

/**
 * Restart now: a Team channel line naming the PRs, every chat's claude stopped, then an exit. In next dev 16.4.6 the server
 * is a worker its CLI forked, which starts it again on exit code 77 (RESTART_EXIT_CODE, next/dist/server/lib/utils.js;
 * next/dist/cli/next-dev.js), on the same port, so a screen started by hand comes back too; Next tells its worker the way
 * this does (start-server.js). Any other server exits, and launchd's com.hgm.screen (KeepAlive, scripts/login-services.sh)
 * starts it again.
 */
export function restartNow(prs, exit = (code) => process.exit(code)) {
  const links = prs.filter(Boolean)
  const names = links.map((url) => `#${url.split('/').pop()}`).join(' and ') || 'the hub change pulled live'
  post({ agent: 'olivia', text: `The screen is restarting itself to run the server code of ${names}, as nothing is running now.`, link: links.at(-1) ?? '' })
  for (const brain of globalThis.__hgmBrains?.values() ?? []) brain.close()
  exit(process.env.NEXT_PRIVATE_WORKER && process.send ? 77 : 0)
}

/**
 * The loop's look (every tick): with a restart owed and no packages to install, restart once nothing runs; else the line
 * for why it waits, logged once each time it changes. '' when nothing is owed.
 */
export function restartTick({ state = kept, holds = restartHolds, restart = restartNow } = {}) {
  if (!state.owed.length || state.npm) return ''
  const why = holds()
  if (why && why !== state.why) console.log(`[restart] owed for ${state.owed.join(', ') || 'a hub change'}; waits: ${why}`)
  state.why = why
  if (!why) restart(state.owed)
  return why || 'restarting'
}
