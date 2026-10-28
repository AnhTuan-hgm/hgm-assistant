/**
 * "@First Last" in a Chat draft as a real mention (AnhTuan, 2026-10-28: "can you tag him by at Leshan Peterson"). A name
 * tags only when it is the full name of exactly one member of the space; anything else stays plain text. Pure, so the
 * draft card's preview (components/draft-card.tsx) and the send (lib/gchat.mjs sendDraft) match the same way.
 */
const WORD = /[\p{L}\p{N}]/u

/** Each tag in the text, `{ at, length, id, name }`: where "@Name" is, and the member (users/…) it names. */
export function findMentions(text, members) {
  const out = []
  for (let at = text.indexOf('@'); at >= 0; at = text.indexOf('@', at + 1)) {
    if (at > 0 && WORD.test(text[at - 1])) continue // an email address, not a tag
    const hits = members.filter(
      (m) => text.slice(at + 1, at + 1 + m.name.length).toLowerCase() === m.name.toLowerCase() && !WORD.test(text[at + 1 + m.name.length] ?? ''),
    )
    // "@Leshan Peterson" names Leshan Peterson, not a member called Leshan; two members of that name tag neither
    const longest = Math.max(0, ...hits.map((m) => m.name.length))
    const best = hits.filter((m) => m.name.length === longest)
    if (best.length === 1) out.push({ at, length: longest + 1, id: best[0].id, name: best[0].name })
  }
  return out
}

/** The text as Google takes it: each tag replaced by `<users/ID>`, which Chat shows as the person's name. */
export function withMentions(text, members) {
  let out = ''
  let from = 0
  for (const m of findMentions(text, members)) {
    out += text.slice(from, m.at) + `<${m.id}>`
    from = m.at + m.length
  }
  return out + text.slice(from)
}
