import { HUB_REPO } from './settings.mjs'

/**
 * A proposal the brain hands the screen: something only AnhTuan's tap carries out. It ends its reply with one block.
 *
 * A Google Chat draft (the page's Send button posts it):
 *
 *   ```chat-send
 *   spaces/AAAA
 *   the message, any number of lines
 *   ```
 *
 * Right after the space it may carry one `image: <screenshot link from a team PR body>` line (shotFile), which his Send
 * uploads with the message (app/api/chat-send; Luke's chat, 2026-12-14, hgm-doc #149: Gillian could not open the private
 * repo's PR screenshots).
 *
 * A code change (the page's Run button starts `/fix <repo> <ask>` as a scoped claude job, lib/brain.mjs runFix):
 *
 *   ```fix-run
 *   VSL-LANDINGPAGE medium
 *   the ask, one or two lines
 *   ```
 *
 * The head line's second word is the job's size (SIZES), for how long it usually takes (lib/estimate.mjs). A card from
 * before sizes has the repo alone, and still parses.
 *
 * Push live for a pull request (the page's Push live button merges exactly that PR, lib/push.mjs; AnhTuan, 2026-10-28):
 *
 *   ```push-live
 *   https://github.com/hgmwebteam/hgm-doc/pull/80
 *   its title, one line
 *   ```
 *
 * A live step (the page's Run button carries it out once on the server, lib/steps.mjs; AnhTuan, 2026-10-30): the step and
 * its target on the head line, a key for an env value, and the value or SQL under it (STEPS says which needs one):
 *
 *   ```run-step
 *   supabase-sql iymhjrmmgwrxdggcvmjn
 *   alter type request_status add value 'in_review'
 *   ```
 *
 * A shell command any agent may put up (AnhTuan, 2026-11-03): the folder it runs in on the head line (a path, so the whole
 * line), the one command on the next, and why below it. His Agree runs it once on the server (lib/command.mjs):
 *
 *   ```run-command
 *   /Users/anhtuan/Documents/Me/Tuan Anh/.claude/worktrees/some-branch
 *   npm test
 *   the tests for the change, so he sees it is green
 *   ```
 *
 * The block is never shown or spoken; the page turns it into a card.
 *
 * A handoff from one AI team agent to another (lib/agents.mjs canDirect): no card and no tap, since it changes nothing.
 * The brain asks that agent at once and their answer streams into the chat (lib/brain.mjs):
 *
 *   ```handoff
 *   emma
 *   what Sophia needs from her
 *   ```
 */
export const MARK = '```chat-send'
export const FIX_MARK = '```fix-run'
export const HANDOFF_MARK = '```handoff'
export const PUSH_MARK = '```push-live'
export const STEP_MARK = '```run-step'
export const COMMAND_MARK = '```run-command'
// What an AI team agent needs from him, one line each (AnhTuan's Loom, 2026-10-28: "if somebody is waiting for something
// from me, I should have my own to-do list"). It may come before a card block, so it is taken out first (takeNeeds).
export const NEEDS_MARK = '```needs'
// What a meeting room's chair says was agreed, one line each, for the room's Decisions (lib/rooms.mjs). Taken out with
// the needs block, the same way.
export const DECISIONS_MARK = '```decisions'
// The short answers a reply asks him for, one per line, as buttons under it and on Sophia's Hear from card; a tap sends
// it as his message in that chat (AnhTuan's Loom of Emma's chat, 2026-11-02: "say 'accept'"). Taken out the same way.
export const REPLIES_MARK = '```replies'
export const MAX_REPLIES = 3
// What an agent keeps for themself (AnhTuan's Figma frame of 2026-12-02, Refresh on their screen; lib/links.mjs keepOwn):
// links for their Links tab, one "name | https URL" per line, and pages in their own notebook, "Section › Title" on the
// first line and the page under it as simple HTML (lib/page-html.mjs keeps only its allowlist when the page shows it).
// Any reply of theirs may carry any number of either, anywhere; taken out with the needs block, never shown or spoken.
export const LINKS_MARK = '```links'
export const PAGE_MARK = '```page'
export const MAX_LINKS = 20 // read from one reply, and kept per agent (lib/links.mjs)
const MAX_PAGES = 10 // read from one reply
// What an agent puts on their own To-do list (AnhTuan's Loom "Thêm To-Do List cho Lucas", 2026-12-04; lib/queue.mjs
// addTodos): one "high | what" or "low | what" per line, at most MAX_TODOS a reply. Taken out of every reply like the links
// block, but kept only from a reply to his own message in their own chat, or on his call (lib/brain.mjs, lib/call.mjs).
export const TODO_MARK = '```todo'
export const MAX_TODOS = 5
const MARKS = [MARK, FIX_MARK, HANDOFF_MARK, PUSH_MARK, STEP_MARK, COMMAND_MARK, NEEDS_MARK, DECISIONS_MARK, REPLIES_MARK, LINKS_MARK, PAGE_MARK, TODO_MARK]
const LIST = /^\s*(?:[-*•]|\d+[.)])\s+/ // a list marker, not a number that starts the line
export const MAX_COMMAND = 500 // one line of shell, not a script

