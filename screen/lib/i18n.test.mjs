import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import ts from 'typescript'
import { uiLabel, localeOf, agoText, chatDayLabel, holdText, queueWhyText, agentRole, agentDuties } from './i18n-text.mjs'

// Hooks are checked in Chrome; use the same module for the preference and blocked-storage behavior here.
const compile = (file) => ts.transpileModule(fs.readFileSync(new URL(file, import.meta.url), 'utf8'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
}).outputText
const url = (source) => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64')
const frame = url(compile('./frame.ts'))
const code = compile('./i18n.ts')
  .replaceAll("'react'", JSON.stringify(new URL('../node_modules/react/index.js', import.meta.url).href))
  .replaceAll("'@/lib/frame'", JSON.stringify(frame))
  .replaceAll("'./i18n-text.mjs'", JSON.stringify(new URL('./i18n-text.mjs', import.meta.url).href))
  .replaceAll("'@/lib/i18n-text.mjs'", JSON.stringify(new URL('./i18n-text.mjs', import.meta.url).href))
const { readLang, setLang, flipLang } = await import(url(code))
const replace = (t, key, value) => {
  const before = Object.getOwnPropertyDescriptor(globalThis, key)
  Object.defineProperty(globalThis, key, { value, configurable: true })
  t.after(() => before ? Object.defineProperty(globalThis, key, before) : delete globalThis[key])
}

test('UI labels are reversible and unknown source content is left intact', () => {
  assert.equal(uiLabel('New chat', 'vi'), 'Chat mới')
  assert.equal(uiLabel('New chat', 'en'), 'New chat')
  assert.equal(uiLabel('Calls', 'vi'), 'Cuộc gọi')
  assert.equal(uiLabel('Customer message: do not translate this.', 'vi'), 'Customer message: do not translate this.')
  assert.equal(localeOf('vi'), 'vi-VN')
})
test('language preference persists, toggles and updates the document language', (t) => {
  const values = new Map()
  replace(t, 'localStorage', { getItem: (k) => values.get(k), setItem: (k, v) => values.set(k, v) })
  replace(t, 'document', { documentElement: { lang: '' } })
  assert.equal(readLang(), 'en')
  flipLang()
  assert.equal(values.get('hgm-lang'), 'vi')
  assert.equal(readLang(), 'vi')
  assert.equal(document.documentElement.lang, 'vi')
  flipLang()
  assert.equal(readLang(), 'en')
})
test('blocked storage still allows language switching in memory', (t) => {
  replace(t, 'localStorage', { getItem() { throw Error('blocked') }, setItem() { throw Error('blocked') } })
  setLang('en')
  flipLang()
  assert.equal(readLang(), 'vi')
  flipLang()
  assert.equal(readLang(), 'en')
})
test('localized time and history labels preserve day meaning, including past years', () => {
  const now = Date.parse('2026-12-04T18:00:00Z')
  assert.equal(agoText(new Date(now - 300000).toISOString(), 'vi', now), '5 phút trước')
  assert.equal(agoText(new Date(now - 300000).toISOString(), 'en', now), '5m ago')
  assert.equal(chatDayLabel('2026-12-04', 'Today', 'vi', now), 'Hôm nay')
  assert.equal(chatDayLabel('2026-12-03', 'Yesterday', 'vi', now), 'Hôm qua')
  assert.match(chatDayLabel('2025-10-01', 'Oct 1, 2025', 'vi', now), /2025/)
})
test('agent and read-only workflow labels translate only their display copy', () => {
  assert.equal(agentRole('emma', 'Communications', 'en'), 'Communications')
  assert.notEqual(agentRole('emma', 'Communications', 'vi'), 'Communications')
  assert.equal(agentRole('custom', 'Customer role', 'vi'), 'Customer role')
  const english = ['Original instructions']
  assert.equal(agentDuties('emma', english, 'en'), english)
  assert.deepEqual(agentDuties('emma', english, 'vi'), english)
  assert.match(holdText('Emma takes no new work until you tap or × this, since 13:00', 'vi'), /Emma.*13:00/)
  assert.equal(queueWhyText('The team is paused.', 'vi'), 'Đội ngũ đang tạm dừng.')
})
