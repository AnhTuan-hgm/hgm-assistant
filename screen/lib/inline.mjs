/**
 * Split a reply into the few markdown pieces the transcript shows as such: **bold**, ==highlight== (the one thing he
 * must not miss, AnhTuan's Loom 2026-10-28), `code`, [text](url) and bare http(s) URLs. "# Heading" lines read as bold.
 * Everything else stays text, so an unclosed ** mid-stream shows as typed until its pair arrives. Only http(s) links are
 * made, and React renders the pieces, so no HTML from the brain runs.
 * @param {string} text
 * @returns {Array<{ kind: 'text' | 'bold' | 'mark' | 'code' | 'link', text: string, href?: string }>}
 */
export function inlineParts(text) {
  const src = text.replace(/^#{1,6}\s+(.+)$/gm, '**$1**')
  const re = /\*\*(.+?)\*\*|==([^=\n]+?)==|`([^`\n]+)`|\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)|(https?:\/\/[^\s<>]+)/g
  const parts = []
  let at = 0
  const plain = (s) => {
    if (!s) return
    const last = parts[parts.length - 1]
    if (last?.kind === 'text') last.text += s
    else parts.push({ kind: 'text', text: s })
  }
  for (const m of src.matchAll(re)) {
    plain(src.slice(at, m.index))
    at = m.index + m[0].length
    if (m[1] !== undefined) parts.push({ kind: 'bold', text: m[1] })
    else if (m[2] !== undefined) parts.push({ kind: 'mark', text: m[2].replaceAll('**', '') })
    else if (m[3] !== undefined) parts.push({ kind: 'code', text: m[3] })
    else if (m[4] !== undefined) parts.push({ kind: 'link', text: m[4], href: m[5] })
    else {
      // a sentence's own full stop or bracket is not part of the address
      const url = m[6].replace(/[.,;:!?)\]'"]+$/, '')
      parts.push({ kind: 'link', text: url, href: url })
      plain(m[6].slice(url.length))
    }
  }
  plain(src.slice(at))
  return parts
}
