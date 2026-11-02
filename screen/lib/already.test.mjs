import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-already-'))
for (const [k, f] of Object.entries({ CHATS_DIR: 'chats', EMMA_FILE: 'emma.json', DISMISSED_FILE: 'dismissed.json', CHANNEL_FILE: 'channel.json', REPORTS_FILE: 'reports.json' }))
  process.env[k] = path.join(dir, f)
// a stand-in for claude: keeps what it was started with, answers what ANSWER_FILE holds
process.env.CLAUDE_BIN = path.join(dir, 'claude')
fs.writeFileSync(
  process.env.CLAUDE_BIN,
  `#!/usr/bin/env node\nconst fs = require('fs')\nfs.writeFileSync(${JSON.stringify(path.join(dir, 'argv.json'))}, JSON.stringify(process.argv.slice(2)))\nprocess.stdout.write(JSON.stringify({ result: fs.readFileSync(${JSON.stringify(path.join(dir, 'answer.txt'))}, 'utf8') }))\n`,
  { mode: 0o755 },
)
const { saveChat } = await import('./chats.mjs')
const { alreadyDone } = await import('./dismissed.mjs')
const { closeSpace } = await import('./emma.mjs')
const { myDone, myTodo } = await import('./todo.mjs')
const { answered, post, sentTo } = await import('./channel.mjs')
const { report, recentReports } = await import('./reports.mjs')
const { alreadyArgs, parseAlready, refreshTodo } = await import('./already.mjs')

const LESHAN = 'spaces/hpSnH8AAAAE'
const LUCAS = '66666666-6666-4666-8666-666666666666'
const at = (minutes) => new Date(Date.now() - minutes * 60_000).toISOString()

test('alreadyDone: the time it was done, with the weekday when that was not today', () => {
  const at = '2026-11-02T18:42:00Z' // 1:42 PM in Toronto
  assert.equal(alreadyDone(at, 'AnhTuan sent Leshan his yes', Date.parse(at)), 'Already done 1:42 PM, AnhTuan sent Leshan his yes')
  assert.equal(alreadyDone(at, 'x', Date.parse('2026-11-03T15:00:00Z')), 'Already done Mon 1:42 PM, x')
})

test('parseAlready: only keys asked about, each once, each with a channel line that exists', () => {
  const text = 'Here: [{"key":"a","line":2,"what":"AnhTuan sent it"},{"key":"a","line":1,"what":"twice"},{"key":"b","line":9,"what":"no such line"},{"key":"zz","line":1,"what":"not asked"},{"key":"c","line":1,"what":""},{"key":"c","line":1,"what":"Lucas pushed it"}]'
  assert.deepEqual(parseAlready(text, ['a', 'b', 'c'], 3), [
    { key: 'a', line: 2, what: 'AnhTuan sent it' },
    { key: 'c', line: 1, what: 'Lucas pushed it' },
  ])
  assert.deepEqual(parseAlready('nothing', ['a'], 1), [])
})

test('Refresh runs Sophia with no tools at all: none built in, no MCP server, nothing allowed', () => {
  const args = alreadyArgs('q')
  assert.equal(args[args.indexOf('--tools') + 1], '')
  assert.ok(args.includes('--strict-mcp-config'))
  assert.ok(!args.includes('--mcp-config') && !args.includes('--allowedTools'))
  assert.match(args[args.indexOf('--append-system-prompt') + 1], /You are Sophia/)
})

