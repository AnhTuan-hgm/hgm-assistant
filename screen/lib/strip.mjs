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
 * The rules of scripts/last-reply.py, so the screen and the Stop-hook voice sound alike: code fences become
 * "code omitted.", inline code goes, links keep their text, URLs become "link", markdown symbols turn into
 * spaces, whitespace collapses.
 * ponytail: works on one chunk, so a code fence that spans a sentence boundary leaks its code; hold the
 * buffer while a fence is open if the brain ever answers with code.
 * @param {string} chunk
 * @returns {string}
 */
export function stripInline(chunk) {
  return chunk
    .replace(/```[\s\S]*?```/g, ' code omitted. ')
    .replace(/`[^`]*`/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, 'link')
    .replace(/[#*_>|~]+/g, ' ')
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