/** The reply without the block that opens with `mark`, and the block's lines. */
function takeBlock(raw, mark) {
  const at = raw.indexOf(mark)
  if (at < 0) return { rest: raw, lines: [] }
  const after = raw.slice(at + mark.length)
  const close = after.indexOf('```')
  const body = close >= 0 ? after.slice(0, close) : after
  const lines = body
    .split('\n')
    .slice(1) // the rest of the marker line
    .map((l) => l.replace(LIST, '').trim())
    .filter(Boolean)
    .slice(0, 8)
    .map((l) => l.slice(0, 300))
  const rest = (raw.slice(0, at).trimEnd() + (close >= 0 ? '\n' + after.slice(close + 3).trimStart() : '')).trimEnd()
  return { rest, lines }
}

/** The reply without every block that opens with `mark`, and what each holds after the mark, as written. */
function takeAll(raw, mark) {
  const bodies = []
  let rest = raw
  for (let at = rest.indexOf(mark); at >= 0; at = rest.indexOf(mark)) {
    const after = rest.slice(at + mark.length)
    const close = after.indexOf('```')
    bodies.push(close >= 0 ? after.slice(0, close) : after)
    rest = (rest.slice(0, at).trimEnd() + (close >= 0 ? '\n' + after.slice(close + 3).trimStart() : '')).trimEnd()
  }
  return { rest, bodies }
}

/**
 * One line of a links block, "name | https URL", as `{ name, url }`; a URL alone takes its host as the name. Null for any
 * other line: a link that is not https, or that carries a user name or password.
 */
export function linkOf(line) {
  const s = String(line).replace(LIST, '').trim()
  const bar = s.lastIndexOf('|')
  const raw = s.slice(bar + 1).trim()
  try {
    const u = new URL(raw)
    if (u.protocol !== 'https:' || u.username || u.password || raw.length > 2000) return null
    return { name: s.slice(0, Math.max(bar, 0)).replace(/\s+/g, ' ').trim().slice(0, 120) || u.host, url: u.href }
  } catch {
    return null
  }
}

/** A page block as `{ section, title, html }`: "Section › Title" (or "Section > Title") first, then the page. Else null. */
export function pageOf(body) {
  const lines = String(body).split('\n')
  if (!lines[0].trim()) lines.shift() // the rest of the marker line, when the head is on the next
  const head = /^([^<>›]+?)\s*(?:›|\s>\s)\s*([^<]+)$/.exec((lines.shift() ?? '').trim())
  const html = lines.join('\n').trim()
  return head && html ? { section: head[1].trim(), title: head[2].trim(), html } : null
}

/** One line of a todo block as `{ priority, text }`: "high | what" or "low | what"; a line with neither is High. Else null. */
export function todoOf(line) {
  const s = String(line).replace(LIST, '').trim()
  const m = /^(high|low)\s*[|:]\s*(.*)$/i.exec(s)
  const text = (m ? m[2] : s).replace(/\s+/g, ' ').trim().slice(0, 300)
  return text ? { priority: m?.[1].toLowerCase() === 'low' ? 'low' : 'high', text } : null
}

/**
 * The reply without its needs, decisions, replies, links, page and todo blocks, and what they hold: what the agent waits
 * on him for, what was agreed, the short answers he can send with one tap, the links and pages the agent keeps (linkOf,
 * pageOf) and what they put on their To-do list (todoOf).
 */
