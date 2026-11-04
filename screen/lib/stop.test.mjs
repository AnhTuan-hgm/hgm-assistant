import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

// Each test gets its own state file; never the real ~/.hgm-screen.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stop-'))
process.env.STOP_FILE = path.join(dir, 'stopped.json')
const { isStopped, setStopped, stoppedAgents } = await import('./stop.mjs')

test('Stop holds an agent until Start, and survives a re-read from disk', () => {
  assert.equal(isStopped('emma'), false)
  setStopped('emma', true, Date.parse('2026-11-04T01:53:00Z'))
  assert.equal(isStopped('emma'), true)
  assert.equal(stoppedAgents().emma, '2026-11-04T01:53:00.000Z')
  assert.equal(isStopped('lucas'), false) // one agent does not stop the others
  setStopped('emma', false)
  assert.equal(isStopped('emma'), false)
})
