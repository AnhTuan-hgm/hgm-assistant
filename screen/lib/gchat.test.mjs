import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gchat-test-'))
const cred = path.join(dir, 'cred.json')
fs.writeFileSync(cred, JSON.stringify({ token_uri: 'https://oauth.test/token', refresh_token: 'r', client_id: 'c', client_secret: 's' }))
process.env.GCHAT_CREDENTIALS = cred
process.env.SCREEN_OWNER_EMAIL = 'owner@example.com'
const { attachment, describeSpace, listMessages, listSpaces, membersOf, postMessage, sendDraft, uploadAttachment } = await import('./gchat.mjs')

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } })
const member = (id, displayName) => ({ member: { name: `users/${id}`, type: 'HUMAN', displayName } })

// Fake Google: token, spaces, members, people and message create. Every request is recorded.
function stub(t) {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method ?? 'GET', body: init.body })
    const u = new URL(url)
    if (u.hostname === 'oauth.test') return json({ access_token: 't', expires_in: 3600 })
    const routes = {
      '/v1/spaces/NAMED': { spaceType: 'SPACE', displayName: 'Web Team' },
      '/v1/spaces/NAMED/members': { memberships: [member(1, 'Dustin Baker'), member(3, ''), { member: { name: 'users/9', type: 'BOT', displayName: 'Bot' } }] },
      '/v1/people/3': { names: [{ displayName: 'Leshan Peterson' }] },
      '/v1/spaces/DM': { spaceType: 'DIRECT_MESSAGE' },
      '/v1/spaces/DM/members': { memberships: [member(1, 'Dustin Baker'), member(2, 'AnhTuan Bui')] },
      '/v1/spaces/ALONE': { spaceType: 'DIRECT_MESSAGE' },
      '/v1/spaces/ALONE/members': { memberships: [member(2, 'AnhTuan Bui')] },
      '/v1/people/1': { names: [{ displayName: 'Dustin Baker' }], emailAddresses: [{ value: 'dustin@example.com' }] },
      '/v1/people/2': { names: [{ displayName: 'AnhTuan Bui' }], emailAddresses: [{ value: 'Owner@Example.com' }] },
    }
    if (init.method === 'POST' && u.pathname.endsWith('/attachments:upload')) return json({ attachmentDataRef: { resourceName: 'R', attachmentUploadToken: 'T' } })
    if (init.method === 'POST' && u.pathname.endsWith('/messages')) {
      return json({ name: `${u.pathname.slice(4, -9)}/messages/m1`, text: JSON.parse(init.body).text, createTime: '2026-10-14T20:00:00Z' })
    }
    return routes[u.pathname] ? json(routes[u.pathname]) : json({ error: { message: `unexpected ${u.pathname}` } }, 404)
  })
  return calls
}
const posts = (calls) => calls.filter((c) => c.method === 'POST' && c.url.includes('chat.googleapis.com'))

test('a named space is labelled by its name', async (t) => {
  stub(t)
  assert.deepEqual(await describeSpace('spaces/NAMED'), { label: 'Web Team', sendable: true })
})

test('a DM is labelled by the other person, never the owner', async (t) => {
  stub(t)
  assert.deepEqual(await describeSpace('spaces/DM'), { label: 'Direct message with Dustin Baker (dustin@example.com)', sendable: true })
})

test('a DM nobody else can be found in keeps Send off', async (t) => {
  stub(t)
  assert.equal((await describeSpace('spaces/ALONE')).sendable, false)
})

test('a malformed space id is refused before any request', async (t) => {
  const calls = stub(t)
  await assert.rejects(describeSpace('spaces/../x'), /space/)
  assert.equal(calls.length, 0)
})

