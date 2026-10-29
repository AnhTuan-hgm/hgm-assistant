import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { CLAUDE_BIN, HUB_ROOT, askOnceArgs, chatSpaces } from './brain.mjs'
import { spaceActivity } from './gchat.mjs'
import { emmaKey } from './agents.mjs'
import { localEnv, torontoDay } from './asana.mjs'
import { dismissedKeys, handled } from './dismissed.mjs'
import { pausedUntil } from './pause.mjs'
import { report } from './reports.mjs'

/**
 * Emma at work all the time (AnhTuan, 2026-10-27: "Ema should work all the time", after a FLOHOM message sat in a client
 * space and her to-do stayed empty). Every 5 minutes the screen server asks Chat, in one call, whether any client or team
 * space moved; when one did, a one-shot Emma reads the spaces active in the last 3 days and lists what still needs
 * someone. That list is her to-do on the AI page. She only reads and lists: a reply is a draft in her chat, sent by his tap.
 * The same check reads the portal's Client Requests too (portalItems below), with no brain turn.
 */
const file = () => process.env.EMMA_FILE ?? path.join(os.homedir(), '.hgm-screen', 'emma.json')
const portalFile = () => file().replace(/(\.json)?$/, '-portal.json') // beside it, so a test's EMMA_FILE moves both
const CHECK_MS = 5 * 60_000
// ponytail: one Emma run per 5 minutes at most, however busy Chat is; a run is a whole brain turn of reading (AnhTuan's
// Loom, 2026-10-28: "Emma, you should refresh every 5 minutes"; it was 15).
const GAP_MS = 5 * 60_000
const RECENT_MS = 3 * 24 * 3600_000
const OWNERS = ['AnhTuan', 'Lucas', 'Leo', 'team']

