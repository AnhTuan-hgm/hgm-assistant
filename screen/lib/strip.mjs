/**
 * Turn streamed markdown into speakable text. List markers go off the growing buffer (before takeSentences
 * would split "1. Buy" after the "1."), everything else goes off each finished chunk, and a chunk too long
 * for the speech route is cut into pieces.
 */

/**
 * Remove list markers ("- ", "* ", "+ ", "1. ", "12) ") at line starts. Safe to call again and again on a
 * growing buffer: a marker only goes once the whitespace after it has arrived, the same moment takeSentences
 * would otherwise split on "1.". A number mid-line is not a marker.
 * @param {string} buffer
 * @returns {string}
 */
export function stripListMarkers(buffer) {
  return buffer.replace(/^\s*(?:[-*+]|\d+[.)])\s+/gm, '')
}

/**
 * Code he pastes is not something to hear (agents put it in fences for the Copy box, 2026-10-28). On the growing
 * buffer, before takeSentences could cut a fence at a "." inside its code: a whole fence becomes "code omitted.",
 * and from a fence still open on, the buffer waits until it closes.
 * @param {string} buffer
 * @returns {{ ready: string, held: string }} what can be split into sentences now, and what stays in the buffer
 */
export function splitFences(buffer) {
  const done = buffer.replace(/```[\s\S]*?```/g, ' code omitted. ')
  const open = done.indexOf('```')
  return open < 0 ? { ready: done, held: '' } : { ready: done.slice(0, open), held: done.slice(open) }
}

/**
 * The rules of scripts/last-reply.py, so the screen and the Stop-hook voice sound alike: code fences become
 * "code omitted.", inline code goes, links keep their text, URLs become "link", markdown symbols turn into
 * spaces, whitespace collapses. A fence spanning chunks never gets here whole: splitFences takes it off the buffer.
 * @param {string} chunk
 * @returns {string}
 */
export function stripInline(chunk) {
  return chunk
    .replace(/```[\s\S]*?```/g, ' code omitted. ')
    .replace(/`[^`]*`/g, '')
    .replace(/\[!(?:success|warning|danger|info)\]/gi, '') // a reply's callout mark (app/page.tsx CALLOUT)
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, 'link')
    .replace(/[#*_>|~]+|==/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .trim()
}

/**
 * Cut a chunk into pieces of at most `max` characters, each ending at the last whitespace before the limit, or
 * hard at the limit when a run has no whitespace. Pieces are trimmed and never empty. The default keeps clear of
 * the speech route, which refuses more than 1000 characters.
 * @param {string} chunk
 * @param {number} [max] at least 1
 * @returns {string[]}
 */
export function splitLong(chunk, max = 900) {
  const pieces = []
  let rest = chunk.trim()
  while (rest.length > max) {
    const ws = /\s\S*$/.exec(rest.slice(0, max)) // the last whitespace in the window
    const cut = ws?.index || max // no whitespace at all: hard cut
    pieces.push(rest.slice(0, cut).trim())
    rest = rest.slice(cut).trim()
  }
  if (rest) pieces.push(rest)
  return pieces
}
