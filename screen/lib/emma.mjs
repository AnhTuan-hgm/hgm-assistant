import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { CLAUDE_BIN, HUB_ROOT, askOnceArgs, chatSpaces, claudeEnv } from './brain.mjs'
import { spaceActivity } from './gchat.mjs'
import { DEVELOPERS, JARVIS, agentOf, emmaKey, emmaLine } from './agents.mjs'
import { dismiss, dismissedKeys, handled } from './dismissed.mjs'
import { pausedUntil } from './pause.mjs'
import { report } from './reports.mjs'
import { dataPath } from './settings.mjs'
import { noRepoClients } from './sites.mjs'
import { isStopped } from './stop.mjs'

/**
 * Emma at work all the time (AnhTuan, 2026-10-27: "Ema should work all the time", after a FLOHOM message sat in a client
 * space and her to-do stayed empty). Every 15 minutes the screen server asks Chat, in one call, whether any client or team
 * space moved; when one did, a one-shot Emma reads the spaces active in the last 3 days and lists what still needs
 * someone. That list is her to-do on the AI page. She only reads and lists: a reply is a draft in her chat, sent by his tap.
 */
const file = () => process.env.EMMA_FILE ?? dataPath('emma.json')
const CHECK_MS = 15 * 60_000
// ponytail: one Emma run per 15 minutes at most, however busy Chat is; a run is a whole brain turn of reading. It was 15,
// then 5 (AnhTuan's Loom, 2026-10-28: "Emma, you should refresh every 5 minutes"), and 15 again once her checks stopped
// spending her daily turns (read, below; Olivia's daily review, 2026-11-23).
const GAP_MS = 15 * 60_000
const RECENT_MS = 3 * 24 * 3600_000
// any developer by name (Leo too, though most of his goes to Luke and Mike), so an item for one is never lost to `team`
const OWNERS = ['AnhTuan', ...DEVELOPERS.map((id) => agentOf(id).name), 'team']

/** What she is asked to read, the client spaces apart from the team ones. */
export function watchPrompt(spaces, done = [], noRepo = noRepoClients()) {
  const list = (kind) => spaces.filter((s) => s.kind === kind).map((s) => (s.label ? `${s.name} (${s.label})` : s.name)).join(', ') || 'none'
  return [
    'Check these Google Chat spaces for anything from the last 3 days that still needs AnhTuan or the HiddenGem team:',
    'a question nobody answered, a request not done yet, someone waiting.',
    `Client spaces: ${list('client')}.`,
    `Team spaces and direct messages: ${list('team')}.`,
    'Read each with mcp__google-chat__get_messages. Leave out what was answered, done, or only a thanks, and anything about CoHost or Myrinn (not his).',
    // AnhTuan, Emma's chat, 2026-11-06: Matt Kilgore's Tàberg Falls ad targeting question was listed for him again though it
    // is Dustin's to answer.
    'Also leave out a client ask that is for Dustin Baker or an account manager (Alicia, Makenna, Ananya, Nicole, Charlotte, Chiara, Kristal), such as ad targeting, content, reports and promos, unless the message names AnhTuan or needs a website change. Keep what waits on AnhTuan or a developer.',
    // what he put away on a to-do (lib/dismissed.mjs): he handled it or it does not matter
    ...(done.length ? [`He already handled these; leave them out unless something new came after: ${done.map((d) => `"${d}"`).join('; ')}.`] : []),
    // Whole team room, 2026-10-30: by importance, one item per ask, web work to its developer, small or team-only to team.
    // One `when` per ask also keeps its key (lib/agents.mjs emmaKey) the same from one read to the next.
    'List each ask once, even when it took several messages; its "when" is the time of the first of them.',
    // Olivia, 2026-11-09: Stay Saluda's 422 price quote went to Lucas; booking and money go to Leshan through him (CLAUDE.md).
    '"owner" is who does the next step: website work the developer who builds it (Lucas client websites, Luke the portal, Mike hiddengem.media and the VSL page, Olivia this hub), but a client site\'s booking, quote, pricing or payment item is AnhTuan\'s, who takes it to Leshan, never a developer\'s; something small, or only for the team, team; the rest AnhTuan.',
    // Olivia's daily review, 2026-11-19: Starlight Haven's REQ-6012 and Stay With Branch's REQ-6031, WordPress sites with no
    // repo, were listed for Lucas, who has nothing to open a PR on there (lib/sites.mjs noRepoClients).
    ...(noRepo.length ? [`Website work for a client whose site has no repo (WordPress or another site builder, so nothing for Lucas to change) is AnhTuan's, who hands it to the web team, never Lucas's: ${noRepo.join(', ')}.`] : []),
    'Answer with only a JSON array, the most important first, not the newest: a client waiting, or something broken or due, before the rest. [] when nothing waits:',
    '[{"space": "spaces/...", "where": "the client or space name", "from": "who wrote", "when": "the ISO time of the first message of the ask", "what": "what they need, one sentence", "next": "the next step, one short sentence", "owner": "AnhTuan, Lucas, Luke, Mike, Olivia or team"}]',
  ].join(' ')
}

