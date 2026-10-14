/**
 * A Google Chat draft the brain hands the screen. It ends its reply with a block:
 *
 *   ```chat-send
 *   spaces/AAAA
 *   the message, any number of lines
 *   ```
 *
 * The block is never shown or spoken; the page turns it into a card, and only AnhTuan's tap on Send posts it.
 */
export const MARK = '```chat-send'
export const MAX_TEXT = 4096 // well under Chat's 32,000-byte message limit; a spoken-length cap, not the API's
const SPACE = /^spaces\/[A-Za-z0-9_-]+$/

/** The streamed reply up to the block. A tail that could still turn into the marker is held back. */
export function visibleText(raw) {
  const at = raw.indexOf(MARK)
  if (at >= 0) return raw.slice(0, at)
  for (let n = Math.min(MARK.length - 1, raw.length); n > 0; n--) {
    if (MARK.startsWith(raw.slice(-n))) return raw.slice(0, -n)
  }
  return raw
}

/** The finished reply split into its text and the draft, or no draft when the block is missing or malformed. */
export function extractProposal(raw) {
  const at = raw.indexOf(MARK)
  if (at < 0) return { text: raw, draft: null }
  const text = raw.slice(0, at).trimEnd()
  const after = raw.slice(at + MARK.length)
  const close = after.indexOf('```')
  const lines = (close >= 0 ? after.slice(0, close) : after).split('\n').slice(1) // the rest of the marker line goes
  const space = (lines.shift() ?? '').trim()
  const message = lines.join('\n').trim()
  const ok = SPACE.test(space) && message.length > 0 && message.length <= MAX_TEXT
  return { text, draft: ok ? { space, text: message } : null }
}

/** The draft with this id on any turn of the chat, or null. */
export function findProposal(chat, id) {
  return chat?.turns?.find((t) => t.proposal?.id === id)?.proposal ?? null
}
