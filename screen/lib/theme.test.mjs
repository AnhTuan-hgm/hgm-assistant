import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// The theme script is the inline template in app/layout.tsx: his saved pick (hgm-theme), else the Mac's light or dark.
// Run it as the browser would, with a fake localStorage, matchMedia and <html>.
const here = path.dirname(fileURLToPath(import.meta.url))
const layout = fs.readFileSync(path.join(here, '..', 'app', 'layout.tsx'), 'utf8')
const KEY = '${JSON.stringify(THEME_KEY)}'
const script = layout.match(/__html: `(\(function\(\)\{var k=\$\{JSON\.stringify\(THEME_KEY\)\}[^`]*)`/)?.[1]?.replace(KEY, '"hgm-theme"')

function page({ saved = null, macDark = false, storageBroken = false } = {}) {
  const classes = new Set(['dark-mode']) // the server renders dark-mode; the script decides before the first paint
  const html = { classList: { toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)) } }
  const listeners = { storage: [], change: [] }
  const media = { matches: macDark, addEventListener: (_, f) => listeners.change.push(f) }
  const store = {
    getItem: (k) => {
      if (storageBroken) throw new Error('blocked')
      return k === 'hgm-theme' ? saved : null
    },
  }
  new Function('matchMedia', 'localStorage', 'document', 'addEventListener', script)(
    () => media,
    store,
    { documentElement: html },
    (type, f) => listeners[type].push(f),
  )
  return {
    dark: () => classes.has('dark-mode'),
    stored: (v) => {
      saved = v
      listeners.storage.forEach((f) => f({ key: 'hgm-theme', newValue: v }))
    },
    mac: (isDark) => {
      media.matches = isDark
      listeners.change.forEach((f) => f())
    },
  }
}

test('theme script is found in layout.tsx', () => {
  assert.ok(script, 'theme __html script not found in app/layout.tsx')
})

test('his saved pick wins over the Mac', () => {
  assert.equal(page({ saved: 'light', macDark: true }).dark(), false)
  assert.equal(page({ saved: 'dark', macDark: false }).dark(), true)
})

test('with no pick saved, the page follows the Mac, also when storage is blocked', () => {
  assert.equal(page({ macDark: true }).dark(), true)
  assert.equal(page({ macDark: false }).dark(), false)
  assert.equal(page({ macDark: false, storageBroken: true }).dark(), false)
})

test('a flip in another frame and a change of the Mac reach the page', () => {
  const p = page({ macDark: false })
  p.mac(true)
  assert.equal(p.dark(), true, 'no pick: follows the Mac turning dark')
  p.stored('light')
  assert.equal(p.dark(), false, 'his pick from another frame')
  p.mac(true)
  assert.equal(p.dark(), false, 'a saved pick holds when the Mac changes')
  p.stored(null)
  assert.equal(p.dark(), true, 'pick cleared: back to the Mac')
})
