import { spawn } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { doneSince, myTasks, torontoDay } from './asana.mjs'
import { CLAUDE_BIN, HUB_ROOT, askOnceArgs, brainForChat, claudeEnv } from './brain.mjs'
import { getChat, newChatId, saveChat } from './chats.mjs'
import { describeSpace, sendDraft } from './gchat.mjs'
import { listGroups, moveChat } from './groups.mjs'
import { MAX_TEXT, findProposal } from './proposal.mjs'
import { dataPath } from './settings.mjs'
import { summaryLines } from './summary.mjs'

/**
 * His daily update for the team, in the format Leshan posts his in Client Websites (AnhTuan's Loom, 2026-10-28: "the same
 * format Monday Tuesday Wednesday ... when I come to office I just review it and send it"). Sophia writes it once each
 * weekday at 10 AM (AnhTuan in Olivia's chat, 2026-12-08: "Sophia thi hang sang 10hAM write report to group 1 lan, doi a
 * duyet"; until then it was written the evening before, and again whenever her tab opened on one 30 minutes old): the loop
 * (lib/loop.mjs reportTick, startReport below) has a one-shot Sophia write it from the week's work (lib/summary.mjs lines)
 * and his open Asana tasks, and it lands as one Send card in a new chat of hers titled "Daily report" (place), on his
 * Needs you. Her Daily update tab on the AI page, and a phone's Summary page (components/daily-update.tsx), show and send
 * that same card, so it goes once; opening the tab writes nothing, and his Refresh there writes it again. Only his tap on
 * Send posts it, to Client Websites, as he left it.
 */
const file = () => process.env.DAILY_FILE ?? dataPath('daily-update.json')
export const DAILY_SPACE = process.env.DAILY_SPACE ?? 'spaces/AAAAYu0NapQ' // Client Websites, where the team posts theirs
export const REPORT_TITLE = 'Daily report'
const DAY_MS = 24 * 3600_000
const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export const addDays = (day, n) => new Date(Date.parse(`${day}T12:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10)
const weekday = (day) => new Date(`${day}T12:00:00Z`).getUTCDay()
export const dayName = (day) => NAMES[weekday(day)]

/** The day the update is for: today in Toronto, the day Sophia writes it and he sends it; on a weekend, Monday. */
export function sendDay(now = Date.now()) {
  let day = torontoDay(new Date(now).toISOString())
  while (weekday(day) === 0 || weekday(day) === 6) day = addDays(day, 1)
  return day
}

/** The days the update reports as done: this week's before the send day; on a Monday, last Friday. */
export function doneDays(day) {
  const monday = addDays(day, 1 - weekday(day))
  const days = []
  for (let d = monday; d < day; d = addDays(d, 1)) days.push(d)
  return days.length ? days : [addDays(day, -3)]
}

export function dailyPrompt({ day, done, open }) {
  const later = []
  for (let d = addDays(day, 1); weekday(d) >= 1 && weekday(d) <= 5; d = addDays(d, 1)) later.push(dayName(d))
  return [
    `Write AnhTuan's daily update for the HiddenGem team's Client Websites space in Google Chat, to post on the morning of ${dayName(day)} ${day}.`,
    'Answer with the message only, in exactly this shape, nothing before or after it:',
    'Good morning, everyone. Please see my daily updates.',
    '',
    '`Objectives for the week:`',
    '• [*Project*] objective   (2 to 4, from the week\'s work and his open tasks)',
    '',
    ...doneDays(day).flatMap((d) => [`\`${dayName(d)}:\``, '• [*Project*] – what got done – Done ✅   (or – In Progress 🔃 for what was started and is not finished)', '']),
    '---',
    `\`${dayName(day)} (Today):\``,
    '• [*Project*] – what he works on today: his tasks due today and what is still in progress',
    '',
    ...later.flatMap((d) => [`\`${d}:\``, '• [*Project*] – what is planned, from his tasks due that day', '']),
    "Let me know if there's anything I can help with. Have a great day, everyone!",
    '',
    'Project is the client or product in a few words (HGM Portal, Stay on 30a, Aranya Stays, hiddengem.media, Internal). Each item is one short line a teammate understands; at most 6 a day, small ones merged. Work on his own assistant screen (hgm-assistant) is one [*Internal*] line at most. A day with nothing goes out. Answer from the lines below alone; do not look anything up.',
    'What got done, by day (Toronto times):',
    ...(done.length ? done : ['(nothing recorded)']),
    'His open Asana tasks (due | projects | task):',
    ...(open.length ? open : ['(none due this week)']),
  ].join('\n')
}