test('postMessage creates a new message only: requestId set, body is just the text, never PATCH', async (t) => {
  const calls = stub(t)
  await postMessage('spaces/NAMED', 'Hi team', 'req-1')
  const [post] = posts(calls)
  assert.equal(new URL(post.url).searchParams.get('requestId'), 'req-1')
  assert.deepEqual(Object.keys(JSON.parse(post.body)), ['text'])
  assert.ok(!calls.some((c) => c.method === 'PATCH'))
})

test('a file goes up as multipart to the space, then rides on the message; a file alone needs no text', async (t) => {
  const calls = stub(t)
  const file = path.join(dir, 'shot.png')
  fs.writeFileSync(file, 'PNGDATA')
  const ref = await uploadAttachment('spaces/NAMED', file, 'shot.png', 'image/png')
  const up = calls.find((c) => c.url.includes('/upload/v1/spaces/NAMED/attachments:upload'))
  assert.equal(new URL(up.url).searchParams.get('uploadType'), 'multipart')
  const sent = up.body.toString()
  assert.ok(sent.includes('{"filename":"shot.png"}') && sent.includes('content-type: image/png') && sent.includes('PNGDATA'))
  await postMessage('spaces/NAMED', 'Look', 'req-2', [ref])
  await postMessage('spaces/NAMED', '', 'req-3', [ref])
  const [withText, alone] = posts(calls).filter((c) => c.url.includes('/messages?'))
  assert.deepEqual(JSON.parse(withText.body), { text: 'Look', attachment: [{ attachmentDataRef: { resourceName: 'R', attachmentUploadToken: 'T' } }] })
  assert.deepEqual(Object.keys(JSON.parse(alone.body)), ['attachment'])
  await assert.rejects(uploadAttachment('../etc', file, 'x', 'image/png'), /not a Chat space/)
})

test('sendDraft posts once for concurrent taps and returns the stored result after', async (t) => {
  const calls = stub(t)
  const proposal = { id: 'p1', space: 'spaces/NAMED', text: 'Hi' }
  const [a, b] = await Promise.all([sendDraft(proposal, 'Hi there'), sendDraft(proposal, 'Hi there')])
  assert.equal(posts(calls).length, 1)
  assert.deepEqual(a, b)
  assert.equal(proposal.sent.text, 'Hi there')
  assert.deepEqual(await sendDraft(proposal, 'changed'), a)
  assert.equal(posts(calls).length, 1)
})

test('sendDraft tags each "@First Last" naming one member (People fills a missing name), keeps the rest plain and the text he saw', async (t) => {
  const calls = stub(t)
  const proposal = { id: 'p5', space: 'spaces/NAMED', text: '' }
  await sendDraft(proposal, 'Hi @Dustin Baker and @leshan peterson, cc @Bot @Nobody')
  assert.equal(JSON.parse(posts(calls)[0].body).text, 'Hi <users/1> and <users/3>, cc @Bot @Nobody')
  assert.equal(proposal.sent.text, 'Hi @Dustin Baker and @leshan peterson, cc @Bot @Nobody')
})

test("sendDraft sends a draft's screenshot with its text, and nothing at all when the screenshot cannot be read", async (t) => {
  const calls = stub(t)
  const shot = { id: 'p6', space: 'spaces/NAMED', text: 'See it', image: 'x' }
  // the bytes themselves go up, as app/api/chat-send uploads them from gh
  const attach = async () => [await uploadAttachment(shot.space, Buffer.from('PNGBYTES'), 'shot.png', 'image/png')]
  await sendDraft(shot, 'See it', undefined, attach)
  assert.ok(calls.find((c) => c.url.includes('/attachments:upload')).body.toString().includes('PNGBYTES'))
  assert.deepEqual(JSON.parse(posts(calls).find((c) => c.url.includes('/messages?')).body), { text: 'See it', attachment: [{ attachmentDataRef: { resourceName: 'R', attachmentUploadToken: 'T' } }] })

  const before = posts(calls).length
  const broken = { id: 'p7', space: 'spaces/NAMED', text: 'See it', image: 'x' }
  await assert.rejects(sendDraft(broken, 'See it', undefined, async () => { throw new Error('The screenshot could not be read (HTTP 404), so nothing was sent.') }), /could not be read/)
  assert.equal(posts(calls).length, before, 'never the text alone')
  assert.equal(broken.sent, undefined)
})

