import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

process.env.ORDER_FILE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-order-')), 'order.json')
const { orderOf, setOrder } = await import('./order.mjs')
const { inOrder } = await import('./agents.mjs')

test('his order is kept per agent; lines he placed come first, new ones after them as they came', () => {
  assert.deepEqual(orderOf('leo'), [])
  setOrder('leo', ['b', 'a'])
  assert.deepEqual(orderOf('leo'), ['b', 'a'])
  assert.deepEqual(orderOf('lucas'), [])
  assert.throws(() => setOrder('nobody', ['a']), /unknown agent/)
  assert.throws(() => setOrder('leo', [1]), /keys/)
  assert.throws(() => setOrder('leo', 'a'), /keys/)
  const lines = [{ key: 'a' }, { key: 'c' }, { key: 'b' }, { key: 'd' }]
  assert.deepEqual(inOrder(lines, orderOf('leo')).map((x) => x.key), ['b', 'a', 'c', 'd'])
  assert.deepEqual(lines.map((x) => x.key), ['a', 'c', 'b', 'd'], 'the list itself is left alone')
})
