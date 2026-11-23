import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

// emma.mjs pulls in brain.mjs, which reads CLAUDE_BIN once at import: temp files, Chat sign-in and a fake claude first,
// then the module (dynamic, so all of it is set before the import runs). Never the real ~/.hgm-screen files.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-emma-'))
for (const name of ['EMMA', 'TURN_BUDGET', 'PAUSE', 'STOP', 'DISMISSED', 'REPORTS', 'CHANNEL', 'SECTIONS']) process.env[`${name}_FILE`] = path.join(dir, `${name}.json`)
fs.writeFileSync(process.env.SECTIONS_FILE, JSON.stringify([{ id: 'c', name: 'Clients', spaceIds: ['spaces/C1'] }]))
process.env.GCHAT_CREDENTIALS = path.join(dir, 'cred.json')
fs.writeFileSync(process.env.GCHAT_CREDENTIALS, JSON.stringify({ token_uri: 'https://oauth.test/token', refresh_token: 'r', client_id: 'c', client_secret: 's' }))
// Her one-shot read answers one item, the way `claude -p --output-format json` does.
const denver = { space: 'spaces/C1', where: 'Tàberg Falls', from: 'Denver Brenizer', when: '2026-11-23T20:24:00Z', what: 'A Black Friday coupon problem.', next: 'Look at it.', owner: 'AnhTuan' }
process.env.CLAUDE_BIN = path.join(dir, 'fake-claude')
fs.writeFileSync(process.env.CLAUDE_BIN, `#!/usr/bin/env node\nconsole.log(JSON.stringify({ result: ${JSON.stringify(JSON.stringify([denver]))} }))\n`, { mode: 0o755 })
const { emmaInbox, listKey, parseInbox, watchEmma, watchPrompt } = await import('./emma.mjs')
const { budgetOf, setCap, spendTurn } = await import('./turn-budget.mjs')

test('parseInbox keeps what needs someone, cleaned, and drops what is not an item', () => {
  const answer = `Read 4 spaces.\n[{"space": "spaces/AAA", "where": "FLOHOM", "from": "Pray Nadal", "when": "2026-10-27T15:02:00Z", "what": " Asked for the FAQ wording to change. ", "next": "Hand it to Lucas.", "owner": "Lucas"},
  {"space": "spaces/BBB", "what": "Portal footer typo", "owner": "Luke"},
  {"space": "../etc", "what": "A team question", "owner": "boss"}, {"where": "no what"}]`
  assert.deepEqual(parseInbox(answer), [
    { space: 'spaces/AAA', where: 'FLOHOM', from: 'Pray Nadal', when: '2026-10-27T15:02:00Z', what: 'Asked for the FAQ wording to change.', next: 'Hand it to Lucas.', owner: 'Lucas' },
    { space: 'spaces/BBB', where: '', from: '', when: '', what: 'Portal footer typo', next: '', owner: 'Luke' },
    { space: '', where: '', from: '', when: '', what: 'A team question', next: '', owner: 'team' },
  ])
  assert.deepEqual(parseInbox('nothing'), [])
  assert.deepEqual(parseInbox('[]'), [])
})

test('watchPrompt lists client and team spaces apart, with their names when Chat has one', () => {
  const p = watchPrompt([
    { name: 'spaces/C1', label: 'FLOHOM', kind: 'client' },
    { name: 'spaces/T1', label: '', kind: 'team' },
  ])
  assert.match(p, /Client spaces: spaces\/C1 \(FLOHOM\)\./)
  assert.match(p, /Team spaces and direct messages: spaces\/T1\./)
  assert.match(p, /only a JSON array, the most important first, not the newest/)
})