test('sendDraft refuses an empty or oversized message', async (t) => {
  stub(t)
  await assert.rejects(sendDraft({ id: 'p2', space: 'spaces/NAMED', text: '' }, '   '), /empty/)
  await assert.rejects(sendDraft({ id: 'p3', space: 'spaces/NAMED', text: '' }, 'a'.repeat(4097)), /long/)
})

test('dry run makes no request', async (t) => {
  const calls = stub(t)
  process.env.GCHAT_DRY_RUN = '1'
  t.after(() => delete process.env.GCHAT_DRY_RUN)
  const sent = await sendDraft({ id: 'p4', space: 'spaces/NAMED', text: 'x' }, 'Dry')
  assert.equal(sent.dryRun, true)
  assert.equal(sent.text, 'Dry')
  assert.equal(calls.length, 0)
})

// Fake Google for the Chat view: two pages of spaces, a DM's members, and a space's messages newest first.
function stubView(t) {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url) => {
    calls.push(String(url))
    const u = new URL(url)
    if (u.hostname === 'oauth.test') return json({ access_token: 't', expires_in: 3600 })
    if (u.pathname === '/v1/spaces' && !u.searchParams.get('pageToken')) {
      return json({ spaces: [{ name: 'spaces/OLD', spaceType: 'SPACE', displayName: 'Web Team', lastActiveTime: '2026-10-01T00:00:00Z' }], nextPageToken: 'p2' })
    }
    if (u.pathname === '/v1/spaces') return json({ spaces: [{ name: 'spaces/D1', spaceType: 'DIRECT_MESSAGE', lastActiveTime: '2026-10-16T09:00:00Z' }] })
    if (u.pathname === '/v1/spaces/D1/members') {
      return json({ memberships: [{ member: { type: 'HUMAN', displayName: 'Gillian Conley', email: 'gillian@example.com', avatarUrl: 'https://x/g.png' } }, { member: { type: 'HUMAN', displayName: 'AnhTuan', email: 'OWNER@example.com' } }] })
    }
    if (u.pathname === '/v1/spaces/OLD/messages') {
      return json({
        messages: [
          { name: 'spaces/OLD/messages/2', text: 'second', createTime: '2026-10-16T10:01:00Z', sender: { displayName: 'AnhTuan', email: 'owner@example.com' }, attachment: [{ contentName: 'a.png', contentType: 'image/png', attachmentDataRef: { resourceName: 'R1' } }, { contentName: 'Brief', contentType: 'application/vnd.google-apps.document', driveDataRef: {} }] },
          { name: 'spaces/OLD/messages/1', text: 'first', createTime: '2026-10-16T10:00:00Z', sender: { displayName: 'Dustin Baker', email: 'dustin@example.com', avatarUrl: 'https://x/d.png' } },
        ],
      })
    }
    return json({ error: { message: `unexpected ${u.pathname}` } }, 404)
  })
  return calls
}

test('listSpaces walks every page, names a DM by the other person, and puts the latest first', async (t) => {
  const calls = stubView(t)
  const list = await listSpaces()
  assert.deepEqual(list.map((s) => [s.name, s.kind, s.label]), [['spaces/D1', 'dm', 'Gillian Conley'], ['spaces/OLD', 'space', 'Web Team']])
  assert.deepEqual(list.map((s) => s.avatars), [['https://x/g.png'], []], "a DM carries the other person's photo, never the owner's")
  assert.ok(calls.some((c) => c.includes('pageToken=p2')))
  assert.ok(!calls.some((c) => c.includes('spaces/OLD/members')), 'a named space needs no member lookup')
})

