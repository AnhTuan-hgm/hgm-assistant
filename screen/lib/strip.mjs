/**
 * Turn streamed markdown into speakable text. Two stages: list markers go off the growing buffer
 * (before takeSentences would split "1. Buy" after the "1."), everything else goes off each finished chunk.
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
