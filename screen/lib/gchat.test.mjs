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
const { describeSpace, postMessage, sendDraft } = await import('./gchat.mjs')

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
      '/v1/spaces/DM': { spaceType: 'DIRECT_MESSAGE' },
      '/v1/spaces/DM/members': { memberships: [member(1, 'Dustin Baker'), member(2, 'AnhTuan Bui')] },
      '/v1/spaces/ALONE': { spaceType: 'DIRECT_MESSAGE' },
      '/v1/spaces/ALONE/members': { memberships: [member(2, 'AnhTuan Bui')] },
      '/v1/people/1': { names: [{ displayName: 'Dustin Baker' }], emailAddresses: [{ value: 'dustin@example.com' }] },
      '/v1/people/2': { names: [{ displayName: 'AnhTuan Bui' }], emailAddresses: [{ value: 'Owner@Example.com' }] },
    }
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
