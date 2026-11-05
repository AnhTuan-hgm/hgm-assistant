import { devFor } from './agents.mjs'
import { brainForChat } from './brain.mjs'
import { post } from './channel.mjs'
import { getChat, listChats, saveChat } from './chats.mjs'
import { dismissedKeys } from './dismissed.mjs'
import { PR_URL, gh, pushLive } from './push.mjs'
import { HUB_REPO, TZ } from './settings.mjs'

/**
 * The Review list on the AI page (AnhTuan, 2026-10-30): every open PR in the team's repos, read with gh on the server,
 * oldest first, each with its developer (lib/agents.mjs devFor), a line from its body, the screenshots in it, and whether
 * it conflicts with its base. The team's repos are the hub and every repo of the hgmwebteam org: hgm-doc,
 * HiddenGem-Media, VSL-LANDINGPAGE and the client sites. Push live there goes through lib/push.mjs pushLive, the same
 * check as a Push live card, so a PR that touches a booking or money flow is still refused and goes to Leshan.
 */
const HUB = HUB_REPO
const ORG = 'hgmwebteam'
export const teamRepo = (repo) => repo.toLowerCase() === HUB.toLowerCase() || repo.toLowerCase().startsWith(`${ORG}/`)

/** The first line of a PR body that says something: no heading, image, code fence or the Claude Code footer. */
export function summaryOf(body = '') {
  for (const raw of body.split('\n')) {
    if (/^\s*(#|```|🤖|Co-Authored-By)/.test(raw)) continue
    const line = raw
      .replace(/!\[[^\]]*\]\([^)]*\)|<[^>]+>/g, '')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/^[\s>*+-]+|\*\*|__|`/g, '')
      .trim()
    if (line) return line.length > 160 ? `${line.slice(0, 160).trimEnd()}…` : line
  }
  return ''
}

// A screenshot in a team repo, as a /fix job links it (lib/brain.mjs FIX_CHECK: .../blob/<sha>/.pr-shots/<file>?raw=true)
// or raw.githubusercontent.com does. The repos are private, so the page cannot load these itself: app/api/review/shot
// reads them with gh. Only raster images: an SVG served from the screen's own origin could run script there.
const BLOB = /^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)\/(?:blob|raw)\/([\w.-]+)\/([\w.%/-]+\.(png|jpe?g|gif|webp))(\?raw=true)?$/i
const RAW = /^https:\/\/raw\.githubusercontent\.com\/([\w.-]+\/[\w.-]+)\/([\w.-]+)\/([\w.%/-]+\.(png|jpe?g|gif|webp))$/i
export const TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' }

/** Where a team repo's screenshot lives ({ repo, ref, path, type }), or null for any other link. */
export function shotFile(url) {
  const m = BLOB.exec(url) ?? RAW.exec(url)
  if (!m || !teamRepo(m[1]) || m[3].split('/').includes('..')) return null
  return { repo: m[1], ref: m[2], path: m[3], type: TYPES[m[4].toLowerCase()] }
}

/** The screenshot's bytes, through GitHub's API with the server's gh sign-in. */
export const shotBytes = ({ repo, ref, path }, run = gh) =>
  run(['api', '-H', 'Accept: application/vnd.github.raw', `repos/${repo}/contents/${path}?ref=${ref}`], 'buffer')

const IMG = /!\[([^\]]*)\]\((https:\/\/[^)\s]+)[^)]*\)|<img[^>]*\bsrc="(https:\/\/[^"]+)"/g
/**
 * The images in a PR body, a few: `src` what the page loads (a team repo's through the screen), `href` the original,
 * `alt` its markdown label ("AI page, desktop").
 */
export const shotsOf = (body = '') =>
  [...body.matchAll(IMG)].slice(0, 6).map((m) => {
    const href = m[2] ?? m[3]
    return { href, src: shotFile(href) ? `/api/review/shot?u=${encodeURIComponent(href)}` : href, alt: m[1] ?? '' }
  })

/** One open PR as the list shows it. `dev` is the developer's agent id. */
export function reviewItem(repo, p) {
  return {
    url: p.url,
    repo,
    number: p.number,
    title: p.title,
    createdAt: p.createdAt,
    draft: Boolean(p.isDraft),
    conflict: p.mergeable === 'CONFLICTING', // UNKNOWN while GitHub works it out: no flag until the next read
    dev: devFor(repo.split('/')[1]).toLowerCase(),
    summary: summaryOf(p.body),
    shots: shotsOf(p.body),
  }
}

/**
 * Every open PR in the team's repos, oldest first. A search finds which org repos have one, then each repo's list gives
 * the body and mergeable state the search does not; a repo that cannot be read is named in `errors`, not fatal.
 */
export async function readReview(run = gh) {
  const found = JSON.parse(await run(['search', 'prs', '--owner', ORG, '--state', 'open', '--limit', '100', '--json', 'repository']))
  const repos = [...new Set([HUB, ...found.map((p) => p.repository.nameWithOwner)])]
  const lists = await Promise.allSettled(
    repos.map(async (repo) => {
      const prs = JSON.parse(await run(['pr', 'list', '-R', repo, '--state', 'open', '--limit', '100', '--json', 'number,title,url,createdAt,isDraft,body,mergeable']))
      return prs.map((p) => reviewItem(repo, p))
    }),
  )
  return {
    items: lists.flatMap((l) => (l.status === 'fulfilled' ? l.value : [])).sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    errors: lists.flatMap((l, i) => (l.status === 'rejected' ? [`${repos[i]}: ${l.reason.message}`] : [])),
  }
}

// The last read, kept a minute so the page and its Push live agree on what is listed; one read at a time.
const MAX_AGE_MS = 60_000
const kept = (globalThis.__hgmReview ??= { at: 0, list: null, reading: null })

/**
 * The last read as the page gets it: without the PRs he took off the list with the × on their row (AnhTuan's Loom,
 * 2026-11-05), kept as `review:<url>` in lib/dismissed.mjs. Only the list: the PR stays open on GitHub.
 */
function shown() {
  const gone = dismissedKeys()
  return { ...kept.list, items: kept.list.items.filter((p) => !gone.has(`review:${p.url}`)), at: new Date(kept.at).toISOString() }
}

/** The list, read again when `fresh` or older than a minute. */
export async function review({ fresh = false, run = gh, now = Date.now() } = {}) {
  if (kept.list && !fresh && now - kept.at < MAX_AGE_MS) return shown()
  kept.reading ??= readReview(run)
    .then((list) => {
      kept.list = list
      kept.at = Date.now()
    })
    .finally(() => (kept.reading = null))
  await kept.reading
  return shown()
}

/**
 * His Push live on a listed PR: only one the list holds (read on this server, never a link from the request alone), then
 * lib/push.mjs pushLive, which refuses a closed or draft PR and one that touches a booking or money flow. A Push live card
 * for the same PR in any chat is marked pushed too, so its dot and line say done, and its agent hears of it next turn.
 */
export async function pushListed(url, { push = pushLive, now = new Date() } = {}) {
  const listed = PR_URL.test(url) && kept.list?.items.find((p) => p.url === url)
  if (!listed) throw new Error('That PR is not on the Review list now. Read the list again.')
  const pushed = await push(url)
  kept.list.items = kept.list.items.filter((p) => p.url !== url)
  const at = now.toLocaleTimeString('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' })
  const note = `AnhTuan tapped Push live on ${url} in the Review list at ${at}. ${pushed.said}`
  for (const { id } of listChats()) {
    const chat = brainForChat(id)?.chat ?? getChat(id)
    const cards = (chat?.turns ?? []).filter((t) => t.proposal?.kind === 'push' && t.proposal.pr.toLowerCase() === url.toLowerCase() && !t.proposal.pushed)
    if (!cards.length) continue
    for (const t of cards) t.proposal.pushed = pushed
    chat.notes = [...(chat.notes ?? []), note]
    saveChat(chat)
  }
  post({ agent: listed.dev ?? '', text: `AnhTuan pushed live "${listed.title}" from the Review list. ${pushed.said}`, link: url }) // the Team channel (lib/channel.mjs)
  return pushed
}
