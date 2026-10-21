/**
 * Map one stream-json line from `claude -p` to a screen event, or null for noise.
 * Shapes verified on 2026-10-06 against claude 2.1.292 (content_block_start: 2026-10-07, same version).
 */
export function parseLine(line) {
  const s = line.trim()
  if (!s) return null
  let o
  try {
    o = JSON.parse(s)
  } catch {
    return null
  }
  if (o === null || typeof o !== 'object' || Array.isArray(o)) return null
  if (o.type === 'system' && o.subtype === 'init') return { type: 'ready', sessionId: o.session_id ?? '' }
  // --replay-user-messages echoes each message the moment claude takes it in (checked against claude 2.1.306 on
  // 2026-10-21): mid-turn at its next tool step, or after the result when it answers it as a turn of its own.
  if (o.type === 'user' && o.isReplay === true) return { type: 'taken' }
  if (o.type === 'stream_event') {
    const ev = o.event ?? {}
    // A new text block (typically after a tool call) is a paragraph break; Brain drops it ahead of the first text of a turn.
    if (ev.type === 'content_block_start' && ev.content_block?.type === 'text') return { type: 'delta', text: '\n\n' }
    if (ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta' && ev.delta.text) {
      return { type: 'delta', text: ev.delta.text }
    }
    return null
  }
  if (o.type === 'result') {
    if (o.is_error) {
      const msg = (Array.isArray(o.errors) && o.errors.join('; ')) || o.result || 'unknown error'
      return { type: 'error', message: String(msg) }
    }
    return { type: 'turn_end', result: typeof o.result === 'string' ? o.result : '' }
  }
  return null
}
