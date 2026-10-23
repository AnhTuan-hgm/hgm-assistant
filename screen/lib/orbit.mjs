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
export const PEOPLE = 12

/**
 * AnhTuan's seating (seventh Loom, 2026-10-23: "always keep Dustin up top"), clockwise from the top: Dustin, the account
 * side down the right, then whoever else wrote most recently, then the web team up the left (Leshan next to Dustin).
 * Matched on the DM's full name; someone with no DM is simply left out.
 */
export const SEATS = {
  first: ['Dustin Baker', 'Gillian Conley', 'Alicia Morin', 'Charlotte Pickering', 'Chiara Henry', 'Ananya Arora', 'Nicole Araya'],
  last: ['Kyle Zinger', 'Brandon Nguyen', 'Leshan Patterson'],
}

/** His person DMs (most recent first) in seat order, PEOPLE at most: the named ones always, the rest by recency. */
export function seat(dms) {
  const named = [...SEATS.first, ...SEATS.last]
  const find = (name) => dms.find((s) => s.label === name)
  const rest = dms.filter((s) => !named.includes(s.label)).slice(0, Math.max(0, PEOPLE - named.length))
  return [...SEATS.first.map(find), ...rest, ...SEATS.last.map(find)].filter(Boolean)
}
export const RECENT_MS = 15 * 60_000
// ponytail: "waiting" is "their messages since his last one", not what they asked; Ask Claude reads the thread for that.
export const WAITING_MS = 3 * 24 * 3600_000 // an unanswered "thanks!" from last month is not waiting

// ponytail: a word list, not a reader; a closer it misses shows red until he answers or Ask Claude says it is nothing.
const ACK = /^(?:thanks*|thank|you|u|so|much|ty|thx|perfect|great|awesome|amazing|ok+|okay|cool|nice|got|it|sounds|good|love|wah+o+|yay+|yes|done|appreciate|lol|haha+)$/

/** A short closer ("Perfect thanks!", "THANKSS", "👍") ends the conversation; it is not waiting on him. */
export function isAck(text) {
  const words = text.toLowerCase().replace(/[^\p{L}\s]/gu, ' ').split(/\s+/).filter(Boolean)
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

/** His photo and the people, seated (seat()), from his direct messages with a person, Hidden ones left out. */
export async function teamOrbit() {
  const hidden = new Set(listSections().find((s) => s.id === HIDDEN)?.spaceIds ?? [])
  // A DM with an app (Jarvis, Ask Gemini, Google Drive) has no person in it, so listSpaces leaves its generic label.
  const dms = seat((await listSpaces()).filter((s) => s.kind === 'dm' && s.label !== 'Direct message' && !hidden.has(s.name)))
  const threads = await Promise.all(dms.map((s) => listMessages(s.name, 10).catch(() => [])))
  const me = threads.flat().find((m) => m.sender.me)?.sender
  const seen = readSeen()
  return { me: me ? { name: me.name, avatar: me.avatar } : null, people: dms.map((s, i) => person(s, threads[i], Date.now(), seen[s.name])) }
}
