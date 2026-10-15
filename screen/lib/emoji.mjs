/** A leading emoji in a group name is its icon, Figma style: "💎 Branding" shows 💎 and "Branding". */
const PICTURE = /^(\p{Extended_Pictographic}|\p{Regional_Indicator})/u
const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

/** The first character as icon when it is an emoji (joined ones and flags stay whole), and the rest as label. */
export function splitIcon(name) {
  const text = String(name ?? '').trim()
  const first = graphemes.segment(text)[Symbol.iterator]().next().value?.segment ?? ''
  if (!PICTURE.test(first)) return { icon: '', label: text }
  return { icon: first, label: text.slice(first.length).trim() || first }
}
