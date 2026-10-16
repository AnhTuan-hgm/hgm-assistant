import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { credentials } from './gchat.mjs'

/**
 * Fresh Google Meet links for the Chat view's Meet button (AnhTuan, 2026-10-16: "send them a Meet link", like Google
 * Chat's own). The Chat sign-in has no Meet scope, so this keeps its own: one consent for meetings.space.created
 * (create meeting spaces, nothing else) with workspace-mcp's desktop OAuth client, its refresh token in
 * ~/.hgm-screen/meet-token.json (0600), never logged and never in the repo. The link only lands in the reply box; it
 * goes out when he presses Send.
 */
const SCOPE = 'https://www.googleapis.com/auth/meetings.space.created'
// Google sends the consent back to this Mac (a desktop OAuth client allows only loopback addresses), so the whole
// sign-in runs on localhost, where its state cookie is set and read.
export const REDIRECT = 'http://localhost:2222/api/meet/callback'
const file = () => process.env.MEET_TOKEN_FILE ?? path.join(os.homedir(), '.hgm-screen', 'meet-token.json')

export const connected = () => fs.existsSync(file())

/** Google's consent page for the Meet scope, returning to `redirect` (on this Mac) with `state`. */
export function authUrl(redirect, state) {
  const q = new URLSearchParams({
    client_id: credentials().client_id,
    redirect_uri: redirect,
    response_type: 'code',
    scope: SCOPE,
    access_type: 'offline',
    prompt: 'consent', // so Google sends a refresh token even if it was granted before
    state,
  })
  if (process.env.SCREEN_OWNER_EMAIL) q.set('login_hint', process.env.SCREEN_OWNER_EMAIL)
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`
}

/** Trade the consent's code for a refresh token and keep it. Throws Google's error text. */
export async function finishAuth(code, redirect) {
  const c = credentials()
  const r = await fetch(c.token_uri, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: redirect, client_id: c.client_id, client_secret: c.client_secret }),
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok || !j.refresh_token) throw new Error(`Google sign-in failed (${r.status}${j.error ? `: ${j.error}` : ''})`)
  fs.mkdirSync(path.dirname(file()), { recursive: true, mode: 0o700 })
  fs.writeFileSync(file(), JSON.stringify({ refresh_token: j.refresh_token }), { mode: 0o600 })
}

/** A new meeting's join link. Throws 'not connected' before the one consent. */
export async function newMeetLink() {
  if (process.env.GCHAT_DRY_RUN === '1') return 'https://meet.google.com/dry-runx-xyz'
  if (!connected()) throw new Error('not connected')
  const c = credentials()
  const { refresh_token } = JSON.parse(fs.readFileSync(file(), 'utf8'))
  const t = await fetch(c.token_uri, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token, client_id: c.client_id, client_secret: c.client_secret }),
  })
  const tj = await t.json().catch(() => ({}))
  if (!t.ok || !tj.access_token) throw new Error(`Google sign-in refresh failed (${t.status}${tj.error ? `: ${tj.error}` : ''})`)
  const r = await fetch('https://meet.googleapis.com/v2/spaces', {
    method: 'POST',
    headers: { authorization: `Bearer ${tj.access_token}`, 'content-type': 'application/json' },
    body: '{}',
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok || !j.meetingUri) throw new Error(`Google Meet ${r.status}: ${j.error?.message ?? 'could not make a meeting'}`)
  return j.meetingUri
}