test('listMessages returns oldest first, marks his own, and lists attachments without fetching them', async (t) => {
  stubView(t)
  const msgs = await listMessages('spaces/OLD')
  assert.deepEqual(msgs.map((m) => m.text), ['first', 'second'])
  assert.equal(msgs[0].sender.me, false)
  assert.equal(msgs[1].sender.me, true)
  assert.deepEqual(msgs[1].attachments.map((a) => [a.name, a.media]), [['a.png', true], ['Brief', false]])
  await assert.rejects(listMessages('spaces/OLD/../x'), /not a Chat space id/)
  await assert.rejects(attachment('spaces/OLD', 0), /not a Chat message id/)
})

// Fake Google for the name lookups: each space lists its members, and each person's People read is counted. A person
// in `refuse` gets Google's per-minute quota (429) instead.
function stubPeople(t, { members = {}, refuse = new Set() } = {}) {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url) => {
    const u = new URL(url)
    calls.push(u.pathname)
    if (u.hostname === 'oauth.test') return json({ access_token: 't', expires_in: 3600 })
    const person = u.pathname.match(/^\/v1\/people\/(\d+)$/)
    if (person) {
      if (refuse.has(person[1])) return json({ error: { message: "Quota exceeded for quota metric 'Critical read requests' (Contact and Profile Reads per minute per user)" } }, 429)
      return json({ names: [{ displayName: `Person ${person[1]}` }], emailAddresses: [{ value: `p${person[1]}@example.com` }] })
    }
    const space = u.pathname.match(/^\/v1\/(spaces\/[^/]+)(\/members)?$/)
    if (space && !space[2]) return json({ spaceType: 'SPACE' })
    if (space) return json({ memberships: (members[space[1]] ?? []).map((id) => ({ member: { name: `users/${id}`, type: 'HUMAN' } })) })
    return json({ error: { message: `unexpected ${u.pathname}` } }, 404)
  })
  return calls
}
const peopleCalls = (calls, id) => calls.filter((p) => p === `/v1/people/${id}`).length

test('a person is looked up once a day, shared by describeSpace and membersOf', async (t) => {
  const calls = stubPeople(t, { members: { 'spaces/P1': [701, 702], 'spaces/P2': [702, 703], 'spaces/P3': [701] } })
  assert.equal((await describeSpace('spaces/P1')).label, 'Group chat with Person 701 (p701@example.com), Person 702 (p702@example.com)')
  await describeSpace('spaces/P2')
  assert.deepEqual(await membersOf('spaces/P3'), [{ id: 'users/701', name: 'Person 701' }])
  assert.deepEqual([701, 702, 703].map((id) => peopleCalls(calls, id)), [1, 1, 1])
})

test('a 429 on a name lookup is remembered for a minute, then retried', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() })
  const refuse = new Set(['721'])
  const calls = stubPeople(t, { members: { 'spaces/R1': [721], 'spaces/R2': [721], 'spaces/R3': [721] }, refuse })
  await assert.rejects(describeSpace('spaces/R1'), /Google 429/)
  await assert.rejects(describeSpace('spaces/R2'), /Google 429/) // a card refresh: no second read of that person yet
  assert.equal(peopleCalls(calls, 721), 1)
  refuse.delete('721')
  t.mock.timers.tick(61_000)
  assert.match((await describeSpace('spaces/R3')).label, /Person 721/)
  assert.equal(peopleCalls(calls, 721), 2)
})

test('a person read is kept a day, then read again', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() })
  const calls = stubPeople(t, { members: { 'spaces/D1': [731], 'spaces/D2': [731], 'spaces/D3': [731] } })
  await describeSpace('spaces/D1')
  t.mock.timers.tick(23 * 3600_000)
  await describeSpace('spaces/D2')
  assert.equal(peopleCalls(calls, 731), 1)
  t.mock.timers.tick(2 * 3600_000)
  await describeSpace('spaces/D3')
  assert.equal(peopleCalls(calls, 731), 2)
})