export function takeNeeds(raw) {
  const l = takeAll(raw, LINKS_MARK)
  const p = takeAll(l.rest, PAGE_MARK)
  const t = takeAll(p.rest, TODO_MARK)
  const n = takeBlock(t.rest, NEEDS_MARK)
  const d = takeBlock(n.rest, DECISIONS_MARK)
  const r = takeBlock(d.rest, REPLIES_MARK)
  return {
    rest: r.rest,
    needs: n.lines,
    decisions: d.lines,
    replies: r.lines.slice(0, MAX_REPLIES).map((x) => x.slice(0, 80)),
    links: l.bodies.flatMap((b) => b.split('\n').map(linkOf)).filter(Boolean).slice(0, MAX_LINKS),
    pages: p.bodies.map(pageOf).filter(Boolean).slice(0, MAX_PAGES),
    // the rest of the marker line is no item: a block's lines start on the next
    todos: t.bodies.flatMap((b) => b.split('\n').slice(1).map(todoOf)).filter(Boolean).slice(0, MAX_TODOS),
  }
}
export const MAX_TEXT = 4096 // well under Chat's 32,000-byte message limit; a spoken-length cap, not the API's
// A fix ask can be long: a detailed ask makes a better fix (AnhTuan, 2026-10-16, after a 1000 cap silently dropped a
// card). The ask rides in one argv string to `claude -p`, so the cap only keeps it far under macOS's 1 MB ARG_MAX.
export const MAX_ASK = 32_000
const SPACE = /^spaces\/[A-Za-z0-9_-]+$/
const REPO = /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/ // a repo name as registry/projects.md lists it; never a path or a flag
const PR = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+$/
/** A pull request link anywhere in a job's reply (lib/work.mjs, lib/todo.mjs, lib/brain.mjs sameWork). */
export const PR_LINK = /https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+/
// How big a code change is, from the brain (lib/brain.mjs SCREEN_PROMPT says what each means; AnhTuan, 2026-10-30)
export const SIZES = ['simple', 'medium', 'complex']
// The live steps a Run step card may carry (lib/steps.mjs), each with the target it takes, its key, and whether a value
// goes under it. A Netlify site by its id, as netlify-project-services-reader lists it, so the step names one site.
const SITE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
export const STEPS = {
  'netlify-deploy': { target: SITE_ID, value: false },
  'netlify-env': { target: SITE_ID, key: /^[A-Za-z_][A-Za-z0-9_]{0,127}$/, value: true },
  'github-repo': { target: /^hgmwebteam\/[A-Za-z0-9._-]{1,100}$/, value: false }, // its value, if any, is the description
  'supabase-sql': { target: /^[a-z]{20}$/, value: true },
}

/** Where the first block starts, with its marker, or -1. */
function firstMark(raw) {
  let at = -1
  let mark = ''
  for (const m of MARKS) {
    const i = raw.indexOf(m)
    if (i >= 0 && (at < 0 || i < at)) [at, mark] = [i, m]
  }
  return { at, mark }
}

/** The streamed reply up to the block. A tail that could still turn into a marker is held back. */
export function visibleText(raw) {
  const { at } = firstMark(raw)
  if (at >= 0) return raw.slice(0, at)
  let hold = 0
  for (const m of MARKS) {
    for (let n = Math.min(m.length - 1, raw.length); n > hold; n--) {
      if (m.startsWith(raw.slice(-n))) hold = n
    }
  }
  return hold ? raw.slice(0, -hold) : raw
}

