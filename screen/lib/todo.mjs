import { AGENTS, agentOf, emmaAsk, emmaKey, emmaLine, makerOf, projectOf } from './agents.mjs'
import { dailyChatId, getChat, listChats } from './chats.mjs'
import { dismissedKeys, doneLines, timeOf } from './dismissed.mjs'
import { emmaInbox } from './emma.mjs'
import { PR_LINK, commandTitle, fixTitle, stepTitle } from './proposal.mjs'
import { roomOf } from './rooms.mjs'
import { stoppedAgents } from './stop.mjs'

/**
 * His to-do from the AI team, one list (AnhTuan's Loom, 2026-10-28: "if somebody is waiting for something from me, I
 * should have my own to-do list, one column"): what an agent's last reply says it needs from him (its needs block, lib/
 * proposal.mjs), a card still waiting for his Run or Send, and what Emma found that is not only the team's. Newest first.
 */
// ponytail: a need counts while it is on a chat's last reply (nothing he wrote after it) and for 3 days, like the dots
// (lib/agent-status.mjs); a "done" tick would make it exact.
const RECENT_MS = 3 * 24 * 3600_000
const TAP_NEED = /^Tap (Run|Send|Push live|Agree)\b/

/** A card past his tap: ran, sent, pushed, cancelled, refused or replaced by a newer card for its repo (lib/proposal.mjs replaceCards). */
const settled = (p) => Boolean(p && (p.ran || p.sent || p.pushed || p.cancelled || p.refused || p.replaced))

/**
 * Whether a line of his to-do holds its agent: a card waiting for his tap that showed less than 12 hours ago. While one
 * does, they take nothing of their own (lib/work.mjs) or from his Queue (lib/queue.mjs), and for Cooper, Lucy or Noah the
 * Design sync waits (lib/design-sync.mjs), so their cards do not pile up on him (his ask to Olivia, 2026-10-28), and its
 * line carries `holds`, which puts it first on Needs you (myTodo, below). Past that they work again, and the card stays
 * here for its 3 days (Olivia's daily review, 2026-11-24: three cards from Sunday and Monday kept Lucas, Emma and the
 * Design sync idle all of Tuesday). A card of the Daily chat (`daily`, myTodo) holds nobody: that chat is Sophia's since
 * #340, and its line's time is the chat's last run, so each loop draft held her 12 hours from every run, first on Needs you
 * and keeping her To-do list from starting (Olivia's daily review, 2026-12-04). It stays a plain Send line. So does her
 * 10 AM Daily report's card (`daily` on the card, lib/daily.mjs place; AnhTuan, 2026-12-08).
 */
export const HOLD_MS = 12 * 3600_000
export const holds = (item, now = Date.now()) => Boolean(item.card) && !item.daily && now - Date.parse(item.at) < HOLD_MS

/**
 * The line of a card waiting for his tap, keyed by the card itself, so his × puts away that card and never a later one in
 * the same chat (keyed by the chat until 2026-11-11, one × on the Design room hid its cards for 14 days). `project`: from
 * the card's repo (a client site's repo is its own project).
 */
function cardItem(p, base) {
  const text =
    p.kind === 'fix' ? `Tap Run on the code change for ${p.repo}: ${fixTitle(p.ask)}`
    : p.kind === 'push' ? `Tap Push live on ${p.title || p.pr}`
    : p.kind === 'step' ? `Tap Run on the live step: ${stepTitle(p)}`
    : p.kind === 'command' ? `Tap Agree on the command card: ${commandTitle(p)}`
    : 'Check the Chat draft and tap Send'
  return { ...base, key: `${base.chat}-card-${p.id}`, text, focus: text, project: p.repo ? projectOf(p.repo) || p.repo : '', card: true, proposal: p, ...(p.daily && { daily: true }) }
}

