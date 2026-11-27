import { test } from 'node:test'
import assert from 'node:assert/strict'
import { shortcutFor } from './shortcut-keys.mjs'

const body = { tagName: 'BODY', isContentEditable: false }
const press = (code, mods = {}, target = body) => shortcutFor({ code, ctrlKey: false, altKey: false, metaKey: false, shiftKey: false, repeat: false, target, ...mods })

test('Shift+R is his Home, as the Home icon: the AI team on its Home view', () => {
  assert.equal(press('KeyR', { shiftKey: true }), 'home')
})

test('Shift+R in a box that types is a capital R', () => {
  for (const tagName of ['INPUT', 'TEXTAREA', 'SELECT']) assert.equal(press('KeyR', { shiftKey: true }, { tagName, isContentEditable: false }), null, tagName)
  assert.equal(press('KeyR', { shiftKey: true }, { tagName: 'DIV', isContentEditable: true }), null, 'contenteditable')
})

test('Shift+R held down, or with Ctrl, Alt or Meta, is not it; plain R is not either', () => {
  assert.equal(press('KeyR', { shiftKey: true, repeat: true }), null)
  assert.equal(press('KeyR', { shiftKey: true, metaKey: true }), null, '⌘⇧R stays Chrome reload')
  assert.equal(press('KeyR', { shiftKey: true, ctrlKey: true }), null)
  assert.equal(press('KeyR', { shiftKey: true, altKey: true }), null)
  assert.equal(press('KeyR', { shiftKey: true, ctrlKey: true, altKey: true }), null)
  assert.equal(press('KeyR'), null)
  assert.equal(press('KeyT', { shiftKey: true }), null)
})

test('⌃⌥ keys are as before, typing or not', () => {
  const ca = { ctrlKey: true, altKey: true }
  assert.equal(press('Digit1', ca), 'ai')
  assert.equal(press('Digit2', ca), 'team')
  assert.equal(press('Digit3', ca, { tagName: 'TEXTAREA', isContentEditable: false }), '/gchat')
  assert.equal(press('KeyN', ca), '/')
  assert.equal(press('Digit1', { ...ca, shiftKey: true }), null)
  assert.equal(press('Digit1', { ...ca, metaKey: true }), null)
  assert.equal(press('Digit1', { ...ca, repeat: true }), null)
  assert.equal(press('Digit9', ca), null)
})