/** The items in Emma's answer: the first JSON array in it, cleaned; [] when there is none. */
export function parseInbox(text) {
  const start = text.indexOf('[')
  const end = text.lastIndexOf(']')
  if (start < 0 || end < start) return []
  const str = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '')
  try {
    const list = JSON.parse(text.slice(start, end + 1))
    if (!Array.isArray(list)) return []
    return list
      .filter((i) => i && str(i.what, 1))
      .slice(0, 30)
      .map((i) => ({
        space: /^spaces\/[A-Za-z0-9_-]+$/.test(i.space) ? i.space : '',
        where: str(i.where, 80),
        from: str(i.from, 80),
        when: Number.isNaN(Date.parse(i.when)) ? '' : i.when,
        what: str(i.what, 400),
        next: str(i.next, 300),
        owner: OWNERS.includes(i.owner) ? i.owner : 'team',
      }))
  } catch {
    return []
  }
}

/**
 * Her list as its item keys, sorted: she ranks it again on every read, so the same items in a new order are the same list
 * and send Sophia no report (Olivia, 2026-11-09: 10 reports from 3:25 to 5:55 PM, a reshuffle counted as a change).
 */
export const listKey = (items) => JSON.stringify(items.map(emmaKey).sort())

function readKept() {
  try {
    const kept = JSON.parse(fs.readFileSync(file(), 'utf8'))
    return Array.isArray(kept?.items) ? kept : null
  } catch {
    return null
  }
}

