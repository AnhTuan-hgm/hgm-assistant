import { execFile } from 'node:child_process'
import { HUB_ROOT } from './brain.mjs'
import { pulled } from './restart.mjs'
import { HUB_REPO, NO_MONEY_FLOW as NO_MONEY_REPOS } from './settings.mjs'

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
const HUB = HUB_REPO.toLowerCase()
// ponytail: repos named as having no booking or money flow, not a list of client sites, so a client repo nobody added
// is still checked. The hub and the repos in screen/settings.json noMoneyFlow (the portal's two remotes, Aranya-Stays
// and Gillian's AI team); any other repo gets the check. Aranya-Stays takes no real bookings or payments yet, so its
// booking and checkout pages are mockups (AnhTuan, 2026-10-30); it comes out of that list once Aranya takes real bookings
// or gets a Stripe key. Gillian---Ai-Team is Gillian's own AI team setup, text and settings only: "Gillian's AI team repo
// has no money flow" (AnhTuan, 2026-11-04). Template---Cloudbeds stays in the list though the team now builds its booking
// and payment, in test mode only (Stripe test keys, Cloudbeds sandbox or a mock; AnhTuan, 2026-11-18, Leshan out of it):
// pushLive gates it on TESTED instead, until AnhTuan puts a live key on for a client he names.
const NO_MONEY_FLOW = new Set([HUB, ...NO_MONEY_REPOS.map((slug) => slug.toLowerCase())])
const TEST_MODE_REPO = 'hgmwebteam/template---cloudbeds'

