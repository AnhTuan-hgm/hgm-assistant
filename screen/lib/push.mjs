import { execFile } from 'node:child_process'
import { HUB_ROOT } from './brain.mjs'

/**
 * Push live from the screen (AnhTuan's Looms, 2026-10-28: "I want to give you a permission to merge and push live", then
 * "for all repos, the only thing is any deploy related to money flow and booking flow need to avoid"). Only his tap on a
 * Push live card merges, and only the PR the card names (a squash merge, like push live in the terminal). A PR that
 * touches a booking or money flow is refused and goes to Leshan. The hub's own repo is pulled into the live checkout
 * after its merge; a site deploys from main on Netlify by itself. The booking and money check is for client websites,
 * where guests book: hgm-doc (hgmportal.com) skips it, as the portal has no booking or money flow (AnhTuan, 2026-10-29),
 * and so does the hub itself, which has none either; its own rules text names those words (AnhTuan, 2026-10-29).
 */
export const PR_URL = /^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)\/pull\/(\d+)$/
// ponytail: words, not meaning. A file whose path names a booking or money flow, or a changed line that names payment,
// checkout, pricing, deposits or refunds, stops the merge; a false alarm sends a safe PR to Leshan, the cheap side. A Run
// step card (lib/steps.mjs) is checked against both.
export const MONEY_PATH = /book(ing)?|availab|check-?out|payment|stripe|paypal|price|pricing|deposit|refund|invoice|coupon|discount|cart|reserv/i
export const MONEY_LINE = /\b(payments?|payment_?intent|stripe|paypal|check-?out|pric(e|es|ing)|deposits?|refunds?|invoices?|charge[sd]?|amount_total|booking_?(engine|widget|form|url)|availability)\b/i
const HUB = 'anhtuan-hgm/hgm-assistant'
// ponytail: repos named as having no booking or money flow, not a list of client sites, so a client repo nobody added
// is still checked. The hub and the portal's two remotes; any other repo gets the check. Aranya-Stays takes no real
// bookings or payments yet, so its booking and checkout pages are mockups (AnhTuan, 2026-10-30); it comes out of
// this list once Aranya takes real bookings or gets a Stripe key.
const NO_MONEY_FLOW = new Set([HUB, 'hgmwebteam/hgm-doc', 'anhtuanbui-design/hgm-doc', 'hgmwebteam/aranya-stays'])

/** gh's output, as text or, with `encoding` 'buffer', as bytes (a screenshot, lib/review.mjs). */
export const gh = (args, encoding = 'utf8') =>
  new Promise((resolve, reject) =>
    execFile('gh', args, { encoding, timeout: 120_000, maxBuffer: 50 * 1024 * 1024 }, (err, out, errOut) =>
      err ? reject(new Error(String(errOut || err.message).trim().split('\n').pop())) : resolve(out),
    ),
  )
const git = (args) =>
  new Promise((resolve, reject) =>
    execFile('git', ['-C', HUB_ROOT, ...args], { timeout: 120_000 }, (err, out, errOut) =>
      err ? reject(new Error(String(errOut || err.message).trim().split('\n').pop())) : resolve(out.trim()),
    ),
  )

/** The changed files and lines of a diff that name a booking or money flow, a few of them. */
export function moneyHits(diff) {
  const hits = []
  for (const line of diff.split('\n')) {
    const file = /^diff --git a\/(\S+)/.exec(line)?.[1]
    const changed = /^[+-](?![+-]{2})/.test(line)
    if ((file && MONEY_PATH.test(file)) || (changed && MONEY_LINE.test(line))) hits.push((file ?? line).slice(0, 140))
    if (hits.length >= 5) break
  }
  return hits
}

/** What the card shows: the PR's title and state, and where it touches a booking or money flow. */
export async function prInfo(url, run = gh) {
  if (!PR_URL.test(url)) throw new Error('That is not a GitHub pull request link.')
  const [, owner, repo] = PR_URL.exec(url)
  const j = JSON.parse(await run(['pr', 'view', url, '--json', 'title,state,mergedAt,isDraft']))
  const checked = j.state === 'OPEN' && !NO_MONEY_FLOW.has(`${owner}/${repo}`.toLowerCase())
  const money = checked ? moneyHits(await run(['pr', 'diff', url])) : []
  return { title: j.title, state: j.state, mergedAt: j.mergedAt || null, draft: Boolean(j.isDraft), money }
}

/** The hub's live checkout pulled, when it is on main with nothing uncommitted; else why not (another session's branch). */
async function pullHub(run = git) {
  const branch = await run(['branch', '--show-current'])
  if (branch !== 'main') return `The live screen is on ${branch || 'no branch'} now, so it was not pulled.`
  if (await run(['status', '--porcelain', '--untracked-files=no'])) return 'The live screen has changes not committed, so it was not pulled.'
  await run(['pull', '--no-rebase', '--no-edit', 'origin', 'main'])
  return 'Pulled into the live screen: page changes show on reload, server changes wait for a restart.'
}

/** Merge exactly this PR (squash) if it is open, not a draft and clear of booking and money; then what happened. */
export async function pushLive(url, { run = gh, pull = pullHub } = {}) {
  const info = await prInfo(url, run)
  if (info.state === 'MERGED') return { mergedAt: info.mergedAt, said: 'It was merged already.' }
  if (info.state !== 'OPEN') throw new Error(`This PR is ${info.state.toLowerCase()}, so there is nothing to push live.`)
  if (info.draft) throw new Error('This PR is still a draft.')
  if (info.money.length) throw new Error(`This PR touches a booking or money flow (${info.money.join(', ')}), so it goes to Leshan, not live from here.`)
  await run(['pr', 'merge', url, '--squash'])
  const [, owner, repo] = PR_URL.exec(url)
  const said = `${owner}/${repo}`.toLowerCase() === HUB ? await pull() : 'Netlify builds main; it is live once that deploy finishes.'
  return { mergedAt: new Date().toISOString(), said }
}
