import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import readline from 'node:readline'
import { agentOf } from './agents.mjs'
import { TZ, dataPath } from './settings.mjs'
import { dayOf } from './team-calendar.mjs'

/**
 * An agent in a Google Meet, listening (AnhTuan in Olivia's chat, 2026-11-13: "Have Lucas or any agent can join the
 * google meeting"; step 1 of 3, writing in the Meet chat and speaking come next, each only on his tap). His Join on an
 * agent's page (app/api/meet/bot) starts scripts/meet-bot.mjs: his installed Chrome on a fresh profile, never signed in
 * to Google, joins as the guest "<Agent> (HGM AI)" with camera and microphone off and prints each finished line of Meet's
 * captions. One bot at a time. Its lines go to ~/.hgm-screen/meet/<agent>-<Toronto date>.jsonl, and while its call is
 * live that agent's turns are told the last 15 minutes of them (meetNote, lib/brain.mjs). It never speaks or writes in
 * the call.
 */
const kept = (globalThis.__hgmMeetBot ??= { bot: null })
const LIVE = new Set(['joining', 'waiting', 'in call'])
const script = () => process.env.MEET_BOT_SCRIPT ?? path.resolve(process.cwd(), 'scripts/meet-bot.mjs') // Next runs in screen/
const dir = () => process.env.MEET_DIR ?? dataPath('meet')

