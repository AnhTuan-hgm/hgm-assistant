import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-prio-'))
process.env.PRIORITIES_FILE = path.join(dir, 'priorities.json')
const { parsePriorities, prioritiesPrompt, priorities } = await import('./priorities.mjs')

const items = [
  { key: 'a', name: 'Leo', text: 'Tap Run on the code change for hgm-doc' },
  { key: 'b', name: 'Emma', text: 'Tap Run on the code change for hgm-doc' },
  { key: 'c', name: 'Lucas', text: 'Get the client name from Alicia' },
]

test("Sophia's answer: only keys she was asked about, each once, groups without a key or title dropped", () => {
  const answer = `Here you go.\n[{"keys":["a","b"],"title":"Run the hgm-doc emails card","why":"Leo and Emma wait on the same card."},{"keys":["b","x"],"title":"dup","why":""},{"keys":["c"],"title":"Ask Alicia which client","why":"Lucas is blocked."},{"keys":[],"title":"empty"}]`
  assert.deepEqual(parsePriorities(answer, items.map((i) => i.key)), [
    { keys: ['a', 'b'], title: 'Run the hgm-doc emails card', why: 'Leo and Emma wait on the same card.' },
    { keys: ['c'], title: 'Ask Alicia which client', why: 'Lucas is blocked.' },
  ])
  assert.deepEqual(parsePriorities('no list', ['a']), [])
  assert.match(prioritiesPrompt(items), /^a \| Leo \| Tap Run on the code change for hgm-doc$/m)
})

test('a kept order for exactly these lines is current and not ordered again; a changed list waits its 5 minutes', () => {
  fs.writeFileSync(process.env.PRIORITIES_FILE, JSON.stringify({ at: '2026-10-28T17:20:00Z', signature: 'a|b|c', groups: [{ keys: ['c'], title: 't', why: 'w' }] }))
  globalThis.__hgmPriorities.last = Date.now() // as if Sophia just ordered: no run starts in a test
  const same = priorities([...items].reverse())
  assert.equal(same.current, true)
  assert.equal(same.working, false)
  assert.deepEqual(same.groups.map((g) => g.title), ['t'])
  const changed = priorities(items.slice(0, 2))
  assert.equal(changed.current, false)
  assert.equal(changed.working, false, 'within 5 minutes of the last order')
  assert.deepEqual(changed.groups.map((g) => g.title), ['t'], 'the kept order still shows meanwhile')
})
