/**
 * A notebook page's body (lib/notebooks.mjs; AnhTuan's Loom of 2026-12-02, his OneNote from 0:19) is the HTML of a
 * contenteditable, and what he pastes or drops into it is HTML from anywhere. None of it goes on the page as it came:
 * components/notebooks.tsx parses it in an inert document (DOMParser runs no script and loads nothing) and rebuilds it
 * here from an allowlist, on paste and drop and each time a page is shown. Out come only the tags below, with no attribute
 * but a link's href (http, https or mailto) and an image's src (one of the screen's own uploads) and alt; any other
 * element is unwrapped to what is in it, or dropped whole (script, style, iframe and their like). Text is escaped, and a
 * bare web address in it becomes a link. It uses no browser API, so lib/page-html.test.mjs runs it in node.
 */
const KEEP = new Set(['p', 'div', 'br', 'hr', 'b', 'i', 'u', 's', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'blockquote', 'pre', 'code'])
const RENAME = { strong: 'b', em: 'i', strike: 's', del: 's', h4: 'h3', h5: 'h3', h6: 'h3' }
// Boxes that hold lines of their own (a table row, an article's parts) keep those lines apart, as divs.
for (const t of ['tr', 'section', 'article', 'header', 'footer', 'main', 'aside', 'nav', 'address', 'figure', 'figcaption', 'details', 'summary', 'dl', 'dt', 'dd', 'caption', 'center', 'fieldset', 'legend'])
  RENAME[t] = 'div'
const DROP = new Set(['script', 'style', 'iframe', 'frame', 'frameset', 'object', 'embed', 'applet', 'noscript', 'noembed', 'template', 'svg', 'math', 'head', 'title', 'meta', 'link', 'base', 'textarea', 'select', 'canvas', 'audio', 'video', 'xmp', 'plaintext'])
const VOID = new Set(['br', 'hr'])
const INLINE = new Set(['b', 'i', 'u', 's', 'code'])
// One of the screen's uploads, an image (lib/media.mjs): /api/upload?id=<uuid>.<png|jpg|gif|webp> and nothing else.
const IMAGE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:png|jpg|gif|webp)$/
const WEB = /\b(?:https?:\/\/|www\.)[^\s<>"]+/gi

export const escape = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** A link's address when it is a whole http, https or mailto one, else null: never javascript:, data: or a relative path. */
export function safeHref(href) {
  try {
    const u = new URL(String(href ?? '').trim())
    return ['http:', 'https:', 'mailto:'].includes(u.protocol) ? u.href : null
  } catch {
    return null
  }
}

/** An image's src when it is one of the screen's own uploads (on this page's origin), as /api/upload?id=…; else null. */
export function safeSrc(src, origin) {
  try {
    const u = new URL(String(src ?? ''), `${origin}/`)
    const id = u.searchParams.get('id') ?? ''
    const only = [...u.searchParams.keys()].length === 1
    return u.origin === new URL(origin).origin && u.pathname === '/api/upload' && only && IMAGE_ID.test(id) ? `/api/upload?id=${id}` : null
  } catch {
    return null
  }
}

/** A web address as typed, without the stop or bracket after it, and where it links to; null when it is not one. */
export function address(typed) {
  let url = String(typed).replace(/[.,;:!?'"]+$/, '')
  while (url.endsWith(')') && url.split(')').length > url.split('(').length) url = url.slice(0, -1).replace(/[.,;:!?'"]+$/, '')
  const href = safeHref(/^www\./i.test(url) ? `https://${url}` : url)
  return href && { url, href }
}

/** Text as HTML, escaped, each web address in it a link. */
export function linkify(text) {
  const s = String(text)
  let out = ''
  let at = 0
  for (const m of s.matchAll(WEB)) {
    const found = address(m[0])
    if (!found) continue
    out += `${escape(s.slice(at, m.index))}<a href="${escape(found.href)}">${escape(found.url)}</a>`
    at = m.index + found.url.length
  }
  return out + escape(s.slice(at))
}

/** Plain text pasted or dropped: its lines kept, its web addresses links. */
export const textHtml = (text) => String(text ?? '').split(/\r\n|\r|\n/).map(linkify).join('<br>')

/**
 * The children of `root` (a parsed document's body, or any tree with nodeType, nodeName, getAttribute, childNodes and
 * nodeValue) rebuilt from the allowlist, as HTML. `origin` is the page's, which an image's src must be on.
 */
export function cleanNode(root, { origin = 'http://localhost' } = {}) {
  const walk = (node, ctx) => {
    if (node.nodeType === 3) return ctx.plain ? escape(node.nodeValue) : linkify(node.nodeValue)
    if (node.nodeType !== 1) return '' // comments, doctypes, processing instructions
    const tag = String(node.nodeName).toLowerCase()
    if (DROP.has(tag)) return ''
    const kids = (inner) => [...node.childNodes].map((k) => walk(k, inner)).join('')
    if (tag === 'img') {
      const src = safeSrc(node.getAttribute('src'), origin)
      const alt = String(node.getAttribute('alt') ?? '').slice(0, 200)
      return src ? `<img src="${src}"${alt ? ` alt="${escape(alt)}"` : ''}>` : ''
    }
    if (tag === 'a') {
      const href = !ctx.link && safeHref(node.getAttribute('href'))
      const inner = kids({ plain: true, link: true }) // a link holds no other link
      return href && inner ? `<a href="${escape(href)}">${inner}</a>` : inner
    }
    const style = String(node.getAttribute('style') ?? '')
    let out = KEEP.has(tag) ? tag : (RENAME[tag] ?? '')
    // Google Docs wraps a whole copy in <b style="font-weight:normal">
    if (out === 'b' && /font-weight\s*:\s*(?:normal|[1-5]00)\b/i.test(style)) out = ''
    if (VOID.has(out)) return `<${out}>`
    let inner = kids({ ...ctx, plain: ctx.plain || out === 'pre' || out === 'code' })
    if (tag === 'td' || tag === 'th') inner += ' '
    if (!out) {
      // an unwrapped span keeps its bold and italic as b and i (Google Docs marks them only in style)
      if (inner && /font-weight\s*:\s*(?:bold|bolder|[6-9]00)\b/i.test(style)) inner = `<b>${inner}</b>`
      if (inner && /font-style\s*:\s*italic/i.test(style)) inner = `<i>${inner}</i>`
      return inner
    }
    return !inner && INLINE.has(out) ? '' : `<${out}>${inner}</${out}>`
  }
  return [...root.childNodes].map((k) => walk(k, {})).join('')
}

/** In the browser: HTML from anywhere, parsed inert and rebuilt (cleanNode). */
export const cleanHtml = (html, origin = globalThis.location?.origin) =>
  cleanNode(new DOMParser().parseFromString(String(html ?? ''), 'text/html').body, { origin })