/** The Meet link to join, `https://meet.google.com/<code>`, or null for anything else (the protocol may be left off). */
export function meetLink(url) {
  const m = /^(?:https:\/\/)?meet\.google\.com\/([a-z]{3}-[a-z]{4}-[a-z]{3})(?:[/?#]\S*)?$/i.exec(String(url ?? '').trim())
  return m ? `https://meet.google.com/${m[1].toLowerCase()}` : null
}

const QUIET_MS = 5000

/**
 * The finished caption lines in what the bot just read off Meet (scripts/meet-bot.mjs, once a second): `turns`, each
 * speaker's turn oldest first as `{ speaker, text }`, and `memory`, this call's `{ said: [], last: '', at: 0 }`. A
 * sentence is finished once a later turn has started, or two more sentences follow it in the last turn, since Meet keeps
 * rewriting the words it is still hearing; the rest of the last turn once it has not changed for 5 seconds, or at once
 * with `all` (leaving). A sentence goes out once: never again, nor a tail of one already out (Meet drops a long turn's
 * start).
 */
export function takeLines(turns, memory, now = Date.now(), all = false) {
  const tail = turns.length ? `${turns.at(-1).speaker}\n${turns.at(-1).text}` : ''
  if (tail !== memory.last) Object.assign(memory, { last: tail, at: now })
  const quiet = all || now - memory.at >= QUIET_MS
  const out = []
  turns.forEach((turn, i) => {
    const parts = turn.text.split(/(?<=[.?!])\s+/).map((s) => s.trim()).filter(Boolean)
    parts.forEach((text, j) => {
      if (i === turns.length - 1 && j >= parts.length - 2 && !quiet) return // still being said
      if (memory.said.some((k) => k.startsWith(`${turn.speaker}\n`) && k.endsWith(text))) return
      memory.said = [...memory.said, `${turn.speaker}\n${text}`].slice(-200)
      out.push({ speaker: turn.speaker, text })
    })
  })
  return out
}

/** A call's lines from its file, those at or after `since` (an ISO time), oldest first. */
function linesOf(bot, since = bot.at) {
  let raw = ''
  try {
    raw = fs.readFileSync(bot.file, 'utf8')
  } catch {
    return []
  }
  return raw.split('\n').flatMap((l) => {
    try {
      const line = JSON.parse(l)
      return line.t >= since ? [line] : []
    } catch {
      return []
    }
  })
}

/**
 * Why a crashed bot stopped, from the end of its stderr. Node prints a crash as where it was thrown, that source line,
 * the line naming the error ("Error [ERR_MODULE_NOT_FOUND]: Cannot find package 'playwright-core' imported from ..."),
 * its stack, and "Node.js v<version>" last, which was all his page said (AnhTuan's screenshot, 2026-11-13). So: the first
 * line starting with an error's name, else one holding ERR_ or "Cannot find", else the last line but Node's footer; a
 * missing playwright-core says what to do instead. '' when it wrote nothing.
 */
function crashWhy(err) {
  const lines = err.split('\n').map((l) => l.trim()).filter((l) => l && !/^Node\.js v\d/.test(l))
  const why = lines.find((l) => /^\w*Error\b/.test(l)) ?? lines.find((l) => /ERR_|Cannot find/.test(l)) ?? lines.at(-1) ?? ''
  return /Cannot find.*playwright-core/.test(why) ? "playwright-core isn't installed: run npm install in screen/, then restart the screen" : why
}

/** The bot as his page shows it: `{ bot: null }`, or who, which link, its status and why, since when, the newest lines. */
export function botStatus() {
  const bot = kept.bot
  if (!bot) return { bot: null }
  const { agent, url, name, status, why, at } = bot
  return { bot: { agent, url, name, status, why, at, lines: linesOf(bot).slice(-8) } }
}

/**
 * `agent` joins the Google Meet at `url` as "<Name> (HGM AI)", listening only. `{ error }` for an unknown agent or a link
 * that is not Meet's, `{ error, busy: true }` while another call is live; else the status. Its status lines (joining,
 * waiting, in call, ended, error, each with why) update it, and its caption lines go to today's file.
 */
export function startBot(agent, url) {
  const who = agentOf(agent)
  const link = meetLink(url)
  if (!who) return { error: 'unknown agent' }
  if (!link) return { error: 'Paste a Google Meet link, like https://meet.google.com/abc-defg-hij' }
  const live = kept.bot && LIVE.has(kept.bot.status) ? kept.bot : null
  if (live) return { error: `${agentOf(live.agent)?.name ?? live.agent} is in a Google Meet now. One at a time: Leave that call first.`, busy: true }
  const at = new Date().toISOString()
  fs.mkdirSync(dir(), { recursive: true, mode: 0o700 })
  const bot = { agent, url: link, name: `${who.name} (HGM AI)`, status: 'joining', why: '', at, file: path.join(dir(), `${agent}-${dayOf(at)}.jsonl`), child: null, err: '' }
  kept.bot = bot
  const child = spawn(process.execPath, [script(), link, bot.name], { stdio: ['ignore', 'pipe', 'pipe'] })
  bot.child = child
  readline.createInterface({ input: child.stdout }).on('line', (line) => {
    let said
    try {
      said = JSON.parse(line)
    } catch {
      return
    }
    if (typeof said.status === 'string') Object.assign(bot, { status: said.status, why: String(said.why ?? '') })
    else if (typeof said.text === 'string') fs.appendFileSync(bot.file, `${JSON.stringify({ t: said.t, speaker: said.speaker, text: said.text })}\n`, { mode: 0o600 })
  })
  // the end of what it wrote: a Node crash's error line sits above its stack (10 frames), ~1 KB from the end
  child.stderr.on('data', (d) => (bot.err = (bot.err + d).slice(-8000)))
  child.on('error', (err) => Object.assign(bot, { status: 'error', why: err.message }))
  // 'close', not 'exit': its last status line is read by then
  child.on('close', (code) => {
    bot.child = null
    if (LIVE.has(bot.status)) Object.assign(bot, code ? { status: 'error', why: crashWhy(bot.err) || `the bot stopped (exit ${code})` } : { status: 'ended', why: '' })
  })
  return botStatus()
}

/** The bot leaves its call (SIGTERM; it clicks Leave call), killed outright if it has not gone in 20 seconds. */
export function stopBot() {
  const child = kept.bot?.child
  if (child) {
    child.kill('SIGTERM')
    setTimeout(() => child.exitCode === null && child.signalCode === null && child.kill('SIGKILL'), 20_000).unref()
  }
  return botStatus()
}

const clock = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit' })

/** What `agent`'s turn is told while their call is live (lib/brain.mjs): where they are and its last 15 minutes. '' else. */
export function meetNote(agent, now = Date.now()) {
  const bot = kept.bot
  if (!bot || bot.agent !== agent || !LIVE.has(bot.status)) return ''
  const head = `[Google Meet, live]\nYou are the guest "${bot.name}" in AnhTuan's Google Meet call ${bot.url}, listening through Meet's captions. You cannot speak or write in the call.`
  if (bot.status !== 'in call') return `${head} Right now you are ${bot.status === 'waiting' ? 'waiting for someone in the call to let you in' : 'opening Meet'}.`
  const since = new Date(Math.max(Date.parse(bot.at), now - 15 * 60_000)).toISOString()
  const lines = linesOf(bot, since).slice(-200).map((l) => `- ${clock.format(new Date(l.t))} ${l.speaker}: ${l.text}`)
  return `${head}\n${lines.length ? `What was said in the last 15 minutes:\n${lines.join('\n')}` : 'Nothing has been said since you joined.'}`
}
