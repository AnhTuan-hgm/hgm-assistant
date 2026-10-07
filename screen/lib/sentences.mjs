/**
 * Pull complete sentences off the front of a text buffer so each can be spoken
 * as soon as it is finished. Returns { sentences, rest }.
 * A sentence ends at . ! ? plus whitespace, or at a blank line (a newline, optional spaces, another newline): a text
 * block that stops without a terminator ("Checking your calendar", then a tool call) is spoken now, not after the
 * next block's first sentence.
 * ponytail: abbreviations like "e.g. " will split early, acceptable for speech.
 */
export function takeSentences(buffer) {
  const sentences = []
  let rest = buffer
  const re = /^([\s\S]*?(?:[.!?]|(?=\n[^\S\n]*\n)))\s+/
  let m
  while ((m = re.exec(rest))) {
    const s = m[1].trim()
    if (s) sentences.push(s)
    rest = rest.slice(m[0].length)
  }
  return { sentences, rest }
}