// { for: day, at, id: its card's id, space, text, chat: its Daily report chat, sent? }; one written before the card
// (2026-12-08) has no chat
function readKept() {
  try {
    const kept = JSON.parse(fs.readFileSync(file(), 'utf8'))
    return typeof kept?.text === 'string' ? kept : null
  } catch {
    return null
  }
}

function keep(kept) {
  fs.mkdirSync(path.dirname(file()), { recursive: true, mode: 0o700 })
  const tmp = `${file()}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(kept), { mode: 0o600 })
  fs.renameSync(tmp, file())
}

/** The draft's card in its Daily report chat, the live chat when a page has it open (as app/api/chat-send finds it); else null. */
function cardOf(kept) {
  const chat = kept?.chat ? (brainForChat(kept.chat)?.chat ?? getChat(kept.chat)) : null
  const card = findProposal(chat, kept?.id)
  return card ? { chat, card } : null
}

/**
 * The update as his one Send card. The day's card, still unsent, takes the new text (his Refresh). Otherwise a new chat of
 * Sophia's titled "Daily report", in the AI group, holds it, and an earlier day's card still unsent is put away: replaced,
 * and cancelled, so it shows no Send (components/draft-card.tsx). One sent meanwhile stays the day's: it went once.
 * `daily` on the card: it holds nobody (lib/todo.mjs holds), and its Send closes none of Emma's items in Client Websites
 * (app/api/chat-send).
 */
export function place(text, day, now = Date.now()) {
  const at = new Date(now).toISOString()
  const kept = readKept()
  const old = cardOf(kept)
  if (kept?.for === day && (old?.card.sent || kept.sent)) return
  if (old && !old.card.sent && !old.card.cancelled && !old.card.replaced) {
    if (kept.for === day) {
      old.card.text = text
      saveChat(old.chat)
      return keep({ ...kept, at, text })
    }
    old.card.replaced = old.card.cancelled = at
    saveChat(old.chat)
  }
  const id = crypto.randomUUID()
  const turn = { role: 'assistant', text: `Your daily update for ${dayName(day)}, to Client Websites. It goes only when you tap Send.`, at, proposal: { id, kind: 'chat', space: DAILY_SPACE, text, daily: true } }
  const chat = { id: newChatId(), title: REPORT_TITLE, agent: 'sophia', createdAt: at, updatedAt: at, claudeSessionId: '', turns: [turn] }
  saveChat(chat)
  const ai = listGroups().find((x) => /\bai\b/i.test(x.name.replace(/_/g, ' '))) // the AI group, as lib/leshan.mjs finds it
  if (ai) moveChat(chat.id, ai.id)
  keep({ for: day, at, id, space: DAILY_SPACE, text, chat: chat.id })
}

// One run at a time; survives Next dev hot reloads via globalThis.
const g = globalThis
g.__hgmDaily ??= { running: null, error: '' }

function ask(prompt) {
  return new Promise((resolve) => {
    const job = spawn(CLAUDE_BIN, askOnceArgs('sophia', prompt), { cwd: HUB_ROOT, env: claudeEnv(), stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    job.stdout.setEncoding('utf8').on('data', (d) => (out += d))
    job.stderr.setEncoding('utf8').on('data', (d) => console.error('[daily]', String(d).trim()))
    const stop = setTimeout(() => job.kill(), 4 * 60_000) // a stuck run must not hold the update forever
    const done = (why) => {
      clearTimeout(stop)
      let text = ''
      try {
        text = String(JSON.parse(out).result ?? '').trim().replace(/^```\w*\n?|\n?```$/g, '').trim()
      } catch {}
      resolve({ text: text.slice(0, MAX_TEXT), why })
    }
    job.on('error', (err) => done(`Sophia could not start: ${err.message}`))
    job.on('exit', (code) => done(code ? `Sophia stopped early (${code}).` : ''))
  })
}

async function make(now) {
  const day = sendDay(now)
  const days = doneDays(day)
  let tasks = []
  let open = []
  try {
    tasks = await doneSince(new Date(`${days[0]}T04:00:00Z`).toISOString()) // that day's midnight in Toronto, or an hour before
    const end = addDays(day, 5 - weekday(day))
    open = (await myTasks())
      .filter((t) => t.due && torontoDay(t.due) <= end)
      .sort((a, b) => a.due.localeCompare(b.due))
      .slice(0, 40)
      .map((t) => `${torontoDay(t.due) < day ? `late, was due ${torontoDay(t.due)}` : `${dayName(torontoDay(t.due))} ${torontoDay(t.due)}`} | ${t.projects.join(', ') || '-'} | ${t.name}`)
  } catch (err) {
    g.__hgmDaily.error = `Asana: ${err.message}`
  }
  const { lines } = summaryLines(now, tasks, days)
  const { text, why } = await ask(dailyPrompt({ day, done: lines, open }))
  if (text) place(text, day, now)
  else g.__hgmDaily.error = why || 'Sophia could not write the update this time.'
}

/** Have Sophia write the update now, unless she is at it already. True when this started her. */
function startDaily(now) {
  const state = g.__hgmDaily
  if (state.running) return false
  state.error = ''
  state.running = make(now)
    .catch((err) => (state.error = `Sophia could not write the update: ${err.message}`))
    .finally(() => (state.running = null))
  return true
}

/**
 * The loop's run at 10 AM (lib/loop.mjs reportTick): today's update, unless one is kept for today already (his Refresh's,
 * or one written before a restart), so it is never written twice a day. A line for the log, or null.
 */
export function startReport(now = Date.now(), start = startDaily) {
  if (readKept()?.for === sendDay(now)) return null
  return start(now) ? 'Daily report started' : null
}

/**
 * The update on his tab: the day's draft as its card has it (text, and sent by whichever Send took it), and whether Sophia
 * is writing one. Only `force`, his Refresh, writes it here, and not once it went: opening the tab, or asking again while
 * she writes, writes nothing. A card he cancelled shows no text, so only his Refresh brings one back.
 */
export function dailyUpdate({ force = false, now = Date.now() } = {}) {
  const state = g.__hgmDaily
  const day = sendDay(now)
  const kept = readKept()
  const current = kept?.for === day ? kept : null
  const card = cardOf(current)?.card
  const sent = card?.sent ?? current?.sent ?? null
  if (force && !sent) startDaily(now)
  const text = card?.cancelled && !sent ? '' : (card?.text ?? current?.text ?? '')
  return { for: day, dayName: dayName(day), text, at: current?.at ?? null, sent, working: Boolean(state.running), error: state.error }
}

/** His tap on Send on the tab: the update as he left it, to Client Websites only, through its card, so it goes once. */
export async function sendDaily(text, { post, describe = describeSpace, now = Date.now() } = {}) {
  const kept = readKept()
  if (!kept || kept.for !== sendDay(now)) throw new Error('There is no update for today yet. Tap Refresh.')
  const found = cardOf(kept)
  if (found?.card.cancelled && !found.card.sent) throw new Error('This draft was cancelled on its card. Tap Refresh for a new one.')
  // the card itself, whose Send shares the sent mark (lib/gchat.mjs sendDraft); a draft kept before cards, or one whose
  // chat he deleted, from the file as before
  const draft = found?.card ?? { id: kept.id, space: DAILY_SPACE, text: kept.text, sent: kept.sent }
  if (!draft.sent && !(await describe(DAILY_SPACE)).sendable) throw new Error('Could not confirm the Client Websites space, so it was not sent.')
  const sent = await sendDraft(draft, text, ...(post ? [post] : []))
  if (found) saveChat(found.chat)
  keep({ ...kept, text: sent.text ?? text, sent })
  return sent
}
