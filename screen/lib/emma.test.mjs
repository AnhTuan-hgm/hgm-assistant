import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseInbox, watchPrompt } from './emma.mjs'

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

test('watchPrompt: one item per ask timed at its first message, web work to its developer, small or team-only to team', () => {
  const p = watchPrompt([])
  assert.match(p, /List each ask once, even when it took several messages; its "when" is the time of the first of them\./)
  assert.match(p, /website work the developer who builds it \(Lucas client websites, Luke the portal, Mike hiddengem\.media and the VSL page, Olivia this hub\)/)
  assert.match(p, /something small, or only for the team, team; the rest AnhTuan\./)
  assert.match(p, /"owner": "AnhTuan, Lucas, Luke, Mike, Olivia or team"/)
})

test('watchPrompt: his client replies only in FLOHOM, Cohost and Stay on 30a; elsewhere website work and the account manager', () => {
  const p = watchPrompt([])
  assert.match(p, /only in FLOHOM \(spaces\/AAQAkB0DXuw\), The Cohost Company \(spaces\/AAQA9dMWH2E\) and Stay on 30a \(spaces\/AAQAGQJKGL4\)/)
  assert.match(p, /In every other client space report only the website work.*name the client's account manager/)
  assert.match(p, /AnhTuan never owns a reply to the client/)
  assert.doesNotMatch(p, /CoHost or Myrinn/)
})
