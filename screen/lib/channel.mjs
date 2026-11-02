import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { agentOf } from './agents.mjs'
import { recentReports } from './reports.mjs'

/**
 * The Team channel (AnhTuan's Loom, 2026-11-02, 9:3x AM: Lucas asked him to tell Gillian her title was live, though Emma's
 * note to her had gone at 9:10, because each agent sees only its own chat). One line for each thing the team finished and
 * each thing he sent, ran or pushed live, with its time, agent and link. Every agent reads its last 48 hours with each turn
 * (lib/brain.mjs) and says "already done" instead of asking him again; the AI page shows it as a tile beside the meeting
 * rooms, kept by Sophia, with no delete. Its lines are the reports already saved (lib/reports.mjs) and, in
 * ~/.hgm-screen/channel.json, what reaches no report: his Send on a Chat draft, his Push live, and a code change job or Run
 * step in Sophia's chat, a room or a plain chat. Nobody posts to it by hand: no agent-to-agent chatter.
 * @typedef {{ id: string, at: string, agent: string, text: string, link: string, chat: string }} Line
 */
const file = () => process.env.CHANNEL_FILE ?? path.join(os.homedir(), '.hgm-screen', 'channel.json')
const KEEP = 500
const HOURS = 48
// ponytail: each turn gets the newest 60 lines of the 48 hours, about 2,500 tokens; a quieter summary if that ever crowds.
const MAX_LINES = 60
const TEXT = 220

function readAll() {
  try {
    const list = JSON.parse(fs.readFileSync(file(), 'utf8'))
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

/** Temp file then rename, like reports.mjs. */
function save(list) {
  fs.mkdirSync(path.dirname(file()), { recursive: true, mode: 0o700 })
  const tmp = `${file()}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(list), { mode: 0o600 })
  fs.renameSync(tmp, file())
}

const cut = (s, n = TEXT) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s)
/** A line of a reply without its markdown: bold, highlight, code, a heading or bullet mark. */
const plain = (s) => s.replace(/\*\*|==|`/g, '').replace(/^\s*(#+|[-*]|\d+\.)\s+/, '').trim()

/** The first https link in a reply: a job's PR, most often. */
export const firstUrl = (s = '') => s.match(/https:\/\/[^\s)<>\]"']+/)?.[0].replace(/[.,;:]+$/, '') ?? ''

/**
 * A reply as one line: its first line, without the speaker's name label; a job's report opens "Done" on a line of its own
 * (lib/agents.mjs JOB_REPLY), so that joins the bold line of what changed.
 */
export function gist(said = '') {
  const lines = said.replace(/^\s*\*\*[^*\n]+:\*\*/, '').split('\n').map(plain).filter(Boolean)
  const [first = '', second = ''] = lines
  return cut(/^(not )?done\W*$/i.test(first) && second ? `${first.replace(/\W+$/, '')}: ${second}` : first)
}

/** Something that reaches no report: his Send, Run or Push live, or a job in Sophia's chat. Newest first, the last 500 kept. */
export function post({ agent = '', text, link = '', chat = '' }) {
  if (!text?.trim()) return
  const line = { id: crypto.randomUUID(), at: new Date().toISOString(), agent, text: cut(text.trim().replace(/\s+/g, ' ')), link, chat }
  save([line, ...readAll()].slice(0, KEEP))
}

/** A saved report as a channel line: what it was on, and what came of it. */
const fromReport = (r) => ({
  id: r.id,
  at: r.at,
  agent: r.agent,
  text: cut(`${r.asked ? `On "${cut(r.asked.replace(/\s+/g, ' '), 90)}": ` : ''}${gist(r.said)}`),
  link: firstUrl(r.said),
  chat: r.chat ?? '',
})

/** @returns {Line[]} the channel from `hours` ago on, newest first */
export function channelLines(hours = HOURS, now = Date.now()) {
  const since = new Date(now - hours * 3_600_000).toISOString()
  const reports = recentReports(500).filter((r) => r.at > since).map(fromReport)
  return [...reports, ...readAll().filter((l) => l.at > since)].sort((a, b) => b.at.localeCompare(a.at))
}

// How app/api/chat-send (toChannel) words his Send: the space's label (a DM's is "Direct message with <name> (<email>)"),
// its id, then who it tagged.
const SENT = 'AnhTuan sent this draft to '

/** Who his Send went to, from its channel line: the person of a direct message and the people it tagged. */
export function sentTo(text = '') {
  if (!text.startsWith(SENT)) return []
  const dm = /^AnhTuan sent this draft to Direct message with (.+?) \(/.exec(text)?.[1]
  const tagged = /\(spaces\/[\w-]+\), for (.+?): "/.exec(text)?.[1].split(', ') ?? []
  return [dm, ...tagged].filter(Boolean)
}

const named = (text, name) => {
  const first = name.split(' ')[0].replace(/[^\w-]/g, '')
  return first.length > 1 && new RegExp(`\\b${first}\\b`, 'i').test(text)
}
// the words of 5 letters or more that say what a text is about: a file, a site, a topic
const STOP = new Set(['please', 'thanks', 'thank', 'there', 'their', 'about', 'would', 'could', 'should', 'which', 'after', 'before', 'still', 'today', 'hello', 'great'])
const words = (s) => new Set((s.toLowerCase().match(/[a-z][\w./-]{4,}/g) ?? []).map((w) => w.replace(/[./-]+$/, '')).filter((w) => w.length > 4 && !STOP.has(w)))

/**
 * Whether a Send of his came after a report and answers it (AnhTuan's Loom, 2026-11-02, 1:43 PM: Lucas's Hear from card
 * still offered him a yes for Leshan's RedSky edits after his yes had gone at 1:42), so its card drops its reply buttons:
 * it went to someone the report names, by first name, and shares a word with it besides their name (Lucas's report and
 * his yes both name route.ts and guesty-booking.ts; Noah's report on Paradise prices, which only names Leshan, keeps its
 * buttons).
 */
// ponytail: words, not meaning; a Send on another topic that shares a file or site name still counts.
export function answered(r, lines = channelLines()) {
  const about = `${r.asked} ${r.said}`
  const theirs = words(about)
  return lines.some((l) => {
    const to = l.at > r.at ? sentTo(l.text) : []
    if (!to.some((n) => named(about, n))) return false
    const names = words(to.join(' '))
    return [...words(l.text.slice(l.text.indexOf(': "') + 3))].some((w) => theirs.has(w) && !names.has(w))
  })
}

const toronto = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', weekday: 'short', hour: 'numeric', minute: '2-digit' })

/** One line as an agent reads it. */
export const channelLine = (l) =>
  `- ${toronto.format(new Date(l.at))}, ${agentOf(l.agent)?.name ?? 'AnhTuan'}: ${l.text}${l.link && !l.text.includes(l.link) ? ` ${l.link}` : ''}`

/**
 * What every agent gets with each turn: the channel's last 48 hours, newest first, and the rule to check it before asking
 * him for anything. Empty when nothing happened.
 */
export function channelNote(now = Date.now()) {
  const lines = channelLines(HOURS, now)
  if (!lines.length) return ''
  return [
    `[Team channel, last ${HOURS} hours, newest first: what the team finished and what AnhTuan sent, ran or pushed live. Sophia keeps it; nobody writes in it.]`,
    ...lines.slice(0, MAX_LINES).map(channelLine),
    'Before you ask AnhTuan to send, tell, check, run, merge or push anything, look for it in the Team channel above. When it is there, it is already done: say "already done", with when and by whom, and do not ask him for it again.',
  ].join('\n')
}