// AnhTuan's Loom, 2026-11-02, 1:43 PM: his yes to Leshan went at 1:42, yet Emma's line and Lucas's Hear from card still asked.
test('the Leshan case: his Send closes Emma\'s items there, the Hear from card drops its buttons, Refresh folds the rest', async () => {
  fs.writeFileSync(
    process.env.EMMA_FILE,
    JSON.stringify({
      checked: at(10),
      seen: '',
      items: [
        { space: LESHAN, where: 'Leshan Patterson (DM)', from: 'Leshan Patterson', when: at(30), what: 'Leshan needs your sign-off before he edits src/app/api/book/route.ts and src/lib/guesty-booking.ts for RedSky.', next: 'Say yes or no.', owner: 'AnhTuan' },
        { space: 'spaces/AWAY2PA', where: 'Away2PA', from: 'Ruslan Kolyuzhko', when: at(40), what: 'Nordic Glasshouse is missing from his homes.', next: 'Add it.', owner: 'AnhTuan' },
      ],
    }),
  )
  saveChat({ id: LUCAS, title: 'Work', createdAt: at(8), updatedAt: at(8), claudeSessionId: '', agent: 'lucas', turns: [{ role: 'assistant', text: 'This is your sign-off to give.', needs: ["Give Leshan your sign-off on RedSky's booking files"] }] })
  report({ agent: 'lucas', chat: LUCAS, asked: 'Work on my Asana task "Stay on 30a RedSky"', said: 'This is your sign-off to give, not a code change of mine. My recommendation: yes, with a tight scope. Leshan asked in your DM to edit src/app/api/book/route.ts and src/lib/guesty-booking.ts.', replies: ['Yes, draft the sign-off', 'Not yet'] })
  // the same minute, Noah's report also names Leshan, but on Paradise Pointe's prices
  report({ agent: 'noah', chat: 'c-noah', asked: 'Improve the UI design', said: "Push live will keep refusing PR #2: the draft shows The Grotto's prices, and a change with prices on a client site goes to Leshan.", replies: ['Send it to Leshan'] })
  report({ agent: 'mike', chat: 'c-mike', asked: 'VSL hero', said: 'Ready for your look.', replies: ['Looks good'] })
  const [mike, noah, lucas] = recentReports()
  assert.equal(myTodo().length, 3)

  // 1) his Send to Leshan's DM (app/api/chat-send): her Leshan item goes to Done at once, Ruslan's stays
  await new Promise((done) => setTimeout(done, 5))
  const sentAt = new Date().toISOString()
  assert.equal(closeSpace(LESHAN, alreadyDone(sentAt, 'AnhTuan sent his reply there')), 1)
  post({ agent: 'emma', text: `AnhTuan sent this draft to Direct message with Leshan Patterson (leshan@hiddengem.media) (${LESHAN}): "Hi Leshan, yes, go ahead and edit src/app/api/book/route.ts"`, chat: 'c-emma' })
  assert.deepEqual(myTodo().map((i) => i.agent).sort(), ['emma', 'lucas'])
  assert.ok(myTodo().some((i) => i.text.startsWith('Ruslan')))
  const leshan = myDone().find((d) => d.agent === 'emma')
  assert.match(leshan.text, /^Leshan Patterson \(Leshan Patterson \(DM\)\): Leshan needs your sign-off/)
  assert.match(leshan.note, /^Already done \d+:\d\d [AP]M, AnhTuan sent his reply there$/)
  assert.equal(closeSpace(''), 0)

  // 3) the Send went to Leshan after Lucas's report and names its files: no buttons. Noah's names only Leshan, Mike's not
  // even him: theirs stay
  assert.deepEqual(sentTo(`AnhTuan sent this draft to Client Websites (spaces/AAAA5iI), for Gillian Conley, Leshan Patterson: "Hi"`), ['Gillian Conley', 'Leshan Patterson'])
  assert.deepEqual(sentTo('On "x": Done'), [])
  assert.deepEqual([answered(lucas), answered(noah), answered(mike)], [true, false, false])
  assert.equal(answered({ ...lucas, at: new Date(Date.now() + 1000).toISOString() }), false, 'a report made after the Send still asks')

  // 2) Refresh: Sophia says Lucas's line is done by the Send, channel line 1 (the newest); it goes to Done with its note
  const key = `${LUCAS}-n0`
  fs.writeFileSync(path.join(dir, 'answer.txt'), `[{"key": "${key}", "line": 1, "what": "AnhTuan sent Leshan his yes"}]`)
  const first = refreshTodo({ fresh: true })
  assert.equal(first.working, true)
  assert.equal(refreshTodo({ fresh: true }).working, true, 'a second tap joins the run')
  await globalThis.__hgmAlready.running
  const prompt = JSON.parse(fs.readFileSync(path.join(dir, 'argv.json'), 'utf8'))[1]
  assert.match(prompt, new RegExp(`${key} \\| Lucas \\| Give Leshan your sign-off`))
  assert.match(prompt, /\n1 \| \w{3} \d+:\d\d [AP]M \| Emma \| AnhTuan sent this draft to Direct message with Leshan Patterson/)
  assert.deepEqual(refreshTodo(), { working: false, error: '', at: globalThis.__hgmAlready.at, folded: 1 })
  assert.deepEqual(myTodo().map((i) => i.text), ['Ruslan Kolyuzhko (Away2PA): Nordic Glasshouse is missing from his homes. Next: Add it.'])
  const folded = myDone().find((d) => d.key === key)
  assert.equal(folded.text, "Give Leshan your sign-off on RedSky's booking files")
  assert.match(folded.note, /^Already done \d+:\d\d [AP]M, AnhTuan sent Leshan his yes$/)

  // an answer that is not JSON moves nothing and says so
  fs.writeFileSync(process.env.CLAUDE_BIN, '#!/bin/sh\nexit 3\n', { mode: 0o755 })
  refreshTodo({ fresh: true })
  await globalThis.__hgmAlready.running
  assert.deepEqual([refreshTodo().folded, refreshTodo().error], [0, 'Sophia stopped early (3).'])
  assert.equal(myTodo().length, 1)
})
