import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'meet-test-'))
fs.writeFileSync(path.join(dir, 'cred.json'), JSON.stringify({ token_uri: 'https://oauth.test/token', refresh_token: 'r', client_id: 'c', client_secret: 's' }))
process.env.GCHAT_CREDENTIALS = path.join(dir, 'cred.json')
process.env.MEET_TOKEN_FILE = path.join(dir, 'sub', 'meet.json')
const { REDIRECT, authUrl, connected, finishAuth, newMeetLink } = await import('./meet.mjs')

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } })

test('consent asks only to create meeting spaces, offline, back to this Mac', () => {
  const u = new URL(authUrl(REDIRECT, 'st'))
  assert.equal(u.searchParams.get('scope'), 'https://www.googleapis.com/auth/meetings.space.created')
  assert.equal(u.searchParams.get('redirect_uri'), 'http://localhost:2222/api/meet/callback')
  assert.equal(u.searchParams.get('access_type'), 'offline')
  assert.equal(u.searchParams.get('state'), 'st')
})

test('no link before the consent; after it, each press makes a new meeting', async (t) => {
  await assert.rejects(newMeetLink(), /not connected/)
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, init = {}) => {
    calls.push({ url: String(url), body: String(init.body ?? '') })
    if (String(url).startsWith('https://oauth.test'))
      return json(init.body.toString().includes('authorization_code') ? { refresh_token: 'RT' } : { access_token: 'AT' })
    return json({ name: 'spaces/x', meetingUri: 'https://meet.google.com/abc-defg-hij' })
  })
  await finishAuth('CODE', REDIRECT)
  assert.equal(connected(), true)
  assert.equal(fs.statSync(process.env.MEET_TOKEN_FILE).mode & 0o777, 0o600)
  assert.equal(await newMeetLink(), 'https://meet.google.com/abc-defg-hij')
  assert.ok(calls.some((c) => c.url === 'https://meet.googleapis.com/v2/spaces'))
  assert.ok(calls[0].body.includes('code=CODE'))
})