/** Whether a PR body has a "## Tested in test mode" section with something in it (what ran). */
export const testedInTestMode = (body = '') =>
  Boolean(/^##[ \t]+Tested in test mode[ \t]*$([\s\S]*?)(?=^#{1,2}[ \t]|(?![\s\S]))/im.exec(body)?.[1].trim())

// What a code change that starts on its own may not name, beyond a booking or money flow (MONEY_PATH, MONEY_LINE): auth,
// secrets, env values and SQL (AnhTuan's Loom, 2026-11-02).
// ponytail: words again, and the cheap side once more: a false alarm ("Facebook" names "book") only waits for his Run.
const NOT_ON_ITS_OWN = /\b(auth(entic\w*|ori[sz]\w*)?|oauth|log[ -]?in|sign[ -]?in|passwords?|secrets?|credentials?|api[ _-]?keys?|env|environment variables?|\w*sql|migrations?)\b/i

/**
 * Whether a code change card starts its /fix job at once, as if he tapped Run (AnhTuan's Loom, 2026-11-02, "simple code
 * changes run on their own"): its size is simple, it answers his own message (`his`: not a work turn, a queue item, a
 * scheduled run or a handoff he did not start), its ask names no booking or money flow, auth, secrets, env or SQL, and
 * its repo is one this check names as having no booking or money flow, so a client website's card always waits for his
 * Run. Push live stays his tap for every PR, made in advance on the card at most (pushPreapproved), but a repo's in
 * settings.json autoPushLive, whose jobs are pre-approved as they start (lib/brain.mjs #startFix).
 */
export function runsOnItsOwn(card, his) {
  const repo = String(card.repo ?? '').toLowerCase()
  return (
    card.kind === 'fix' && card.size === 'simple' && his === true &&
    ![MONEY_PATH, MONEY_LINE, NOT_ON_ITS_OWN].some((words) => words.test(card.ask ?? '')) &&
    [...NO_MONEY_FLOW].some((slug) => slug.split('/')[1] === repo)
  )
}

/** gh's output, as text or, with `encoding` 'buffer', as bytes (a screenshot, lib/review.mjs). GH_BIN: a fake gh in tests. */
export const gh = (args, encoding = 'utf8') =>
  new Promise((resolve, reject) =>
    execFile(process.env.GH_BIN || 'gh', args, { encoding, timeout: 120_000, maxBuffer: 50 * 1024 * 1024 }, (err, out, errOut) =>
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

/**
 * What the card shows: the PR's title and state, and where it touches a booking or money flow. `body` is for its
 * screenshots (app/api/push-live shotsOf), which the card shows; the body itself never goes to the page.
 */
export async function prInfo(url, run = gh) {
  if (!PR_URL.test(url)) throw new Error('That is not a GitHub pull request link.')
  const [, owner, repo] = PR_URL.exec(url)
  const j = JSON.parse(await run(['pr', 'view', url, '--json', 'title,state,mergedAt,closedAt,isDraft,body']))
  const checked = j.state === 'OPEN' && !NO_MONEY_FLOW.has(`${owner}/${repo}`.toLowerCase())
  const money = checked ? moneyHits(await run(['pr', 'diff', url])) : []
  return { title: j.title, state: j.state, mergedAt: j.mergedAt || null, closedAt: j.closedAt || null, draft: Boolean(j.isDraft), money, body: j.body ?? '' }
}

/**
 * A Push live card with no stamp whose PR GitHub (`info`, from prInfo) shows merged or closed outside it (AnhTuan,
 * 2026-11-05: Mike's card for HiddenGem-Media #185, merged on GitHub at 10:42 AM, still asked for Push live): stamped
 * pushed when merged, cancelled when closed without merging, so My to-do, the dots and the Needs you row drop it. A card
 * he pushed or cancelled himself stays as it is. True when it wrote a stamp.
 */
export function settleCard(card, info) {
  if (card.pushed || card.cancelled) return false
  if (info.state === 'MERGED') card.pushed = { mergedAt: info.mergedAt, said: 'It was merged already.' }
  else if (info.state === 'CLOSED') card.cancelled = info.closedAt || new Date().toISOString()
  else return false
  return true
}

/**
 * The hub's live checkout pulled, when it is on main with nothing uncommitted; else why not (another session's branch, a
 * merge left unfinished). A pull that stops on a conflict is backed out with `git merge --abort`, safe as the pull only
 * runs on a clean tree, so the live screen is never left half-merged (Olivia's daily review, 2026-11-02: the pull after
 * #174 stopped on CLAUDE.md, so #173, #175 and #176 were never pulled). Its line says what the pull needs (lib/restart.mjs):
 * a reload, a restart the screen makes itself once nothing runs, or npm install and a restart of his. `pr`: the PR pulled.
 */
export async function pullHub(pr = '', run = git) {
  const branch = await run(['branch', '--show-current'])
  if (branch !== 'main') return `The live screen is on ${branch || 'no branch'} now, so it was not pulled.`
  const conflicts = async () => (await run(['diff', '--name-only', '--diff-filter=U'])).split('\n').filter(Boolean).join(', ')
  if (await run(['rev-parse', '-q', '--verify', 'MERGE_HEAD']).catch(() => '')) {
    const files = await conflicts()
    return `A merge into the live screen is unfinished${files ? ` (conflict in ${files})` : ''}, so it was not pulled.`
  }
  if (await run(['status', '--porcelain', '--untracked-files=no'])) return 'The live screen has changes not committed, so it was not pulled.'
  const before = await run(['rev-parse', 'HEAD'])
  try {
    await run(['pull', '--no-rebase', '--no-edit', 'origin', 'main'])
  } catch (err) {
    const files = await conflicts()
    if (!files) throw err
    await run(['merge', '--abort'])
    return `The pull into the live screen stopped on a conflict in ${files}, so nothing changed.`
  }
  return pulled((await run(['diff', '--name-only', before, 'HEAD'])).split('\n').filter(Boolean), pr)
}

/** Merge exactly this PR (squash) if it is open, not a draft and clear of booking and money; then what happened. */
export async function pushLive(url, { run = gh, pull = pullHub } = {}) {
  const info = await prInfo(url, run)
  if (info.state === 'MERGED') return { mergedAt: info.mergedAt, said: 'It was merged already.' }
  if (info.state !== 'OPEN') throw new Error(`This PR is ${info.state.toLowerCase()}, so there is nothing to push live.`)
  if (info.draft) throw new Error('This PR is still a draft.')
  if (info.money.length) throw new Error(`This PR touches a booking or money flow (${info.money.join(', ')}), so it goes to Leshan, not live from here.`)
  const [, owner, repo] = PR_URL.exec(url)
  if (`${owner}/${repo}`.toLowerCase() === TEST_MODE_REPO) {
    const hits = moneyHits(await run(['pr', 'diff', url]))
    if (hits.length && !testedInTestMode(JSON.parse(await run(['pr', 'view', url, '--json', 'body'])).body)) {
      throw new Error(`This PR touches booking or payment (${hits.join(', ')}) and its body has no "## Tested in test mode" section listing what ran, so it is not pushed live.`)
    }
  }
  await run(['pr', 'merge', url, '--squash'])
  const said = `${owner}/${repo}`.toLowerCase() === HUB ? await pull(url) : 'Netlify builds main; it is live once that deploy finishes.'
  return { mergedAt: new Date().toISOString(), said }
}

// ponytail: words again. A body that says "do not merge" or "don't merge" anywhere, in a quote or a plan too, keeps a
// pre-approved PR for his own tap, the cheap side.
const DO_NOT_MERGE = /\bdo(?:\s+not|n['’]?t)\s+merge\b/i

/**
 * His Push live tap made in advance (Run & push live, or Push live when done, on a code change card; AnhTuan's Loom,
 * 2026-11-26: "can we have a button just like pre-approved"): the PR its job ended with, merged exactly as his tap on its
 * Push live card does (pushLive, its booking and money refusal, testedInTestMode and the hub's pull), unless its body says
 * do not merge yet or it has a merge conflict. Throws why not, which the card shows.
 */
export async function pushPreapproved(url, { run = gh, pull = pullHub } = {}) {
  if (!PR_URL.test(url)) throw new Error('That is not a GitHub pull request link.')
  const { body, mergeable } = JSON.parse(await run(['pr', 'view', url, '--json', 'body,mergeable']))
  if (DO_NOT_MERGE.test(body ?? '')) throw new Error('Its body says do not merge yet.')
  if (mergeable === 'CONFLICTING') throw new Error('It has a merge conflict.')
  return pushLive(url, { run, pull })
}
