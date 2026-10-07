/**
 * Pull complete sentences off the front of a text buffer so each can be spoken
 * as soon as it is finished. Returns { sentences, rest }.
 * ponytail: splits on . ! ? plus whitespace; abbreviations like "e.g. " will split early, acceptable for speech.
 */
export function takeSentences(buffer) {
  const sentences = []
  let rest = buffer
  const re = /^([\s\S]*?[.!?])\s+/
  let m
  while ((m = re.exec(rest))) {
    const s = m[1].trim()
    if (s) sentences.push(s)
    rest = rest.slice(m[0].length)
  }
  return { sentences, rest }
}