/** The finished reply split into its text and the proposal, or no proposal when the block is missing or malformed. */
export function extractProposal(raw) {
  const { at, mark } = firstMark(raw)
  if (at < 0) return { text: raw, draft: null }
  const text = raw.slice(0, at).trimEnd()
  const after = raw.slice(at + mark.length)
  const close = after.indexOf('```')
  const lines = (close >= 0 ? after.slice(0, close) : after).split('\n').slice(1) // the rest of the marker line goes
  const head = (lines.shift() ?? '').trim()
  const body = lines.join('\n').trim()
  if (mark === FIX_MARK) {
    // the first word is the repo; a second that is no size is dropped, not the card
    const [repo = '', word = ''] = head.split(/\s+/)
    const size = word.toLowerCase().replace(/[^a-z]/g, '')
    const ok = REPO.test(repo) && body.length > 0 && body.length <= MAX_ASK
    return { text, draft: ok ? { kind: 'fix', repo, ask: body, ...(SIZES.includes(size) && { size }) } : null }
  }
  if (mark === PUSH_MARK) return { text, draft: PR.test(head) ? { kind: 'push', pr: head, title: body.split('\n')[0].slice(0, 200) } : null }
  if (mark === STEP_MARK) {
    const [step = '', target = '', key = ''] = head.split(/\s+/)
    const s = STEPS[step]
    const ok = s && s.target.test(target) && (s.key ? s.key.test(key) : !key) && (!s.value || body.length > 0) && body.length <= MAX_ASK
    return { text, draft: ok ? { kind: 'step', step, target, ...(key && { key }), value: body } : null }
  }
  if (mark === COMMAND_MARK) {
    // the folder is the whole head line (a path has spaces); the first body line is the command, the rest is why
    const [command = '', ...why] = body.split('\n')
    const reason = why.join('\n').trim()
    const ok = head.startsWith('/') && command.trim().length > 0 && command.trim().length <= MAX_COMMAND && reason.length > 0
    return { text, draft: ok ? { kind: 'command', folder: head, command: command.trim(), why: reason } : null }
  }
  if (mark === HANDOFF_MARK) {
    const ok = /^[a-z]{1,20}$/.test(head) && body.length > 0 && body.length <= MAX_ASK
    return { text, draft: ok ? { kind: 'handoff', agent: head, ask: body } : null }
  }
  // one optional "image: <screenshot link>" line right after the space; the image is kept only when it is a team repo's
  const image = /^image:\s*(\S+)\s*$/i.exec(body.split('\n')[0])
  const message = image ? body.split('\n').slice(1).join('\n').trim() : body
  const ok = SPACE.test(head) && message.length > 0 && message.length <= MAX_TEXT
  return { text, draft: ok ? { space: head, text: message, ...(image && shotFile(image[1]) && { image: image[1] }) } : null }
}

// A screenshot in a team repo, as a /fix job links it (lib/brain.mjs FIX_CHECK: .../blob/<sha>/.pr-shots/<file>?raw=true)
// or raw.githubusercontent.com does. The repos are private, so the page cannot load these itself: app/api/review/shot
// reads them with gh. Only raster images: an SVG served from the screen's own origin could run script there.
const BLOB = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/(?:blob|raw)\/([\w.-]+)\/([\w.%/-]+\.(png|jpe?g|gif|webp))(\?raw=true)?$/i
const RAW = /^https:\/\/raw\.githubusercontent\.com\/([\w.-]+\/[\w.-]+)\/([\w.-]+)\/([\w.%/-]+\.(png|jpe?g|gif|webp))$/i
const TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' }
/** The hub and every repo of the hgmwebteam org (lib/review.mjs). */
export const teamRepo = (repo) => repo.toLowerCase() === HUB_REPO.toLowerCase() || repo.toLowerCase().startsWith('hgmwebteam/')

/** Where a team repo's screenshot lives ({ repo, ref, path, type }), or null for any other link. */
export function shotFile(url) {
  const m = BLOB.exec(url) ?? RAW.exec(url)
  if (!m || !teamRepo(m[1]) || m[3].split('/').includes('..')) return null
  return { repo: m[1], ref: m[2], path: m[3], type: TYPES[m[4].toLowerCase()] }
}

/** Where the page loads a team repo's screenshot from: the screen reads it with gh (app/api/review/shot). */
export const shotSrc = (href) => `/api/review/shot?u=${encodeURIComponent(href)}`

/** The proposal with this id on any turn of the chat, or null. */
export function findProposal(chat, id) {
  return chat?.turns?.find((t) => t.proposal?.id === id)?.proposal ?? null
}

/**
 * A fix ask, or what its job did, in a few words for a line that names it (AnhTuan, 2026-10-29: every line under Mike
 * read "Code change in HiddenGem-Media"): its first sentence, cut on a word past 80 characters.
 */
// ponytail: the first sentence stands in for a summary; the brain opens its ask with one (SCREEN_PROMPT).
export function fixTitle(text) {
  const first = text.trim().split(/(?<=[.!?])\s|\n/)[0].replace(/[.!?]$/, '')
  return first.length > 80 ? `${first.slice(0, 80).replace(/\s+\S*$/, '')}…` : first
}

