import { listMessages, listSpaces } from './gchat.mjs'
import { HIDDEN, listSections } from './sections.mjs'

/**
 * The TEAM group's orbit (AnhTuan's Loom, 2026-10-23): him in the middle, the people he has direct messages with around
 * him. Whoever wrote last and has not had an answer is waiting on him; whoever wrote in the last 15 minutes shows bigger.
 * Read only, from the same Chat API calls as the Chat view.
 */
export const PEOPLE = 12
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

/** One person, from their DM space and its latest messages (oldest first). */
export function person(space, messages, now = Date.now()) {
  const since = messages.slice(messages.findLastIndex((m) => m.sender.me) + 1)
  const last = since.at(-1)
  const closed = Boolean(last && isAck(last.text)) // they had the last word, and it was "thanks"
  const waiting = closed ? [] : since.filter((m) => now - Date.parse(m.time) < WAITING_MS && !isAck(m.text))
  return {
    space: space.name,
    name: space.label,
    avatar: space.avatars?.[0] ?? null,
    uri: space.uri,
    last: last?.time ?? space.last,
    waiting: waiting.map((m) => m.text || 'Sent a file'),
    recent: Boolean(last && now - Date.parse(last.time) < RECENT_MS),
  }
}

/** His photo and the people: his PEOPLE most recently active direct messages with a person, Hidden ones left out. */
export async function teamOrbit() {
  const hidden = new Set(listSections().find((s) => s.id === HIDDEN)?.spaceIds ?? [])
  // A DM with an app (Jarvis, Ask Gemini, Google Drive) has no person in it, so listSpaces leaves its generic label.
  const dms = (await listSpaces()).filter((s) => s.kind === 'dm' && s.label !== 'Direct message' && !hidden.has(s.name)).slice(0, PEOPLE)
  const threads = await Promise.all(dms.map((s) => listMessages(s.name, 10).catch(() => [])))
  const me = threads.flat().find((m) => m.sender.me)?.sender
  return { me: me ? { name: me.name, avatar: me.avatar } : null, people: dms.map((s, i) => person(s, threads[i])) }
}