/** What she is asked to read, the client spaces apart from the team ones. */
export function watchPrompt(spaces, done = []) {
  const list = (kind) => spaces.filter((s) => s.kind === kind).map((s) => (s.label ? `${s.name} (${s.label})` : s.name)).join(', ') || 'none'
  return [
    'Check these Google Chat spaces for anything from the last 3 days that still needs AnhTuan or the HiddenGem team:',
    'a question nobody answered, a request not done yet, someone waiting.',
    `Client spaces: ${list('client')}.`,
    `Team spaces and direct messages: ${list('team')}.`,
    'Read each with mcp__google-chat__get_messages. Leave out what was answered, done, or only a thanks, and anything about CoHost or Myrinn (not his).',
    // what he put away on a to-do (lib/dismissed.mjs): he handled it or it does not matter
    ...(done.length ? [`He already handled these; leave them out unless something new came after: ${done.map((d) => `"${d}"`).join('; ')}.`] : []),
    'Answer with only a JSON array, the newest first, [] when nothing waits:',
    '[{"space": "spaces/...", "where": "the client or space name", "from": "who wrote", "when": "the ISO time of their message", "what": "what they need, one sentence", "next": "the next step, one short sentence", "owner": "AnhTuan, Lucas, Leo or team"}]',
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

const OPEN = ['received', 'assigned', 'in_progress', 'in_review'] // the portal's open (help-model.ts OPEN_STATUSES)
const DAY_MS = 24 * 3600_000
// ponytail: a word list, like taskOwner in lib/agents.mjs; a miss reads as a normal request and TEAM's booking rule holds.
const MONEY = /\b(book(ing|ings|ed)?|reservations?|availability|check-?out|payments?|pay|paid|pricing|prices?|rates?|deposits?|refunds?|charges?|stripe|guesty)\b/i
const NEXT = {
  Overdue: 'Finish it, or agree a new date with the client through the AM.',
  'Due today': 'Finish it today, or tell the AM it will slip.',
  'Quiet 3+ days': 'Post an update on it, or move it on.',
  New: 'Check it is clear and someone has it.',
  Yours: 'Work it, or hand it to someone on the web team.',
}

/**
 * Her lines from the portal's open Client Requests (AnhTuan, 2026-10-28: the tab showed 19 open while Asana showed 11),
 * from the tickets table that hgmportal.com's Web Team > Client Requests reads through ticket-list-all.mts. In her Chat
 * items' shape, so every list that shows hers shows these: each request that came in the last day, is his, is due
 * today or late, or has had no history for 3 days. `lastAt` is each ticket's newest history entry, by id. A booking or
 * money one is marked for Leshan and never gets a fix card.
 */
// ponytail: "new" is the last 24 hours rather than since her last check, so a line does not drop off five minutes after
// it shows. Due is the client's needed-by day, as the tab's Overdue card counts it.
export function portalItems(tickets, lastAt = {}, now = Date.now()) {
  const today = torontoDay(new Date(now).toISOString())
  const items = []
  for (const t of tickets) {
    const client = t.client_name?.trim() || String(t.client_slug ?? '').replace(/-dashboard$/, '')
    if (!OPEN.includes(t.status) || /cohost|co-host|myrinn/i.test(`${client} ${t.client_slug}`)) continue // not his
    const last = lastAt[t.id] ?? t.created_at
    const who = t.assignee_name?.trim() || t.assignee_email?.trim() || ''
    const mine = /anh\s*tuan/i.test(`${t.assignee_name} ${t.assignee_email}`)
    const due = t.needed_by ?? ''
    const why =
      due && due < today
        ? 'Overdue'
        : due === today
          ? 'Due today'
          : now - Date.parse(last) >= 3 * DAY_MS
            ? 'Quiet 3+ days'
            : now - Date.parse(t.created_at) < DAY_MS
              ? 'New'
              : mine
                ? 'Yours'
                : ''
    if (!why) continue
    const on = due ? `due ${new Date(`${due}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })}` : 'no due date'
    items.push({
      space: `portal:${t.reference}`,
      where: client,
      from: t.reference,
      when: last,
      what: `${why}: ${String(t.title ?? '').trim().replace(/[.!?]+$/, '')}. ${who ? `Assigned to ${who}` : 'Not assigned yet'}, ${on}.`,
      next: MONEY.test(`${t.topic} ${t.title} ${t.detail}`)
        ? 'Booking or money: for Leshan, through AnhTuan. No fix card.'
        : t.status === 'in_review'
          ? 'Done by the web team; waiting on the AM to approve it.'
          : NEXT[why],
      owner: mine ? 'AnhTuan' : 'team',
    })
  }
  return items
}

function readKept(from = file()) {
  try {
    const kept = JSON.parse(fs.readFileSync(from, 'utf8'))
    return Array.isArray(kept?.items) ? kept : null
  } catch {
    return null
  }
}

/** Temp file then rename, like groups.mjs. */
function keep(kept, to = file()) {
  fs.mkdirSync(path.dirname(to), { recursive: true, mode: 0o700 })
  const tmp = `${to}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(kept), { mode: 0o600 })
  fs.renameSync(tmp, to)
}

// One run at a time; survives Next dev hot reloads via globalThis.
const g = globalThis
g.__hgmEmma ??= { running: null, lastCheck: 0, error: '' }

/**
 * A read of the HGM Reporting database, where the portal keeps its tickets, with the portal's own Netlify values saved
 * in .env.local (lib/asana.mjs localEnv). GET only: the hub reads Supabase and never writes (CLAUDE.md, Write policy).
 */
async function reporting(query) {
  const url = localEnv(/^REPORTING_SUPABASE_URL$/)
  const key = localEnv(/^REPORTING_SUPABASE_SERVICE_ROLE_KEY$/)
  if (!url || !key) throw new Error('Portal requests: save REPORTING_SUPABASE_URL and REPORTING_SUPABASE_SERVICE_ROLE_KEY (the portal\'s Netlify values) in .env.local.')
  const r = await fetch(`${url.replace(/\/+$/, '')}/rest/v1/${query}`, { headers: { apikey: key, authorization: `Bearer ${key}`, accept: 'application/json' } })
  if (!r.ok) throw new Error(`Portal requests: Supabase answered ${r.status}.`)
  return r.json()
}

