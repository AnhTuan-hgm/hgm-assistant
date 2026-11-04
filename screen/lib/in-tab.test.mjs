import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { FIX_CHECK } from './brain.mjs'

// The in-tab script is the inline string in app/layout.tsx; run it as the browser would, with fake window and document.
const here = path.dirname(fileURLToPath(import.meta.url))
const layout = fs.readFileSync(path.join(here, '..', 'app', 'layout.tsx'), 'utf8')
const script = layout.match(/__html: "(if\(window\.parent[^"]*'in-tab'\)[^"]*)"/)?.[1]

// Returns whether <html> ends up with the in-tab class, for a page at `search` and framed (inside another window) or not.
function hasInTab(search, framed) {
  const classes = new Set()
  const win = {}
  win.parent = framed ? {} : win
  const doc = { documentElement: { classList: { add: (c) => classes.add(c) } } }
  new Function('window', 'location', 'document', script)(win, { search }, doc)
  return classes.has('in-tab')
}

test('layout script is found in layout.tsx', () => {
  assert.ok(script, 'in-tab __html script not found in app/layout.tsx')
})

test('a framed page gets in-tab, as before', () => {
  assert.equal(hasInTab('', true), true)
})

test('a top-level page gets in-tab only with ?in-tab on its address', () => {
  assert.equal(hasInTab('', false), false)
  assert.equal(hasInTab('?in-tab', false), true)
  assert.equal(hasInTab('?x=1&in-tab', false), true)
  assert.equal(hasInTab('?in-tabx=1', false), false)
  assert.equal(hasInTab('?notin-tab', false), false)
})

test('FIX_CHECK tells a job to add ?in-tab for the desktop shot only, not the phone shot', () => {
  const line = FIX_CHECK.split('\n').find((l) => l.includes('?in-tab'))
  assert.ok(line, 'FIX_CHECK has no ?in-tab line')
  assert.match(line, /desktop/)
  assert.match(line, /390 px phone shot keeps the plain address/)
})