export function myTodo(now = Date.now()) {
  const items = []
  const daily = dailyChatId()
  for (const item of listChats()) {
    const agent = agentOf(item.agent)
    if (!agent) continue
    const chat = getChat(item.id)
    const last = chat?.turns.at(-1)
    // `daily`: a line of the Daily chat (lib/loop.mjs), whose card holds nobody (holds, above)
    const base = { agent: agent.id, name: agent.name, chat: item.id, at: chat?.updatedAt ?? '', ...(item.id === daily && { daily: true }) }
    // A meeting room's newest fix card that waits, on whichever turn it is: in the Design sync Lucy and Noah speak after
    // Cooper (lib/design-sync.mjs), and a later sync or a message of his comes after Noah, so it is seldom the last reply.
    const open = chat?.turns.findLast((t) => t.proposal?.kind === 'fix' && !settled(t.proposal))
    if (open && open !== last && Date.parse(open.at) >= now - RECENT_MS && roomOf(item.id)) items.push(cardItem(open.proposal, { ...base, at: open.at }))
    if (last?.role !== 'assistant' || now - Date.parse(chat.updatedAt) > RECENT_MS) continue
    // `project`: what the line is about (lib/agents.mjs projectOf), from its own words; a card from its repo. Not from
    // the chat's other cards: a chat moves between jobs.
    // a "Tap Run/Send/Push live/Agree" need is past once its turn's card is settled
    const p = last.proposal
    for (const [i, need] of (last.needs ?? []).entries()) {
      if (settled(p) && TAP_NEED.test(need)) continue
      items.push({ ...base, key: `${chat.id}-n${i}`, text: need, focus: need, project: projectOf(need) })
    }
    if (p && !settled(p)) items.push(cardItem(p, base))
  }
  // `focus` is the part of `text` he acts on, which the page highlights (AnhTuan's Loom, 2026-10-28: "highlight the
  // text whatever you want me to read and focus"); `ask` is what tapping one of Emma's asks her; `card` marks a card
  // waiting for his tap, which holds its agent's own work for 12 hours (holds, above).
  // `proposal` is that card itself, so My to-do shows it with its Run or Send (AnhTuan's Loom, 2026-10-28: "if the card
  // keeps missing in the chat ... should we have a card right under my to-do list").
  const inbox = emmaInbox()
  for (const x of inbox.items) {
    if (x.owner === 'team') continue // a developer's item is his to see too (Whole team room, 2026-10-30)
    const text = emmaLine(x)
    items.push({ key: emmaKey(x), agent: 'emma', name: 'Emma', chat: '', at: x.when || inbox.checked || '', text, focus: x.next || x.what, ask: emmaAsk(x), project: projectOf(text) || x.where })
  }
  const gone = dismissedKeys() // what he ticked or removed (lib/dismissed.mjs)
  // `holds`: why a card that holds its agent goes first on Needs you, on /todo and the AI page (lib/needs-you.mjs), not
  // for an agent he stopped, who takes nothing until Start anyway (lib/stop.mjs) (Olivia's daily review, 2026-11-16:
  // Lucas's stay-saluda card held him from 10:00 AM, Emma's 10:00 AM Chat draft held her, and nothing said so); its
  // time in no-break spaces, so a phone never leaves "AM" alone on a line
  const stopped = stoppedAgents()
  const since = (i) => timeOf(i.at, now).replaceAll(' ', ' ')
  const why = (i) => (holds(i, now) && !stopped[i.agent] ? { ...i, holds: `${i.name} takes no new work until you tap or × this, since ${since(i)}` } : i)
  return items
    .filter((i) => !gone.has(i.key))
    .map(why)
    .sort((a, b) => b.at.localeCompare(a.at))
}

/**
 * The code changes that started on their own in the last 3 days (lib/push.mjs runsOnItsOwn), newest first, for the "Done
 * on its own" group of My to-do (AnhTuan's Loom, 2026-11-02), each under its maker's face: `status` 'working' until its
 * job ends, then 'done' or 'stopped', and `pr` the pull request its job opened (the Push live card it ended with, or a
 * link in its reply), `live` once that card was pushed. Its Push live card is a "Needs you" line of its own.
 */
// ponytail: a job a screen restart killed never stamps `done`, so it reads Working until its 3 days are up.
export function myAuto(now = Date.now()) {
  const items = []
  for (const item of listChats()) {
    const turns = getChat(item.id)?.turns ?? []
    for (const [i, t] of turns.entries()) {
      const p = t.proposal
      if (p?.kind !== 'fix' || !p.auto || !p.ran || now - Date.parse(p.ran) > RECENT_MS) continue
      const end = p.done ? turns.slice(i + 1).find((x) => x.job) : null
      const push = end?.proposal?.kind === 'push' ? end.proposal : null
      const maker = AGENTS.find((a) => a.name === makerOf(p))
      items.push({
        key: `${item.id}-auto-${p.id}`,
        agent: maker?.id ?? '',
        name: maker?.name ?? makerOf(p),
        chat: item.id,
        home: agentOf(item.agent)?.id ?? '', // whose chat it ran in, which a tap opens: a hub card from Sophia's runs as Olivia
        at: p.ran,
        text: `${p.repo}: ${fixTitle(p.ask)}`,
        status: !p.done ? 'working' : end?.job === 'stopped' ? 'stopped' : 'done',
        pr: push?.pr ?? PR_LINK.exec(end?.text ?? '')?.[0] ?? '',
        live: Boolean(push?.pushed),
      })
    }
  }
  return items.sort((a, b) => b.at.localeCompare(a.at))
}

/**
 * The lines of his to-do he ticked done in the last 3 days, newest first, for the Done fold of My to-do (app/todo)
 * (AnhTuan's Loom "Sticky To Do List and Portal Fix", 2026-10-29). Whose each was comes from its key: Emma's own, or the
 * chat it came from; an agent's Asana task, report or idea is not one of his to-do lines. A step of Sophia's he ticked
 * puts all its lines away with her text, so that text shows once. `note`: "Already done …" on a line that went with no
 * tick (lib/dismissed.mjs alreadyDone).
 */
export function myDone(now = Date.now()) {
  const agentOfChat = new Map(listChats().map((c) => [c.id, c.agent]))
  const seen = new Set()
  return doneLines()
    .filter((d) => now - Date.parse(d.at) < RECENT_MS)
    .sort((a, b) => b.at.localeCompare(a.at))
    .flatMap((d) => {
      const agent = agentOf(d.key.startsWith('emma:') ? 'emma' : agentOfChat.get(d.key.replace(/-(n\d+|card(-.*)?)$/, '')))
      if (!agent || seen.has(d.text)) return []
      seen.add(d.text)
      return [{ key: d.key, agent: agent.id, name: agent.name, at: d.at, text: d.text, ...(d.note && { note: d.note }) }]
    })
}
