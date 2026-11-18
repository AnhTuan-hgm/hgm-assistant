import { channelLines } from './channel.mjs'
import { PR_URL, gh, testedInTestMode } from './push.mjs'
import { summaryOf } from './review.mjs'
import { myTodo } from './todo.mjs'

/**
 * The Cloudbeds Template tab (AnhTuan in Olivia's chat, 2026-11-18: "add 1 tab call: Cloudbed Template ... Need a todo
 * list, progress, what done and what not. Booking flow"): the build of hgmwebteam/Template---Cloudbeds on one page. What
 * waits on him for it (lib/todo.mjs), PROGRESS.md on the repo's main as milestones with its Booking flow one as steps,
 * the repo's PRs, and the Team channel's lines about it. GitHub is read with the server's gh, as the Review list is
 * (lib/review.mjs), kept a minute, one read at a time.
 */
export const REPO = 'hgmwebteam/Template---Cloudbeds'
export const REPO_URL = `https://github.com/${REPO}`

const HEAD = /^##[ \t]+(.+?)[ \t#]*$/ // a '## ' heading, not '#' or '###'
const TICK = /^\s*[-*+][ \t]+\[([ xX])\][ \t]+(.+)$/
// "#3" names that PR of the repo; not "&#3", a URL's "/#3" or "abc#3" (app/cloudbeds/page.tsx links them the same way)
const PR_REF = /(?<![\w&/])#(\d+)\b/g
// what the page does not draw: a link becomes its label; bold and code marks go
const plain = (s) =>
  s
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\*\*|__|`/g, '')
    .trim()

/**
 * PROGRESS.md as the page shows it: each '## ' heading a milestone with its '- [x]' and '- [ ]' lines (any lines before
 * the first heading are not counted), each with the PR numbers it names; done and total over all of them, and `booking`,
 * the milestone whose heading starts with "Booking flow", or null.
 */
// ponytail: a line at a time; a '## ' inside a code fence would start a milestone. The file is the team's to-do, not prose.
export function progressOf(md = '') {
  const milestones = []
  for (const line of md.split(/\r?\n/)) {
    const h = HEAD.exec(line)
    if (h) {
      milestones.push({ title: plain(h[1]), done: 0, total: 0, items: [] })
      continue
    }
    const t = TICK.exec(line)
    const m = milestones.at(-1)
    if (!t || !m) continue
    const text = plain(t[2])
    const done = t[1] !== ' '
    m.items.push({ text, done, prs: [...text.matchAll(PR_REF)].map((r) => Number(r[1])) })
    m.total++
    if (done) m.done++
  }
  return {
    milestones,
    done: milestones.reduce((n, m) => n + m.done, 0),
    total: milestones.reduce((n, m) => n + m.total, 0),
    booking: milestones.find((m) => /^booking flow/i.test(m.title)) ?? null,
  }
}

/** PROGRESS.md on main: `missing` when GitHub answers 404 (no file yet), `error` with its text for anything else. */
export async function readProgress(run = gh) {
  try {
    return progressOf(await run(['api', '-H', 'Accept: application/vnd.github.raw', `repos/${REPO}/contents/PROGRESS.md?ref=main`]))
  } catch (e) {
    const none = { milestones: [], done: 0, total: 0, booking: null }
    return /\bHTTP 404\b/.test(e.message) ? { ...none, missing: true } : { ...none, error: e.message }
  }
}

const isOpen = (p) => (p.state === 'OPEN' ? 0 : 1)

/** The repo's last 30 PRs, open first, then newest first, each with a line from its body and whether it says what ran in test mode. */
export async function readPrs(run = gh) {
  try {
    const prs = JSON.parse(await run(['pr', 'list', '-R', REPO, '--state', 'all', '--limit', '30', '--json', 'number,title,url,state,createdAt,mergedAt,body']))
    const items = prs.map((p) => ({
      number: p.number,
      title: p.title,
      url: p.url,
      state: p.state,
      createdAt: p.createdAt,
      mergedAt: p.mergedAt ?? '',
      summary: summaryOf(p.body),
      tested: testedInTestMode(p.body),
    }))
    return { items: items.sort((a, b) => isOpen(a) - isOpen(b) || b.createdAt.localeCompare(a.createdAt)) }
  } catch (e) {
    return { items: [], error: e.message }
  }
}

/** A line of his to-do about the template: its project (lib/agents.mjs PROJECTS), or a card for the repo or one of its PRs. */
export function forTemplate(item) {
  const p = item.proposal ?? {}
  const pr = PR_URL.exec(p.pr ?? '')
  const repo = pr ? `${pr[1]}/${pr[2]}` : String(p.repo ?? '')
  return item.project === 'Cloudbeds template' || [REPO, REPO.split('/')[1]].some((r) => r.toLowerCase() === repo.toLowerCase())
}

const ABOUT = /cloudbeds|glasscombe/i
const DAYS = 14
const MAX_LINES = 15

/** The Team channel's lines (lib/channel.mjs, newest first) whose text or link names Cloudbeds or Glasscombe, the newest 15. */
export const activityOf = (lines) => lines.filter((l) => ABOUT.test(`${l.text} ${l.link}`)).slice(0, MAX_LINES)

const MAX_AGE_MS = 60_000
const kept = (globalThis.__hgmCloudbeds ??= { at: 0, github: null, reading: null })

/**
 * The tab's page: GitHub read again when `fresh` or older than a minute, one read at a time; his to-do and the channel
 * from this server each time.
 */
export async function cloudbeds({ fresh = false, run = gh, now = Date.now() } = {}) {
  if (!kept.github || fresh || now - kept.at >= MAX_AGE_MS) {
    kept.reading ??= Promise.all([readProgress(run), readPrs(run)])
      .then(([progress, prs]) => {
        kept.github = { progress, prs }
        kept.at = Date.now()
      })
      .finally(() => (kept.reading = null))
    await kept.reading
  }
  return {
    repo: REPO_URL,
    at: new Date(kept.at).toISOString(),
    waiting: myTodo(now).filter(forTemplate),
    ...kept.github,
    activity: activityOf(channelLines(DAYS * 24, now)),
  }
}
