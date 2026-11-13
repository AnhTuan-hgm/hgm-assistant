import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

// A fake bot in place of scripts/meet-bot.mjs: it says what it was started with, joins, prints one caption line and
// leaves on SIGTERM; FAKE_BOT=refused or crash ends it at once. FAKE_IMPORT=<package> crashes it as Node really does on
// a missing package (nothing resolves from this temp folder): the stack, then "Node.js v<version>" last.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-meet-'))
process.env.MEET_DIR = path.join(dir, 'meet')
process.env.MEET_BOT_SCRIPT = path.join(dir, 'fake-bot.mjs')
fs.writeFileSync(
  process.env.MEET_BOT_SCRIPT,
  `if (process.env.FAKE_IMPORT) await import(process.env.FAKE_IMPORT)
const [link, name] = process.argv.slice(2)
const say = (o) => console.log(JSON.stringify(o))
if (process.env.FAKE_BOT === 'refused') {
  say({ status: 'error', why: "Meet says: You can't join this video call" })
  process.exit(1)
}
if (process.env.FAKE_BOT === 'crash') {
  console.error('browserType.launch: Chromium distribution chrome is not found')
  process.exit(3)
}
say({ status: 'waiting', why: name + ' at ' + link })
say({ status: 'in call', why: 'listening' })
say({ t: new Date().toISOString(), speaker: 'AnhTuan Bui', text: 'Lucas, check the homepage after this call.' })
process.on('SIGTERM', () => {
  say({ status: 'ended', why: 'told to leave' })
  process.exit(0)
})
setInterval(() => {}, 1000)
`,
)
const { botStatus, meetLink, meetNote, startBot, stopBot, takeLines } = await import('./meet-bot.mjs')
const { dayOf } = await import('./team-calendar.mjs')

const until = async (ok, what) => {
  for (let i = 0; i < 100; i++) {
    if (ok()) return
    await new Promise((r) => setTimeout(r, 50))
  }
  assert.fail(`never: ${what} (${JSON.stringify(botStatus())})`)
}
const LINK = 'https://meet.google.com/abc-defg-hij'

test('only a meet.google.com meeting link, with or without https://', () => {
  assert.equal(meetLink('https://meet.google.com/ABC-defg-hij?authuser=0'), LINK)
  assert.equal(meetLink(' meet.google.com/abc-defg-hij '), LINK)
  for (const bad of ['http://meet.google.com/abc-defg-hij', 'https://meet.google.com.evil.example/abc-defg-hij', 'https://evil.example/meet.google.com/abc-defg-hij', 'https://meet.google.com/new', '', null]) assert.equal(meetLink(bad), null, String(bad))
})

test('a caption line goes out once finished: a later turn, two more sentences, or 5 quiet seconds', () => {
  const memory = { said: [], last: '', at: 0 }
  const a = (text) => ({ speaker: 'AnhTuan Bui', text })
  assert.deepEqual(takeLines([a('Hi team. So the homepage')], memory, 1000), [])
  assert.deepEqual(takeLines([a('Hi team. So the homepage needs a new hero. And the menu')], memory, 2000), [{ speaker: 'AnhTuan Bui', text: 'Hi team.' }])
  // Meet dropped the start of his turn ("Hi "); Kristal speaks, so his turn is done: only what had not gone out
  const out = takeLines([a('team. So the homepage needs a new hero. And the menu is too long.'), { speaker: 'Kristal Rocha', text: 'Agreed' }], memory, 3000)
  assert.deepEqual(out.map((l) => l.text), ['So the homepage needs a new hero.', 'And the menu is too long.'])
  assert.deepEqual(takeLines([{ speaker: 'Kristal Rocha', text: 'Agreed' }], memory, 7000), [])
  assert.deepEqual(takeLines([{ speaker: 'Kristal Rocha', text: 'Agreed' }], memory, 8001), [{ speaker: 'Kristal Rocha', text: 'Agreed' }])
  assert.deepEqual(takeLines([{ speaker: 'Kristal Rocha', text: 'Agreed' }], memory, 9000), [])
})

test('one bot at a time: it joins, its lines go to the day file and the agent is told; Leave ends it', async () => {
  assert.deepEqual(botStatus(), { bot: null })
  assert.equal(meetNote('lucas'), '')
  assert.match(startBot('nobody', LINK).error, /unknown agent/)
  assert.match(startBot('lucas', 'https://zoom.us/j/123').error, /Google Meet link/)
  assert.equal(startBot('lucas', 'meet.google.com/abc-defg-hij').bot.status, 'joining')
  const busy = startBot('emma', LINK)
  assert.equal(busy.busy, true)
  assert.match(busy.error, /Lucas is in a Google Meet now/)
  await until(() => botStatus().bot.lines.length === 1, 'a line')
  const { bot } = botStatus()
  assert.equal(bot.status, 'in call')
  assert.equal(bot.name, 'Lucas (HGM AI)')
  assert.equal(bot.url, LINK)
  assert.deepEqual(bot.lines.map((l) => [l.speaker, l.text]), [['AnhTuan Bui', 'Lucas, check the homepage after this call.']])
  const file = path.join(dir, 'meet', `lucas-${dayOf(bot.at)}.jsonl`)
  assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(file, 'utf8'))), ['t', 'speaker', 'text'])
  const note = meetNote('lucas')
  assert.match(note, /^\[Google Meet, live\]\nYou are the guest "Lucas \(HGM AI\)" in AnhTuan's Google Meet call https:\/\/meet\.google\.com\/abc-defg-hij/)
  assert.match(note, /- \d{1,2}:\d{2}\s[AP]M AnhTuan Bui: Lucas, check the homepage after this call\./)
  assert.equal(meetNote('emma'), '')
  // only the last 15 minutes
  assert.match(meetNote('lucas', Date.now() + 16 * 60_000), /Nothing has been said since you joined\./)
  stopBot()
  await until(() => botStatus().bot.status === 'ended', 'ended')
  assert.equal(botStatus().bot.why, 'told to leave')
  assert.equal(meetNote('lucas'), '')
})

test('a refusal or a crash ends it with why, and the next Join may start', async () => {
  process.env.FAKE_BOT = 'refused'
  startBot('emma', LINK)
  await until(() => botStatus().bot.status === 'error', 'refused')
  assert.equal(botStatus().bot.why, "Meet says: You can't join this video call")
  process.env.FAKE_BOT = 'crash'
  startBot('emma', LINK)
  await until(() => botStatus().bot.status === 'error', 'crashed')
  assert.equal(botStatus().bot.why, 'browserType.launch: Chromium distribution chrome is not found')
  delete process.env.FAKE_BOT
})

test("a Node crash says the line naming its error, never Node's version footer; no playwright-core says what to do", async () => {
  process.env.FAKE_IMPORT = 'hgm-no-such-package'
  startBot('emma', LINK)
  await until(() => botStatus().bot.status === 'error', 'crashed')
  assert.match(botStatus().bot.why, /^Error \[ERR_MODULE_NOT_FOUND\]: Cannot find package 'hgm-no-such-package' imported from /)
  process.env.FAKE_IMPORT = 'playwright-core'
  startBot('emma', LINK)
  await until(() => botStatus().bot.status === 'error', 'crashed without playwright-core')
  assert.equal(botStatus().bot.why, "playwright-core isn't installed: run npm install in screen/, then restart the screen")
  delete process.env.FAKE_IMPORT
})
