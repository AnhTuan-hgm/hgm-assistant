import { test } from 'node:test'
import assert from 'node:assert/strict'
import { splitIcon } from './emoji.mjs'

test('a leading emoji becomes the icon and the rest the label', () => {
  assert.deepEqual(splitIcon('💎 Branding'), { icon: '💎', label: 'Branding' })
  assert.deepEqual(splitIcon('⭐️Design System'), { icon: '⭐️', label: 'Design System' })
})

test('a joined emoji stays whole', () => {
  assert.deepEqual(splitIcon('👨‍💻 Dev team'), { icon: '👨‍💻', label: 'Dev team' })
  assert.deepEqual(splitIcon('🇨🇦 Canada'), { icon: '🇨🇦', label: 'Canada' })
})

test('no leading emoji: no icon; an emoji later on stays in the label', () => {
  assert.deepEqual(splitIcon('Clients'), { icon: '', label: 'Clients' })
  assert.deepEqual(splitIcon('Email 📧'), { icon: '', label: 'Email 📧' })
  assert.deepEqual(splitIcon('1 Numbers'), { icon: '', label: '1 Numbers' })
})

test('only an emoji: it is both the icon and the label', () => {
  assert.deepEqual(splitIcon('💎'), { icon: '💎', label: '💎' })
})