/** A Run step card's step in a few words, for its card, his to-do line and the notes its agent gets. */
export function stepTitle(p) {
  if (p.step === 'netlify-deploy') return `Trigger a Netlify deploy of site ${p.target}`
  if (p.step === 'netlify-env') return `Set ${p.key} on Netlify site ${p.target}`
  if (p.step === 'github-repo') return `Create the GitHub repo ${p.target} with a README`
  return `Run one SQL statement on Supabase project ${p.target}`
}

/** A command card in a few words, for its card, his to-do line and the notes its agent gets. */
export const commandTitle = (p) => `Run "${p.command.length > 80 ? `${p.command.slice(0, 79)}…` : p.command}" in ${p.folder.split('/').pop()}`

/** How long a code change usually takes (lib/estimate.mjs), as the fix card and its line say it: "8 to 15 min". */
export const usualRange = (u) => (u.low === u.high ? `${u.low} min` : `${u.low} to ${u.high} min`)

/**
 * Whole minutes from a job's Run (`since`, ISO) to `now`: the one number its bar (app/page.tsx Progress) and its Handed
 * to line (components/agent-orbit.tsx) both show, so they never disagree (AnhTuan's Loom of Noah's chat, 2026-10-30).
 */
export const minutesSince = (since, now) => Math.max(0, Math.floor((now - Date.parse(since)) / 60_000))
/** Past the top of how long such jobs usually take, by how many whole minutes; 0 within it or with no estimate. */
export const minutesOver = (so, usual) => (usual && so > usual.high ? so - usual.high : 0)

/**
 * A code change card's ask as it shows: its first sentence alone (components/fix-card.tsx; AnhTuan's Loom of 2026-11-26,
 * "just a short answer, one or two sentences"). The full ask stays under Details, and the ask sent to /fix is never this.
 */
export const askFirst = (ask) => String(ask ?? '').trim().split(/(?<=[.!?])\s+|\n+/)[0]

/** A job's numbered plan, the list its output opens with (lib/brain.mjs FIX_PLAN), its lines without numbers or marks. */
export function planOf(text = '') {
  const lines = text.slice(0, 4000).split('\n')
  const start = lines.findIndex((l) => /^\s*1[.)]\s+\S/.test(l))
  if (start < 0) return []
  const plan = []
  for (const l of lines.slice(start)) {
    const m = /^\s*\d+[.)]\s+(.*)/.exec(l)
    if (m) plan.push(m[1].replace(/\*\*|`/g, '').trim())
    else if (l.trim()) break // a line that is no step ends the list; a blank one between steps does not
  }
  return plan.slice(0, 12)
}

/**
 * The newest line a running job wrote, shown open under its bar with its plan (app/page.tsx Job; AnhTuan's Loom of Luke's
 * work turn, 2026-11-10, which showed a bar and "Thinking…" only): its last line with words, without a heading, quote or
 * list mark, code fences passed over; '' while that line is a step of its plan, which shows already.
 */
export function newestLine(text = '', plan = planOf(text)) {
  for (const l of text.split('\n').reverse()) {
    if (/^\s*```/.test(l)) continue
    const step = /^\s*\d+[.)]\s+(.*)/.exec(l)?.[1].replace(/\*\*|`/g, '').trim()
    if (step && plan.includes(step)) return ''
    const words = l.replace(/^\s*(?:#{1,6}\s+|>\s*(?:\[!\w+\]\s*)?|[-*•]\s+)/, '').trim()
    if (words) return words
  }
  return ''
}

/**
 * A fix card saved into a chat replaces each earlier fix card for the same repo in it that has not run, been cancelled or
 * been refused: each is marked `replaced` at `now`, so it shows no Run and counts as no waiting card (AnhTuan's Loom,
 * 2026-11-03: a newer card for the same change still showed Run, so he could tap it twice). Marks in place; returns how many.
 */
export function replaceCards(turns, draft, now = new Date().toISOString()) {
  if (draft?.kind !== 'fix') return 0
  let n = 0
  for (const t of turns) {
    const p = t.proposal
    if (p?.kind === 'fix' && p.repo === draft.repo && !p.ran && !p.cancelled && !p.refused && !p.replaced) {
      p.replaced = now
      n += 1
    }
  }
  return n
}
