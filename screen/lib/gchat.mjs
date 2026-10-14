import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { MAX_TEXT } from './proposal.mjs'

/**
 * Google Chat for the screen's Send button: straight REST calls, no AI and no MCP in between, so a message goes out
 * exactly as shown. It uses the sign-in the local google-chat server (workspace-mcp) already saved, whose scopes
 * include chat.messages. Only messages.create is ever called: no edits, no reactions, no threads.
 */
const CHAT = 'https://chat.googleapis.com/v1/'
const PEOPLE = 'https://people.googleapis.com/v1/'
const SPACE = /^spaces\/[A-Za-z0-9_-]+$/
const LABEL_TTL_MS = 10 * 60_000

const owner = () => (process.env.SCREEN_OWNER_EMAIL ?? '').toLowerCase()

/** Saved credentials: GCHAT_CREDENTIALS, or workspace-mcp's file for the owner. Read per call, never logged. */
function credentials() {
  const file =
    process.env.GCHAT_CREDENTIALS ?? (owner() && path.join(os.homedir(), '.google_workspace_mcp', 'credentials', `${owner()}.json`))
  if (!file) throw new Error('set SCREEN_OWNER_EMAIL or GCHAT_CREDENTIALS')
  return JSON.parse(fs.readFileSync(file, 'utf8'))
}

let token = null // { value, until }, in memory only

async function accessToken() {
  if (token && Date.now() < token.until) return token.value
  const c = credentials()
  const r = await fetch(c.token_uri, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: c.refresh_token, client_id: c.client_id, client_secret: c.client_secret }),
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok || !j.access_token) throw new Error(`Google sign-in refresh failed (${r.status}${j.error ? `: ${j.error}` : ''})`)
  token = { value: j.access_token, until: Date.now() + (Number(j.expires_in ?? 3600) - 60) * 1000 }
  return token.value
}

async function google(url, init = {}) {
  const r = await fetch(url, { ...init, headers: { ...init.headers, authorization: `Bearer ${await accessToken()}` } })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(`Google ${r.status}: ${j.error?.message ?? 'request failed'}`)
  return j
}

const labels = new Map() // space -> { value: { label, sendable }, until }

/**
 * Who a message to this space reaches, worked out by the server (never taken from the brain). A space without a name
 * is labelled by its other human members; if none can be found the label stays generic and Send stays off.
 */
export async function describeSpace(space) {
  if (typeof space !== 'string' || !SPACE.test(space)) throw new Error(`not a Chat space id: ${space}`)
  const hit = labels.get(space)
  if (hit && Date.now() < hit.until) return hit.value
  const s = await google(CHAT + space)
  let value = { label: s.displayName, sendable: true }
  if (!s.displayName) {
    const { memberships = [] } = await google(`${CHAT}${space}/members`)
    const others = []
    for (const { member } of memberships) {
      if (member?.type !== 'HUMAN' || !member.name) continue
      const p = await google(`${PEOPLE}${member.name.replace('users/', 'people/')}?personFields=names,emailAddresses`)
      const email = p.emailAddresses?.[0]?.value
      if (email?.toLowerCase() === owner()) continue
      const name = member.displayName || p.names?.[0]?.displayName
      if (name || email) others.push(name && email ? `${name} (${email})` : (name ?? email))
    }
    const kind = s.spaceType === 'DIRECT_MESSAGE' ? 'Direct message' : 'Group chat'
    value = others.length ? { label: `${kind} with ${others.join(', ')}`, sendable: true } : { label: kind, sendable: false }
  }
  labels.set(space, { value, until: Date.now() + LABEL_TTL_MS })
  return value
}

/** Create one message. Reusing requestId returns the message already made instead of posting again. */
export async function postMessage(space, text, requestId) {
  if (process.env.GCHAT_DRY_RUN === '1') {
    console.log(`[gchat] dry run: would post ${text.length} characters to ${space}`)
    return { name: `${space}/messages/dry-run`, text, createTime: new Date().toISOString(), dryRun: true }
  }
  const j = await google(`${CHAT}${space}/messages?requestId=${encodeURIComponent(requestId)}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text }),
  })
  return { name: j.name, text: j.text, createTime: j.createTime }
}

const inflight = new Map() // proposal id -> pending send

/** Send a draft once: concurrent taps share one request, a sent draft returns what was sent. Marks the proposal. */
export async function sendDraft(proposal, text, post = postMessage) {
  if (proposal.sent) return proposal.sent
  if (inflight.has(proposal.id)) return inflight.get(proposal.id)
  const clean = String(text ?? '').trim()
  if (!clean) throw new Error('the message is empty')
  if (clean.length > MAX_TEXT) throw new Error(`the message is too long (over ${MAX_TEXT} characters)`)
  const pending = post(proposal.space, clean, proposal.id)
    .then((sent) => (proposal.sent = sent))
    .finally(() => inflight.delete(proposal.id))
  inflight.set(proposal.id, pending)
  return pending
}