/** Temp file then rename, like groups.mjs. */
function keep(kept) {
  fs.mkdirSync(path.dirname(file()), { recursive: true, mode: 0o700 })
  const tmp = `${file()}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(kept), { mode: 0o600 })
  fs.renameSync(tmp, file())
}

// One run at a time; survives Next dev hot reloads via globalThis.
const g = globalThis
g.__hgmEmma ??= { running: null, lastCheck: 0, error: '' }

function read(spaces, seen) {
  // Her checks never spend her daily turns (lib/turn-budget.mjs; her work turns still do), so the watch lasts the whole day
  // (Olivia's daily review, 2026-11-23: 17 checks from 9:27 AM to 1:57 PM, then none while Denver's 3:24 PM Tàberg Falls
  // message waited).
  return new Promise((resolve) => {
    const job = spawn(CLAUDE_BIN, askOnceArgs('emma', watchPrompt(spaces, handled('emma:'))), { cwd: HUB_ROOT, env: claudeEnv(), stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    job.stdout.setEncoding('utf8').on('data', (d) => (out += d))
    job.stderr.setEncoding('utf8').on('data', (d) => console.error('[emma]', String(d).trim()))
    const stop = setTimeout(() => job.kill(), 10 * 60_000) // a stuck run must not hold her forever
    const done = (why) => {
      clearTimeout(stop)
      let result = null
      try {
        result = JSON.parse(out).result ?? null
      } catch {}
      // An answer that is not a list keeps the last list; an empty list is a real answer: nothing waits.
      const items = result === null ? null : parseInbox(result)
      if (items && (items.length || /\[\s*\]/.test(result))) {
        const before = listKey(readKept()?.items ?? [])
        keep({ checked: new Date().toISOString(), seen, items })
        // Her list changed: that is a finished job, reported to Sophia (lib/reports.mjs). Compared by item, not wording or rank.
        if (listKey(items) !== before)
          report({
            agent: 'emma',
            asked: 'Her check of client and team Chat',
            said: items.length
              ? `${items.length} still need someone. ${items.map((i) => `${i.from} (${i.where}): ${i.what} Next: ${i.next} [${i.owner}]`).join(' | ')}`
              : 'Nothing waits in client or team Chat now.',
          })
        g.__hgmEmma.error = ''
      } else g.__hgmEmma.error = why || 'Emma could not finish reading. Try Check now.'
      resolve()
    }
    job.on('error', (err) => done(`Emma could not start: ${err.message}`))
    job.on('exit', (code) => done(code ? `Emma stopped early (${code}).` : ''))
  })
}

/**
 * One look, called every loop tick (lib/loop.mjs) and by Check now (`force`). Throttled to every 15 minutes; reads only
 * when a client or team space moved since her last read, and not within 15 minutes of it, and not on her own while the
 * team is paused (lib/pause.mjs): his Check now still reads, at once. Returns what it did.
 */
export async function watchEmma({ force = false, now = Date.now() } = {}) {
  const state = g.__hgmEmma
  if (state.running) return 'busy'
  if (!force && pausedUntil(now)) return 'paused'
  if (!force && isStopped('emma')) return 'stopped' // his Stop on Emma (lib/stop.mjs); his Check now still reads
  if (!force && now - state.lastCheck < CHECK_MS) return 'not yet'
  state.lastCheck = now
  const kept = readKept()
  if (!force && kept && now - Date.parse(kept.checked) < GAP_MS) return 'too soon'
  const { clients, team } = chatSpaces()
  // The Jarvis DM is in no section, but its assignments and nudges are his (lib/agents.mjs JARVIS).
  const kind = new Map([[JARVIS, 'team'], ...team.map((id) => [id, 'team']), ...clients.map((id) => [id, 'client'])])
  const active = (await spaceActivity())
    .filter((s) => kind.has(s.name) && now - Date.parse(s.last) < RECENT_MS)
    .map((s) => ({ ...s, kind: kind.get(s.name) }))
  const seen = active.reduce((m, s) => (s.last > m ? s.last : m), '')
  if (!force && kept && seen <= kept.seen) return 'nothing new'
  if (!active.length) {
    keep({ checked: new Date(now).toISOString(), seen, items: [] })
    return 'nothing active'
  }
  state.error = ''
  state.since = new Date(now).toISOString() // for her face on the AI page (lib/agent-status.mjs doing)
  state.running = read(active, seen).finally(() => (state.running = null))
  return 'reading'
}

/**
 * His Send on a Chat draft answers what she listed in that space (AnhTuan's Loom, 2026-11-02, 1:43 PM: her line still asked
 * him to sign off Leshan's RedSky edits after his yes had gone at 1:42): her items there go to his Done at once, with
 * `note`, not at her next read. Returns how many went.
 */
// ponytail: every item of the space goes, though his message may answer only one; an ask that comes after it has a new key.
export function closeSpace(space, note, now = Date.now()) {
  const items = space ? emmaInbox().items.filter((i) => i.space === space) : []
  for (const i of items) dismiss(emmaKey(i), emmaLine(i), now, true, note)
  return items.length
}

/** Her to-do for the page: the kept list, when she last read, and whether she is reading now. */
export function emmaInbox() {
  const kept = readKept()
  const gone = dismissedKeys() // what he put away stays away until she lists something new
  const items = (kept?.items ?? []).filter((i) => !gone.has(emmaKey(i)))
  return { items, checked: kept?.checked ?? null, working: Boolean(g.__hgmEmma.running), since: g.__hgmEmma.since ?? '', error: g.__hgmEmma.error }
}
