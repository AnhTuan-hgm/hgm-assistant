import { test } from 'node:test'
import assert from 'node:assert/strict'
import { address, cleanNode, safeHref, textHtml } from './page-html.mjs'

// A parsed tree as the browser's DOMParser gives one: elements with their attributes and children, text, comments.
const h = (tag, attrs = {}, ...kids) => ({
  nodeType: 1,
  nodeName: tag.toUpperCase(),
  getAttribute: (n) => attrs[n] ?? null,
  childNodes: kids.map((k) => (typeof k === 'string' ? { nodeType: 3, nodeValue: k } : k)),
})
const clean = (...kids) => cleanNode(h('body', {}, ...kids), { origin: 'http://localhost:2222' })
const img = '11111111-2222-3333-4444-555555555555.png'

test('script, style and iframe go with what is in them, and no attribute comes along', () => {
  assert.equal(
    clean(
      h('script', {}, 'alert(1)'),
      h('style', {}, 'p { color: red }'),
      h('iframe', { src: 'https://evil.example' }, 'x'),
      h('p', { onclick: 'alert(1)', style: 'color:red', class: 'x', id: 'y' }, 'Hi'),
      h('img', { src: `/api/upload?id=${img}`, onerror: 'alert(1)', width: '9' }),
      h('svg', {}, h('a', { href: 'https://example.com' }, 'in svg')),
      { nodeType: 8, nodeValue: '<script>alert(1)</script>' },
    ),
    `<p>Hi</p><img src="/api/upload?id=${img}">`,
  )
})

test('simple formatting stays: bold, italic, lists, headings', () => {
  assert.equal(
    clean(
      h('h1', {}, 'Title'),
      h('h4', {}, 'Sub'),
      h('p', {}, h('strong', {}, 'bold'), ' and ', h('em', {}, 'italic'), h('u', {}, ''), h('br')),
      h('ul', {}, h('li', {}, 'one'), h('li', {}, 'two')),
      h('ol', {}, h('li', {}, 'first')),
    ),
    '<h1>Title</h1><h3>Sub</h3><p><b>bold</b> and <i>italic</i><br></p><ul><li>one</li><li>two</li></ul><ol><li>first</li></ol>',
  )
})

test("Google Docs: its normal-weight b wrapper unwraps, and a bold or italic span becomes b or i", () => {
  const doc = h(
    'b',
    { style: 'font-weight:normal;', id: 'docs-internal-guid-1' },
    h('p', { dir: 'ltr' }, h('span', { style: 'font-size:11pt;font-weight:700' }, 'Bold'), h('span', { style: 'font-style:italic' }, 'It'), h('span', { style: 'color:#000' }, 'plain')),
  )
  assert.equal(clean(doc), '<p><b>Bold</b><i>It</i>plain</p>')
})

test('links are http, https or mailto only, and never hold another link', () => {
  assert.equal(
    clean(
      h('a', { href: 'https://hiddengem.media/a?b=1&c=2' }, 'site'),
      h('a', { href: 'javascript:alert(1)' }, 'js'),
      h('a', { href: ' JaVaScRiPt:alert(1)' }, 'js2'),
      h('a', { href: 'data:text/html,<script>alert(1)</script>' }, 'data'),
      h('a', { href: '/relative' }, 'rel'),
      h('a', { href: 'mailto:anh@example.com' }, 'mail'),
      h('a', { href: 'https://a.example' }, h('a', { href: 'https://b.example' }, 'x')),
    ),
    '<a href="https://hiddengem.media/a?b=1&amp;c=2">site</a>jsjs2datarel<a href="mailto:anh@example.com">mail</a><a href="https://a.example/">x</a>',
  )
  assert.equal(safeHref('java\tscript:alert(1)'), null)
  assert.equal(safeHref('vbscript:x'), null)
})

test("images come only from the screen's own uploads", () => {
  assert.equal(
    clean(
      h('img', { src: `/api/upload?id=${img}`, alt: 'a "quote"' }),
      h('img', { src: `http://localhost:2222/api/upload?id=${img}` }), // a copy from another page here: absolute
      h('img', { src: `https://evil.example/api/upload?id=${img}` }),
      h('img', { src: `//evil.example/api/upload?id=${img}` }),
      h('img', { src: 'data:image/png;base64,AAAA' }),
      h('img', { src: `/api/upload?id=${img}&x=1` }),
      h('img', { src: '/api/upload?id=../../etc/passwd' }),
      h('img', { src: '/api/upload?id=11111111-2222-3333-4444-555555555555.pdf' }),
      h('img', {}),
    ),
    `<img src="/api/upload?id=${img}" alt="a &quot;quote&quot;"><img src="/api/upload?id=${img}">`,
  )
})

test('text is escaped, and a web address in it becomes a link, but not in code or a link', () => {
  assert.equal(
    clean(h('p', {}, 'a <b> & see https://x.example/a_(b). or www.hgm.example, then')),
    '<p>a &lt;b&gt; &amp; see <a href="https://x.example/a_(b)">https://x.example/a_(b)</a>. or <a href="https://www.hgm.example/">www.hgm.example</a>, then</p>',
  )
  assert.equal(
    clean(h('code', {}, 'https://x.example'), h('a', { href: 'https://y.example' }, 'https://z.example')),
    '<code>https://x.example</code><a href="https://y.example/">https://z.example</a>',
  )
  assert.deepEqual(address('https://x.example).'), { url: 'https://x.example', href: 'https://x.example/' })
  assert.equal(address('ftp://x.example'), null)
})

test('other tags unwrap, a table row keeps its line, and plain text keeps its lines', () => {
  assert.equal(clean(h('font', {}, 'f'), h('table', {}, h('tbody', {}, h('tr', {}, h('td', {}, 'a'), h('td', {}, 'b'))))), 'f<div>a b </div>')
  assert.equal(textHtml('one https://a.example\ntwo <i>'), 'one <a href="https://a.example/">https://a.example</a><br>two &lt;i&gt;')
})
