import { test } from 'node:test'
import assert from 'node:assert/strict'
import { emmaAsk } from './agents.mjs'
import { parseInbox, portalItems, watchPrompt } from './emma.mjs'

test('parseInbox keeps what needs someone, cleaned, and drops what is not an item', () => {
  const answer = `Read 4 spaces.\n[{"space": "spaces/AAA", "where": "FLOHOM", "from": "Pray Nadal", "when": "2026-10-27T15:02:00Z", "what": " Asked for the FAQ wording to change. ", "next": "Hand it to Lucas.", "owner": "Lucas"},
  {"space": "../etc", "what": "A team question", "owner": "boss"}, {"where": "no what"}]`
  assert.deepEqual(parseInbox(answer), [
    { space: 'spaces/AAA', where: 'FLOHOM', from: 'Pray Nadal', when: '2026-10-27T15:02:00Z', what: 'Asked for the FAQ wording to change.', next: 'Hand it to Lucas.', owner: 'Lucas' },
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
  assert.match(p, /only a JSON array/)
})

test('portalItems lists the open requests that are new, his, due or late, or quiet; booking ones for Leshan', () => {
  const now = Date.parse('2026-10-28T16:00:00Z') // noon in Toronto
  const recent = '2026-10-28T13:00:00Z'
  const t = (reference, over = {}) => ({
    id: reference, reference, client_slug: 'arca-dashboard', client_name: 'Arca', topic: 'website', title: 'Fix the footer link.', detail: '',
    status: 'in_progress', created_at: '2026-10-20T14:00:00Z', needed_by: null, assignee_name: 'Kyle', assignee_email: 'kyle@hiddengem.media', ...over,
  })
  const tickets = [
    t('REQ-1', { needed_by: '2026-10-27' }),
    t('REQ-2', { needed_by: '2026-10-28', assignee_name: 'AnhTuan Bui', title: 'Update the hero photo' }),
    t('REQ-3', { detail: 'The booking widget shows the wrong nightly rate' }),
    t('REQ-4', { created_at: '2026-10-28T10:00:00Z', client_name: null, client_slug: 'paradise-pointe-dashboard', assignee_name: null, assignee_email: null, status: 'received' }),
    t('REQ-5', { assignee_name: null, assignee_email: 'anhtuan@hiddengem.media' }),
    t('REQ-6'), // Kyle's, moving, no date: nothing to say
    t('REQ-7', { status: 'completed', needed_by: '2026-10-01' }),
    t('REQ-8', { client_name: 'CoHost', needed_by: '2026-10-01' }), // not his
    t('REQ-9', { status: 'in_review' }),
  ]
  const lastAt = { 'REQ-1': recent, 'REQ-2': recent, 'REQ-3': '2026-10-24T12:00:00Z', 'REQ-5': recent, 'REQ-6': recent, 'REQ-9': '2026-10-23T12:00:00Z' }
  const items = portalItems(tickets, lastAt, now)
  assert.deepEqual(
    items.map((i) => [i.from, i.what, i.owner]),
    [
      ['REQ-1', 'Overdue: Fix the footer link. Assigned to Kyle, due Oct 27.', 'team'],
      ['REQ-2', 'Due today: Update the hero photo. Assigned to AnhTuan Bui, due Oct 28.', 'AnhTuan'],
      ['REQ-3', 'Quiet 3+ days: Fix the footer link. Assigned to Kyle, no due date.', 'team'],
      ['REQ-4', 'New: Fix the footer link. Not assigned yet, no due date.', 'team'],
      ['REQ-5', 'Yours: Fix the footer link. Assigned to anhtuan@hiddengem.media, no due date.', 'AnhTuan'],
      ['REQ-9', 'Quiet 3+ days: Fix the footer link. Assigned to Kyle, no due date.', 'team'],
    ],
  )
  assert.equal(items[2].next, 'Booking or money: for Leshan, through AnhTuan. No fix card.')
  assert.equal(items[0].next, 'Finish it, or agree a new date with the client through the AM.')
  assert.equal(items[5].next, 'Done by the web team; waiting on the AM to approve it.')
  assert.deepEqual([items[3].space, items[3].where, items[3].when], ['portal:REQ-4', 'paradise-pointe', '2026-10-28T10:00:00Z'])
  assert.deepEqual(portalItems([], {}, now), [])

  // Tapping one asks Emma to read it in Asana; booking or money never becomes a fix card.
  const ask = emmaAsk(items[2])
  assert.match(ask, /portal request REQ-3 for Arca/)
  assert.match(ask, /Never a fix card for booking or money/)
  assert.match(emmaAsk({ space: 'spaces/AAA', where: 'FLOHOM', from: 'Pray', when: '', what: 'FAQ.', next: '', owner: 'Lucas' }), /fix card for Lucas/)
})
