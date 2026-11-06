import assert from 'node:assert/strict'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { PORTAL_PROJECT, TEAM_AGENTS, TZ, dataPath } from './settings.mjs'

test('agents: every ${key} in a job line is filled in, and reportsTo is an agent id or empty for AnhTuan', () => {
  const ids = TEAM_AGENTS.map((a) => a.id)
  for (const a of TEAM_AGENTS) {
    for (const line of a.job) assert.doesNotMatch(line, /\$\{/, `${a.id}: ${line}`)
    assert.ok(a.reportsTo === '' || ids.includes(a.reportsTo), `${a.id} reports to ${a.reportsTo}`)
  }
  assert.deepEqual(TEAM_AGENTS.filter((a) => !a.reportsTo).map((a) => a.id), ['sophia'])
  assert.match(TEAM_AGENTS.find((a) => a.id === 'sophia').job[0], new RegExp(`times in ${TZ}`))
  assert.ok(TEAM_AGENTS.find((a) => a.id === 'emma').job.some((l) => l.includes(`Asana project ${PORTAL_PROJECT}.`)))
})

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
