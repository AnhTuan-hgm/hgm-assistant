import { spawn } from 'node:child_process'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { doneSince, myTasks, torontoDay } from './asana.mjs'
import { CLAUDE_BIN, HUB_ROOT, askOnceArgs } from './brain.mjs'
import { describeSpace, sendDraft } from './gchat.mjs'
import { MAX_TEXT } from './proposal.mjs'
import { summaryLines } from './summary.mjs'

/**
 * His daily update for the team, ready the evening before (AnhTuan's Loom, 2026-10-28: "whatever we finish today I want
 * you to drop a message and we're ready to send it tomorrow ... when I come to office I just review it and send it ...
 * the same format Monday Tuesday Wednesday", the way Leshan posts his in Client Websites). A one-shot Sophia writes it
 * from the week's work (lib/summary.mjs lines) and his open Asana tasks. It waits on the Summary page; only his tap on
 * Send posts it, to Client Websites, as he left it.
 */
const file = () => process.env.DAILY_FILE ?? path.join(os.homedir(), '.hgm-screen', 'daily-update.json')
export const DAILY_SPACE = process.env.DAILY_SPACE ?? 'spaces/AAAAYu0NapQ' // Client Websites, where the team posts theirs
const DAY_MS = 24 * 3600_000
// ponytail: written again when older than 30 minutes and not sent, or on his Refresh
const STALE_MS = 30 * 60_000
const NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const hourIn = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Toronto', hour: 'numeric', hourCycle: 'h23' })

export const addDays = (day, n) => new Date(Date.parse(`${day}T12:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10)
const weekday = (day) => new Date(`${day}T12:00:00Z`).getUTCDay()
export const dayName = (day) => NAMES[weekday(day)]

/** The day the update is for: today until 3 PM Toronto, then the next weekday, since he sends it the next morning. */
export function sendDay(now = Date.now()) {
  let day = torontoDay(new Date(now).toISOString())
  if (Number(hourIn.format(new Date(now))) >= 15) day = addDays(day, 1)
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

// One run at a time; survives Next dev hot reloads via globalThis.
const g = globalThis
g.__hgmDaily ??= { running: null, error: '' }

function ask(prompt) {
  return new Promise((resolve) => {
    const env = { ...process.env, VOICE: 'off' }
    delete env.CLAUDECODE
    delete env.CLAUDE_CODE_ENTRYPOINT
    const job = spawn(CLAUDE_BIN, askOnceArgs('sophia', prompt), { cwd: HUB_ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] })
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
  if (text) keep({ for: day, at: new Date(now).toISOString(), id: crypto.randomUUID(), space: DAILY_SPACE, text })
  else g.__hgmDaily.error = why || 'Sophia could not write the update this time.'
}

/** The update waiting for him and whether Sophia is writing one; one for another day, stale or asked again is rewritten. */
export function dailyUpdate({ force = false, now = Date.now() } = {}) {
  const state = g.__hgmDaily
  const kept = readKept()
  const day = sendDay(now)
  const stale = !kept || kept.for !== day || (!kept.sent && now - Date.parse(kept.at) >= STALE_MS)
  if (!state.running && (force || stale)) {
    state.error = ''
    state.running = make(now).finally(() => (state.running = null))
  }
  const current = kept?.for === day ? kept : null
  return { for: day, dayName: dayName(day), text: current?.text ?? '', at: current?.at ?? null, sent: current?.sent ?? null, working: Boolean(state.running), error: state.error }
}

/** His tap on Send: the update as he left it, to Client Websites only; once. */
export async function sendDaily(text, { post, describe = describeSpace, now = Date.now() } = {}) {
  const kept = readKept()
  if (!kept || kept.for !== sendDay(now)) throw new Error('There is no update for today yet. Tap Refresh.')
  if (!kept.sent && !(await describe(DAILY_SPACE)).sendable) throw new Error('Could not confirm the Client Websites space, so it was not sent.')
  const draft = { id: kept.id, space: DAILY_SPACE, text: kept.text, sent: kept.sent }
  const sent = await sendDraft(draft, text, ...(post ? [post] : []))
  keep({ ...kept, text: sent.text ?? text, sent })
  return sent
}
