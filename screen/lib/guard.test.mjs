import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync, sign } from 'node:crypto'

const TEAM = 'hgm.cloudflareaccess.com'
Object.assign(process.env, {
  SCREEN_PUBLIC_HOSTS: 'example.com, hub.example.com',
  CF_ACCESS_TEAM: TEAM,
  CF_ACCESS_AUD: 'aud-1',
  SCREEN_OWNER_EMAIL: 'owner@example.com',
})

// Fake Cloudflare: one RSA key served at the team's certs URL.
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
globalThis.fetch = async (url) => {
  assert.equal(url, `https://${TEAM}/cdn-cgi/access/certs`)
  return { json: async () => ({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1' }] }) }
}
const { rejectForeign } = await import('./guard.mjs')

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
function token(over = {}, key = privateKey) {
  const head = b64({ alg: 'RS256', kid: 'k1' })
  const body = b64({ iss: `https://${TEAM}`, aud: ['aud-1'], exp: Date.now() / 1000 + 60, email: 'Owner@example.com', ...over })
  return `${head}.${body}.${sign('sha256', Buffer.from(`${head}.${body}`), key).toString('base64url')}`
}
const status = async (headers) => (await rejectForeign(new Request('http://x/api/session', { headers })))?.status ?? 'ok'

test('local page passes, foreign origin and tunnelled localhost do not', async () => {
  assert.equal(await status({ host: 'localhost:2222' }), 'ok')
  assert.equal(await status({ host: '127.0.0.1:2222', origin: 'http://127.0.0.1:2222' }), 'ok')
  assert.equal(await status({ host: 'localhost:2222', origin: 'https://evil.example' }), 403)
  assert.equal(await status({ host: 'localhost:2222', 'cf-ray': 'abc' }), 403)
  assert.equal(await status({ host: 'evil.example' }), 403)
})

test('public host needs a valid Access token for the owner', async () => {
  const pub = (t, extra = {}) => status({ host: 'hub.example.com', 'cf-access-jwt-assertion': t, ...extra })
  assert.equal(await pub(token()), 'ok')
  assert.equal(await pub(token(), { origin: 'https://hub.example.com' }), 'ok')
  assert.equal(await pub(token(), { origin: 'https://evil.example' }), 403)
  assert.equal(await status({ host: 'hub.example.com' }), 403)
  assert.equal(await pub(token({ email: 'someone@else.com' })), 403)
  assert.equal(await pub(token({ aud: ['other-app'] })), 403)
  assert.equal(await pub(token({ iss: 'https://evil.cloudflareaccess.com' })), 403)
  assert.equal(await pub(token({ exp: Date.now() / 1000 - 1 })), 403)
  assert.equal(await pub(token({}, generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey)), 403)
  assert.equal(await pub(token().slice(0, -4) + 'AAAA'), 403)
  assert.equal(await pub('not.a.jwt'), 403)
})

test('every listed public host works, each only from its own origin', async () => {
  assert.equal(await status({ host: 'example.com', 'cf-access-jwt-assertion': token() }), 'ok')
  assert.equal(await status({ host: 'example.com', origin: 'https://example.com', 'cf-access-jwt-assertion': token() }), 'ok')
  assert.equal(await status({ host: 'example.com', origin: 'https://hub.example.com', 'cf-access-jwt-assertion': token() }), 403)
  assert.equal(await status({ host: 'www.example.com', 'cf-access-jwt-assertion': token() }), 403)
})