test('watchPrompt leaves out client asks for Dustin or an account manager, unless they name AnhTuan or need a website change', () => {
  const p = watchPrompt([])
  assert.match(p, /leave out a client ask that is for Dustin Baker or an account manager \(Alicia, Makenna, Ananya, Nicole, Charlotte, Chiara, Kristal\)/)
  assert.match(p, /such as ad targeting, content, reports and promos, unless the message names AnhTuan or needs a website change/)
  assert.match(p, /Keep what waits on AnhTuan or a developer\./)
})

test('watchPrompt: one item per ask timed at its first message, web work to its developer, small or team-only to team', () => {
  const p = watchPrompt([])
  assert.match(p, /List each ask once, even when it took several messages; its "when" is the time of the first of them\./)
  assert.match(p, /website work the developer who builds it \(Lucas client websites, Luke the portal, Mike hiddengem\.media and the VSL page, Olivia this hub\)/)
  assert.match(p, /something small, or only for the team, team; the rest AnhTuan\./)
  assert.match(p, /"owner": "AnhTuan, Lucas, Luke, Mike, Olivia or team"/)
})

test("watchPrompt: a client site's booking, quote, pricing or payment item is AnhTuan's for Leshan, never a developer's", () => {
  assert.match(watchPrompt([]), /a client site's booking, quote, pricing or payment item is AnhTuan's, who takes it to Leshan, never a developer's;/)
})

test("watchPrompt: website work for a client with no repo (WordPress) is AnhTuan's for the web team, never Lucas's", () => {
  assert.match(
    watchPrompt([], [], ['Stay With Branch', 'Starlight Haven']),
    /Website work for a client whose site has no repo .* is AnhTuan's, who hands it to the web team, never Lucas's: Stay With Branch, Starlight Haven\./,
  )
  assert.doesNotMatch(watchPrompt([], [], []), /has no repo/)
})

test('listKey: the same items in a new order are the same list; a new, gone or retimed item is not', () => {
  const a = { space: 'spaces/A', when: '2026-11-09T20:10:00Z', what: 'Green Springs REQ-6020' }
  const b = { space: 'spaces/B', when: '2026-11-09T20:20:00Z', what: 'Stay Saluda 422' }
  assert.equal(listKey([a, b]), listKey([b, { ...a, what: 'Same ask, new wording' }]))
  assert.notEqual(listKey([a, b]), listKey([a]))
  assert.notEqual(listKey([a, b]), listKey([a, { ...b, when: '2026-11-09T21:00:00Z' }]))
})

// Olivia's daily review, 2026-11-23: 17 checks from 9:27 AM to 1:57 PM, then none while Denver's 3:24 PM message waited.
test("Emma's watch lasts the day: her own looks wait 15 minutes, his Check now reads at once, no look spends her turns", async (t) => {
  const t0 = Date.now()
  const min = 60_000
  const json = (o) => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json' } })
  t.mock.method(globalThis, 'fetch', async (url) =>
    new URL(url).hostname === 'oauth.test'
      ? json({ access_token: 't', expires_in: 3600 })
      : json({ spaces: [{ name: 'spaces/C1', displayName: 'Tàberg Falls', lastActiveTime: new Date(t0).toISOString() }] }),
  )
  fs.writeFileSync(process.env.EMMA_FILE, JSON.stringify({ checked: new Date(t0).toISOString(), seen: '', items: [] }))
  assert.equal(await watchEmma({ now: t0 + 14 * min }), 'too soon', 'her last read was 14 minutes ago')
  assert.equal(await watchEmma({ now: t0 + 28 * min }), 'not yet', 'her last look was 14 minutes ago')

  setCap('emma', 1)
  assert.equal(spendTurn('emma'), true) // a work turn of hers: today's turns are used up
  assert.equal(await watchEmma({ force: true, now: t0 + 28 * min }), 'reading', 'his Check now reads at once')
  await globalThis.__hgmEmma.running
  assert.deepEqual(emmaInbox().items, [denver], 'she read with her turns used up')
  assert.equal(emmaInbox().error, '')
  assert.equal(budgetOf('emma').used, 1, 'and the read spent none')
})
