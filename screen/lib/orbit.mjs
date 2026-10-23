import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { SPACE, listMessages, listSpaces } from './gchat.mjs'
import { HIDDEN, listSections } from './sections.mjs'

/**
 * The TEAM group's orbit (AnhTuan's Loom, 2026-10-23): him in the middle, the people he has direct messages with around
 * him. Whoever wrote last and has not had an answer is waiting on him; whoever wrote in the last 15 minutes shows bigger.
 * Read only, from the same Chat API calls as the Chat view. Opening a person marks what they sent as seen, so it stops
 * counting (AnhTuan's third Loom: "when I read Kyle's message I still see number one"); the sign-in has no Google read-state
 * scope, so the screen keeps that itself, in one small file.
 */
/**
 * AnhTuan's seating (Looms, 2026-10-23: "always keep Dustin up top", then the full list), clockwise from the top: Dustin,
 * the account side down the right, the web team up the left with Leshan next to Dustin. Only these people, matched on
 * the DM's full name; someone with no DM is simply left out.
 */
export const SEATS = [
  'Dustin Baker',
  'Gillian Conley',
  'Alicia Morin',
  'Charlotte Pickering',
  'Chiara Henry',
  'Ananya Arora',
  'Nicole Araya',
  'Pooja Murugavel',
  'Kyle Zinger',
  'Brandon Nguyen',
  'Leshan Patterson',
]

/** His person DMs in seat order. */
export const seat = (dms) => SEATS.map((name) => dms.find((s) => s.label === name)).filter(Boolean)
export const RECENT_MS = 15 * 60_000
// ponytail: "waiting" is "their messages since his last one", not what they asked; Ask Claude reads the thread for that.
export const WAITING_MS = 3 * 24 * 3600_000 // an unanswered "thanks!" from last month is not waiting

// ponytail: a word list, not a reader; a closer it misses shows red until he answers or Ask Claude says it is nothing.
const ACK =
  /^(?:thanks*|thank|you|u|so|much|ty|thx|perfect|great|awesome|amazing|ok+|okay|cool|nice|got|it|sounds|good|love|wah+o+|yay+|yes|done|appreciate|lol|haha+)$/

/** A short closer ("Perfect thanks!", "THANKSS", "👍") ends the conversation; it is not waiting on him. */
export function isAck(text) {
  const words = text
    .toLowerCase()
    .replace(/[^\p{L}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
  return Boolean(text.trim()) && words.length <= 6 && words.every((w) => ACK.test(w))
}

/** Read per call so tests can point it elsewhere. Space id -> the time of the last message he has seen there. */
const seenFile = () => process.env.ORBIT_SEEN_FILE ?? path.join(os.homedir(), '.hgm-screen', 'orbit-seen.json')

export function readSeen() {
  try {
    const seen = JSON.parse(fs.readFileSync(seenFile(), 'utf8'))
    return seen && typeof seen === 'object' ? seen : {}
  } catch {
    return {}
  }
}

/** He opened this person: what they sent up to `time` is seen. Temp file then rename, like groups.mjs. False for bad input. */
export function markSeen(space, time) {
  if (typeof space !== 'string' || !SPACE.test(space) || typeof time !== 'string' || Number.isNaN(Date.parse(time))) return false
  const seen = { ...readSeen(), [space]: time }
  fs.mkdirSync(path.dirname(seenFile()), { recursive: true, mode: 0o700 })
  const tmp = `${seenFile()}.${process.pid}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(seen), { mode: 0o600 })
  fs.renameSync(tmp, seenFile())
  return true
}

/** One person, from their DM space, its latest messages (oldest first) and when he last saw it. */
export function person(space, messages, now = Date.now(), seen = '') {
  const since = messages.slice(messages.findLastIndex((m) => m.sender.me) + 1)
  const last = since.at(-1)
  const closed = Boolean(last && isAck(last.text)) // they had the last word, and it was "thanks"
  const fresh = (m) => now - Date.parse(m.time) < WAITING_MS && !isAck(m.text) && !(seen && Date.parse(m.time) <= Date.parse(seen))
  const waiting = closed ? [] : since.filter(fresh)
  return {
    space: space.name,
    name: space.label,
    avatar: space.avatars?.[0] ?? null,
    uri: space.uri,
    last: last?.time ?? space.last,
    waiting: waiting.map((m) => ({ text: m.text || 'Sent a file', time: m.time })),
    recent: Boolean(last && now - Date.parse(last.time) < RECENT_MS),
  }
}

/** The Chat reads behind the orbit: his seated DMs and their latest messages. */
async function readChat() {
  const hidden = new Set(listSections().find((s) => s.id === HIDDEN)?.spaceIds ?? [])
  // A DM with an app (Jarvis, Ask Gemini, Google Drive) has no person in it, so listSpaces leaves its generic label.
  const dms = seat((await listSpaces(true)).filter((s) => s.label !== 'Direct message' && !hidden.has(s.name)))
  const threads = await Promise.all(dms.map((s) => listMessages(s.name, 10).catch(() => [])))
  return { dms, threads, me: threads.flat().find((m) => m.sender.me)?.sender }
}

// The last read, kept for every page: opening TEAM shows it at once, and the page asks again with `fresh` for what is new
// (AnhTuan's Loom, 2026-10-23: "why the speed loaded pretty slow"). Seen is applied on every call, never cached.
let last = null
let reading = null
const reread = () =>
  (reading ??= readChat()
    .then((r) => (last = r))
    .finally(() => (reading = null)))

/** His photo and the people, seated (seat()): the last read unless `fresh` (or there is none), what he has seen applied. */
export async function teamOrbit({ fresh = false } = {}) {
  const r = fresh || !last ? await reread() : last
  const seen = readSeen()
  return {
    me: r.me ? { name: r.me.name, avatar: r.me.avatar } : null,
    people: r.dms.map((s, i) => person(s, r.threads[i], Date.now(), seen[s.name])),
  }
}
