import assert from 'node:assert/strict'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { dataPath } from './settings.mjs'

test('dataPath: the same path the screen built by hand before, ~ read at each call', () => {
  assert.equal(dataPath('chats'), path.join(os.homedir(), '.hgm-screen', 'chats'))
  const home = process.env.HOME
  try {
    process.env.HOME = '/tmp/scratch-home'
    assert.equal(dataPath('reports.json'), '/tmp/scratch-home/.hgm-screen/reports.json')
  } finally {
    process.env.HOME = home
  }
})
