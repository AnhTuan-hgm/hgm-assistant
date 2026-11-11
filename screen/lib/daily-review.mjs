import { agentOf, devFor, makerOf } from './agents.mjs'
import { torontoDay } from './asana.mjs'
import { createBrain, getBrain } from './brain.mjs'
import { getChat, listChats } from './chats.mjs'
import { listGroups } from './groups.mjs'
import { commandTitle, fixTitle, stepTitle } from './proposal.mjs'
import { TZ } from './settings.mjs'
import { prStates, summaryLines } from './summary.mjs'

/**
 * Olivia's daily review (AnhTuan, 2026-10-30): weekdays at 4 PM the loop (lib/loop.mjs reviewTick) starts one turn of hers
 * in a new chat of her own titled "Daily review", in the AI group. It hands her the team's day as the screen recorded it:
 * the reports and the code changes he ran (lib/summary.mjs summaryLines), each card that waited on him and for how long,
 * which shows the PRs opened (a Push live card) and pushed live, and those PRs as GitHub has them now. She answers with
 * the day's three biggest slowdowns and at most three fixes, the top one as a fix card when it is code. Nobody asked, so
 * the reply shows unspoken (a scheduled turn), and like any turn of hers it reports to Sophia (lib/brain.mjs).
 */
export const REVIEW_TITLE = 'Daily review'
export const REVIEW_ASK = [
  "Daily review, 4 PM: what slowed the team down today? The day's reports, code changes, PRs and the cards that waited on AnhTuan came with this message.",
  'Give the three biggest slowdowns, each with its evidence: who, what, the times or the PR, checked against the PR or the page when you can.',
  'Then at most three fixes, the most valuable first, each naming who does it and the one change.',
  'When the top fix is a code change, end with it as a fix card; nothing else gets a card.',
].join(' ')

// ponytail: cards in chats saved in the last 3 days, like his to-do (lib/todo.mjs); one older and tapped today is missed.
const RECENT_MS = 3 * 24 * 3600_000
const MAX_CARDS = 60
const clock = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, weekday: 'short', hour: 'numeric', minute: '2-digit' })
const at = (iso) => clock.format(new Date(iso))
const took = (from, to) => {
  const m = Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 60_000))
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`
}
const TAP = { fix: 'Run', push: 'Push live', step: 'Run', command: 'Agree' } // any other card is a Chat draft: Send

/** What a card asks of him, with whose work it is. */
function cardWhat(p) {
  if (p.kind === 'fix') return `code change for ${p.repo} (${makerOf(p)}'s): ${fixTitle(p.ask)}`
  if (p.kind === 'push') return `Push live on PR ${p.pr} (${devFor(p.pr.split('/')[4])}'s): ${p.title}`
  if (p.kind === 'step') return `live step: ${stepTitle(p)}`
  if (p.kind === 'command') return `command card: ${commandTitle(p)}`
  return 'Chat draft'
}

/**
 * The cards that waited on him, one line each, oldest first: the ones he tapped or cancelled today, with when each showed
 * and how long it waited, and the ones not tapped yet, with how long they have waited by now.
 */
export function cardLines(now = Date.now()) {
  const today = torontoDay(new Date(now).toISOString())
  const nowIso = new Date(now).toISOString()
  const lines = []
  for (const item of listChats()) {
    if (now - Date.parse(item.updatedAt) > RECENT_MS) break // newest first
    const chat = getChat(item.id)
    const where = agentOf(chat?.agent) ? `${agentOf(chat.agent).name}'s chat` : `the chat "${chat?.title || 'untitled'}"`
    for (const t of chat?.turns ?? []) {
      const p = t.proposal
      if (!p || !t.at) continue
      const tapped = p.ran || p.pushed?.mergedAt || p.sent?.createTime
      const end = tapped || p.cancelled
      if (end && torontoDay(end) !== today) continue
      const how = !end
        ? `not tapped yet, ${took(t.at, nowIso)} so far`
        : `${tapped ? `he tapped ${TAP[p.kind] ?? 'Send'}` : 'cancelled'} at ${at(end)}, ${took(t.at, end)} later`
      lines.push([t.at, `${at(t.at)} | in ${where}, ${cardWhat(p)}; ${how}`])
    }
  }
  lines.sort((a, b) => a[0].localeCompare(b[0]))
  return lines.slice(-MAX_CARDS).map(([, text]) => text)
}

/** What Olivia is handed with the ask: today's lines, the cards, and the PRs they name as GitHub has them now. */
export function reviewNotes({ day, lines, cards, prs }) {
  return [
    `The team's day (${day}, Toronto times), as the screen recorded it.`,
    'What happened, oldest first (reports, code changes he ran, Chat messages he sent, lines he ticked done):',
    ...(lines.length ? lines : ['(nothing)']),
    'Cards that waited on him (a code change for his Run, a PR for his Push live, a Chat draft for his Send), by when each showed:',
    ...(cards.length ? cards : ['(none)']),
    ...(prs.length ? ['Pull requests as they are now on GitHub (checked just now; this wins over the lines above):', ...prs] : []),
  ].join('\n')
}

/** Start today's review: a new chat of Olivia's in the AI group, one scheduled turn with the day handed to her. */
export async function startReview(now = Date.now(), view = undefined) {
  const day = torontoDay(new Date(now).toISOString())
  const { lines } = summaryLines(now, [], [day])
  const cards = cardLines(now)
  const prs = await prStates([...lines, ...cards], view)
  const ai = listGroups().find((g) => /\bai\b/i.test(g.name.replace(/_/g, ' ')))
  const brain = getBrain(createBrain(null, 'olivia', ai?.id ?? '').session)
  brain.chat.title = REVIEW_TITLE
  brain.chat.notes = [reviewNotes({ day, lines, cards, prs })] // claude gets them with the ask; the chat keeps the ask alone
  brain.ask(REVIEW_ASK, { scheduled: true, what: 'What slowed the team down today', why: 'daily review' })
  return brain
}
