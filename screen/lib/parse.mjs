/**
 * Map one stream-json line from `claude -p` to a screen event, or null for noise.
 * Shapes verified on 2026-10-06 against claude 2.1.292.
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
  if (o.type === 'system' && o.subtype === 'init') return { type: 'ready', sessionId: o.session_id ?? '' }
  if (o.type === 'stream_event') {
    const ev = o.event ?? {}
    if (ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta' && ev.delta.text) {
      return { type: 'delta', text: ev.delta.text }
    }
    return null
  }
  if (o.type === 'result') {
    if (o.is_error) return { type: 'error', message: String(o.result ?? o.error ?? 'unknown error') }
    return { type: 'turn_end', result: typeof o.result === 'string' ? o.result : '' }
  }
  return null
}
