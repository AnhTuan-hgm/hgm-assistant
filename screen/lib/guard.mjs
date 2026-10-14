import { createPublicKey, verify } from 'node:crypto'

const HOSTS = new Set(['localhost:2222', '127.0.0.1:2222'])
const ORIGINS = new Set(['http://localhost:2222', 'http://127.0.0.1:2222'])

// Remote use through Cloudflare Tunnel + Access (README). Until all four are set, the public hosts get 403.
const PUBLIC_HOSTS = new Set((process.env.SCREEN_PUBLIC_HOSTS ?? '').split(',').map((h) => h.trim()).filter(Boolean)) // hgmguidelines.com,hub.hgmguidelines.com
const ACCESS_TEAM = process.env.CF_ACCESS_TEAM // <team>.cloudflareaccess.com
const ACCESS_AUD = process.env.CF_ACCESS_AUD // the Access application's AUD tag
const OWNER_EMAIL = process.env.SCREEN_OWNER_EMAIL?.toLowerCase()
const REMOTE_ON = Boolean(PUBLIC_HOSTS.size && ACCESS_TEAM && ACCESS_AUD && OWNER_EMAIL)

const forbidden = () => new Response('forbidden', { status: 403 })

/**
 * Null when the request comes from this machine's own page, or from the owner signed in through
 * Cloudflare Access; otherwise a 403 Response.
 * @param {Request} req
 * @returns {Promise<Response | null>}
 */
export async function rejectForeign(req) {
  const host = req.headers.get('host') ?? ''
  const origin = req.headers.get('origin')
  // cf-ray marks a request that came through Cloudflare, so a tunnel that rewrites Host to localhost still needs a token.
  if (HOSTS.has(host) && !req.headers.has('cf-ray')) return origin === null || ORIGINS.has(origin) ? null : forbidden()
  if (!REMOTE_ON || !PUBLIC_HOSTS.has(host)) return forbidden()
  if (origin !== null && origin !== `https://${host}`) return forbidden()
  return (await ownerSignedIn(req.headers.get('cf-access-jwt-assertion'))) ? null : forbidden()
}

/** @type {Map<string, import('node:crypto').KeyObject>} */
let keys = new Map()

/** Cloudflare rotates its signing keys, so an unknown kid means fetch the set again. */
async function accessKey(kid) {
  if (!keys.has(kid)) {
    const res = await fetch(`https://${ACCESS_TEAM}/cdn-cgi/access/certs`)
    const body = await res.json()
    keys = new Map(body.keys.map((k) => [k.kid, createPublicKey({ key: k, format: 'jwk' })]))
  }
  return keys.get(kid)
}

/** True only for an unexpired RS256 Access token for this app, signed by Cloudflare, naming the owner. Fails closed. */
async function ownerSignedIn(token) {
  if (!token) return false
  try {
    const [head, body, sig] = token.split('.')
    const header = JSON.parse(Buffer.from(head, 'base64url').toString())
    const claims = JSON.parse(Buffer.from(body, 'base64url').toString())
    const key = header.alg === 'RS256' ? await accessKey(header.kid) : undefined
    if (!key || !verify('sha256', Buffer.from(`${head}.${body}`), key, Buffer.from(sig, 'base64url'))) return false
    const aud = Array.isArray(claims.aud) ? claims.aud : [claims.aud]
    return (
      claims.iss === `https://${ACCESS_TEAM}` &&
      aud.includes(ACCESS_AUD) &&
      claims.exp > Date.now() / 1000 &&
      String(claims.email).toLowerCase() === OWNER_EMAIL
    )
  } catch {
    return false
  }
}