/** The open requests and their latest history, into her portal list; a change is a finished job, reported to Sophia. */
async function watchPortal(now) {
  try {
    const cols = 'id,reference,client_slug,client_name,topic,title,detail,status,created_at,needed_by,assignee_name,assignee_email'
    const tickets = await reporting(`tickets?select=${cols}&status=in.(${OPEN.join(',')})&order=created_at.desc&limit=500`)
    const ids = tickets.map((t) => t.id).join(',')
    const events = ids ? await reporting(`ticket_events?select=ticket_id,created_at&ticket_id=in.(${ids})&order=created_at.desc&limit=2000`) : []
    const lastAt = {}
    for (const e of events) lastAt[e.ticket_id] ??= e.created_at // newest first
    const items = portalItems(tickets, lastAt, now)
    const before = JSON.stringify((readKept(portalFile())?.items ?? []).map(emmaKey))
    keep({ checked: new Date(now).toISOString(), items }, portalFile())
    if (JSON.stringify(items.map(emmaKey)) !== before)
      report({
        agent: 'emma',
        asked: "Her check of the portal's Client Requests",
        said: items.length
          ? `${items.length} of ${tickets.length} open requests need someone. ${items.map((i) => `${i.from} (${i.where}): ${i.what} Next: ${i.next} [${i.owner}]`).join(' | ')}`
          : `None of the ${tickets.length} open portal requests is new, his, due or quiet.`,
      })
    g.__hgmEmma.portalError = ''
  } catch (err) {
    g.__hgmEmma.portalError = err.message // the last list stays
  }
}

function read(spaces, seen) {
  return new Promise((resolve) => {
    const env = { ...process.env, VOICE: 'off' }
    delete env.CLAUDECODE
    delete env.CLAUDE_CODE_ENTRYPOINT
    const job = spawn(CLAUDE_BIN, askOnceArgs('emma', watchPrompt(spaces, handled('emma:'))), { cwd: HUB_ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] })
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
        const before = JSON.stringify((readKept()?.items ?? []).map((i) => [i.space, i.what]))
        keep({ checked: new Date().toISOString(), seen, items })
        // Her list changed: that is a finished job, reported to Sophia (lib/reports.mjs).
        if (JSON.stringify(items.map((i) => [i.space, i.what])) !== before)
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
 * One look, called every loop tick (lib/loop.mjs) and by Check now (`force`). Throttled to every 5 minutes; reads only
 * when a client or team space moved since her last read, and not within 5 minutes of it, and not on her own while the
 * team is paused (lib/pause.mjs): his Check now still reads. The portal's requests are read on every look, even while
 * she is still reading Chat. Returns what it did.
 */
export async function watchEmma({ force = false, now = Date.now() } = {}) {
  const state = g.__hgmEmma
  if (!force && pausedUntil(now)) return 'paused'
  if (!force && now - state.lastCheck < CHECK_MS) return 'not yet'
  state.lastCheck = now
  await watchPortal(now)
  if (state.running) return 'busy'
  const kept = readKept()
  if (!force && kept && now - Date.parse(kept.checked) < GAP_MS) return 'too soon'
  const { clients, team } = chatSpaces()
  const kind = new Map([...team.map((id) => [id, 'team']), ...clients.map((id) => [id, 'client'])])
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
  state.running = read(active, seen).finally(() => (state.running = null))
  return 'reading'
}

/** Her to-do for the page: the kept Chat list then the portal one, when she last read Chat, and whether she is reading now. */
export function emmaInbox() {
  const kept = readKept()
  const gone = dismissedKeys() // what he put away stays away until she lists something new
  const items = [...(kept?.items ?? []), ...(readKept(portalFile())?.items ?? [])].filter((i) => !gone.has(emmaKey(i)))
  const { running, error, portalError } = g.__hgmEmma
  return { items, checked: kept?.checked ?? null, working: Boolean(running), error: [error, portalError].filter(Boolean).join(' ') }
}
