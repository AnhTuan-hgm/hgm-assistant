import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { withMentions } from './mentions.mjs'
import { MAX_TEXT } from './proposal.mjs'

/**
 * Google Chat for the screen's Send button: straight REST calls, no AI and no MCP in between, so a message goes out
 * exactly as shown. It uses the sign-in the local google-chat server (workspace-mcp) already saved, whose scopes
 * include chat.messages. Only messages.create is ever called, and reactions.create when AnhTuan taps an emoji under a
 * message (2026-10-23): no edits, no deletes, no threads.
 */
const CHAT = 'https://chat.googleapis.com/v1/'
const PEOPLE = 'https://people.googleapis.com/v1/'
export const SPACE = /^spaces\/[A-Za-z0-9_-]+$/
const LABEL_TTL_MS = 10 * 60_000
// Google's People reads are quota-limited per user per minute (a 429). A person's name rarely changes, so each person is
// looked up once a day; a refused read is remembered for a minute so card refreshes do not retry at once.
const PERSON_TTL_MS = 24 * 3600_000
const REFUSED_TTL_MS = 60_000

const owner = () => (process.env.SCREEN_OWNER_EMAIL ?? '').toLowerCase()

/** Saved credentials: GCHAT_CREDENTIALS, or workspace-mcp's file for the owner. Read per call, never logged. */
export function credentials() {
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

const refused = new Map() // GET url -> { error, until }: a 429 remembered for REFUSED_TTL_MS

async function google(url, init = {}) {
  const read = !init.method || init.method === 'GET'
  const was = read ? refused.get(url) : null
  if (was && Date.now() < was.until) throw was.error
  const r = await fetch(url, { ...init, headers: { ...init.headers, authorization: `Bearer ${await accessToken()}` } })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) {
    const error = new Error(`Google ${r.status}: ${j.error?.message ?? 'request failed'}`)
    if (read && r.status === 429) refused.set(url, { error, until: Date.now() + REFUSED_TTL_MS })
    throw error
  }
  return j
}

const persons = new Map() // member name ('users/…') -> { value: People record, until }

/** One member's People record (names, emails), kept a day: describeSpace and membersOf both read names from it. */
async function personOf(member) {
  const hit = persons.get(member)
  if (hit && Date.now() < hit.until) return hit.value
  const value = await google(`${PEOPLE}${member.replace('users/', 'people/')}?personFields=names,emailAddresses`)
  persons.set(member, { value, until: Date.now() + PERSON_TTL_MS })
  return value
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
      const p = await personOf(member.name)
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

/* -------------------------------------------------------------------------- */
/* Reading, for the screen's Chat view (app/gchat, 2026-10-16): read only.      */
/* -------------------------------------------------------------------------- */

const MESSAGE = /^spaces\/[A-Za-z0-9_-]+\/messages\/[A-Za-z0-9_.-]+$/
const others = new Map() // space -> { value, until }: names of its other people, for a space without a name

/** A space's people other than the owner, each `{ name, avatar }`. The Chat API sends each member's name, email and photo. */
async function othersIn(space) {
  const hit = others.get(space)
  if (hit && Date.now() < hit.until) return hit.value
  const { memberships = [] } = await google(`${CHAT}${space}/members?pageSize=100`)
  const value = memberships
    .map((m) => m.member)
    .filter((m) => m?.type === 'HUMAN' && m.email?.toLowerCase() !== owner())
    .map((m) => ({ name: m.displayName || m.email, avatar: m.avatarUrl ?? null }))
    .filter((p) => p.name)
  others.set(space, { value, until: Date.now() + LABEL_TTL_MS })
  return value
}

const people = new Map() // space -> { value, until }: who a draft can tag (lib/mentions.mjs)

/** A space's people, each `{ id: 'users/…', name }`. A member without a name in the Chat API is looked up in People. */
export async function membersOf(space) {
  if (typeof space !== 'string' || !SPACE.test(space)) throw new Error(`not a Chat space id: ${space}`)
  const hit = people.get(space)
  if (hit && Date.now() < hit.until) return hit.value
  const { memberships = [] } = await google(`${CHAT}${space}/members?pageSize=1000`)
  const named = await Promise.all(
    memberships.map(async ({ member: m }) => {
      if (m?.type !== 'HUMAN' || !m.name) return []
      const p = m.displayName ? null : await personOf(m.name).catch(() => null)
      const name = m.displayName || p?.names?.[0]?.displayName
      return name ? [{ id: m.name, name }] : []
    }),
  )
  const value = named.flat()
  people.set(space, { value, until: Date.now() + LABEL_TTL_MS })
  return value
}

/**
 * Every space's last activity in one call, with no people looked up: enough to tell whether anything moved (lib/emma.mjs).
 */
export async function spaceActivity() {
  const out = []
  let page = ''
  do {
    const j = await google(`${CHAT}spaces?pageSize=1000${page ? `&pageToken=${encodeURIComponent(page)}` : ''}`)
    for (const s of j.spaces ?? []) out.push({ name: s.name, label: s.displayName ?? '', last: s.lastActiveTime ?? s.createTime ?? '' })
    page = j.nextPageToken ?? ''
  } while (page && out.length < 3000)
  return out
}

/**
 * His spaces, direct messages and group chats, most recently active first, each with a name to show. `onlyDms` looks up
 * members for his direct messages only (the TEAM orbit): 27 calls instead of 153, about 4 s faster cold (2026-10-23).
 */
export async function listSpaces(onlyDms = false) {
  const all = []
  let page = ''
  do {
    const j = await google(`${CHAT}spaces?pageSize=1000${page ? `&pageToken=${encodeURIComponent(page)}` : ''}`)
    all.push(...(j.spaces ?? []))
    page = j.nextPageToken ?? ''
  } while (page && all.length < 3000)
  const list = await Promise.all(
    (onlyDms ? all.filter((s) => s.spaceType === 'DIRECT_MESSAGE') : all).map(async (s) => {
      const kind = s.spaceType === 'DIRECT_MESSAGE' ? 'dm' : s.spaceType === 'GROUP_CHAT' ? 'group' : 'space'
      // People's photos for a DM or a group chat (the list shows them); a named space has none in the API.
      const people = kind === 'space' && s.displayName ? [] : await othersIn(s.name).catch(() => [])
      const named = s.displayName || people.map((p) => p.name).join(', ')
      return {
        name: s.name,
        kind,
        label: named || (kind === 'dm' ? 'Direct message' : 'Group chat'),
        avatars: people.flatMap((p) => p.avatar ?? []).slice(0, 2),
        uri: s.spaceUri ?? null,
        last: s.lastActiveTime ?? s.createTime ?? '',
      }
    }),
  )
  return list.sort((a, b) => b.last.localeCompare(a.last))
}

/** The latest `size` messages of a space (50, or a few for the TEAM orbit), oldest first, with who sent each and what it carries. */
export async function listMessages(space, size = 50) {
  if (typeof space !== 'string' || !SPACE.test(space)) throw new Error(`not a Chat space id: ${space}`)
  const j = await google(`${CHAT}${space}/messages?pageSize=${size}&orderBy=${encodeURIComponent('createTime desc')}`)
  return (j.messages ?? []).reverse().map((m) => ({
    name: m.name,
    sender: { name: m.sender?.displayName || 'Someone', avatar: m.sender?.avatarUrl ?? null, me: m.sender?.email?.toLowerCase() === owner() },
    text: m.text ?? '',
    time: m.createTime,
    attachments: (m.attachment ?? []).map((a, index) => ({
      index,
      name: a.contentName ?? 'attachment',
      type: a.contentType ?? '',
      media: Boolean(a.attachmentDataRef?.resourceName), // a Drive file has none: it opens in Google Chat
    })),
    // A custom emoji has no unicode; it shows as its count only in Google Chat.
    reactions: (m.emojiReactionSummaries ?? []).flatMap((r) => (r.emoji?.unicode ? [{ emoji: r.emoji.unicode, count: r.reactionCount ?? 1 }] : [])),
  }))
}

/** The emoji under each message in the screen, the only ones it can add. */
export const REACTIONS = ['👍', '❤️', '😂', '🎉', '🙏', '👀']

/** AnhTuan's own tap on an emoji under a message: one reaction, as him. Never called by the brain. */
export async function react(message, emoji) {
  if (typeof message !== 'string' || !MESSAGE.test(message)) throw new Error(`not a Chat message id: ${message}`)
  if (!REACTIONS.includes(emoji)) throw new Error(`not one of the screen's emoji: ${emoji}`)
  if (process.env.GCHAT_DRY_RUN === '1') return console.log(`[gchat] dry run: would react ${emoji} to ${message}`)
  await google(`${CHAT}${message}/reactions`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ emoji: { unicode: emoji } }) })
}

/** One attachment's bytes (an uploaded file, not a Drive link), or null when it has none to download. */
export async function attachment(message, index) {
  if (typeof message !== 'string' || !MESSAGE.test(message)) throw new Error(`not a Chat message id: ${message}`)
  const m = await google(CHAT + message)
  const a = m.attachment?.[index]
  const ref = a?.attachmentDataRef?.resourceName
  if (!ref) return null
  const r = await fetch(`${CHAT}media/${ref}?alt=media`, { headers: { authorization: `Bearer ${await accessToken()}` } })
  if (!r.ok || !r.body) throw new Error(`Google ${r.status}: could not download the attachment`)
  return { body: r.body, type: a.contentType ?? 'application/octet-stream', name: a.contentName ?? 'attachment' }
}

/**
 * Upload one file AnhTuan attached in the Chat view, for his next message in that space (media.upload). Returns what
 * the message's attachment list takes. Up to 200 MB, Google's limit. `file`: a path, or the bytes themselves (a draft's
 * screenshot, app/api/chat-send).
 */
export async function uploadAttachment(space, file, filename, type) {
  if (typeof space !== 'string' || !SPACE.test(space)) throw new Error(`not a Chat space id: ${space}`)
  if (process.env.GCHAT_DRY_RUN === '1') return { attachmentDataRef: { resourceName: 'dry-run', attachmentUploadToken: 'dry-run' } }
  const boundary = `hgm-${crypto.randomUUID()}`
  const body = Buffer.concat([
    Buffer.from(`--${boundary}\r\ncontent-type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ filename })}\r\n--${boundary}\r\ncontent-type: ${type}\r\n\r\n`),
    Buffer.isBuffer(file) ? file : await fs.promises.readFile(file),
    Buffer.from(`\r\n--${boundary}--`),
  ])
  const j = await google(`https://chat.googleapis.com/upload/v1/${space}/attachments:upload?uploadType=multipart`, {
    method: 'POST',
    headers: { 'content-type': `multipart/related; boundary=${boundary}` },
    body,
  })
  return { attachmentDataRef: j.attachmentDataRef }
}

/**
 * Create one message: its text, and any files uploadAttachment returned. Reusing requestId returns the message already
 * made instead of posting again.
 */
export async function postMessage(space, text, requestId, attachment = []) {
  if (process.env.GCHAT_DRY_RUN === '1') {
    console.log(`[gchat] dry run: would post ${text.length} characters and ${attachment.length} files to ${space}`)
    return { name: `${space}/messages/dry-run`, text, createTime: new Date().toISOString(), dryRun: true }
  }
  const j = await google(`${CHAT}${space}/messages?requestId=${encodeURIComponent(requestId)}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(attachment.length ? { ...(text && { text }), attachment } : { text }),
  })
  return { name: j.name, text: j.text, createTime: j.createTime }
}

const inflight = new Map() // proposal id -> pending send

/**
 * Send a draft once: concurrent taps share one request, a sent draft returns what was sent. Marks the proposal. Each
 * "@First Last" that names one member of the space goes out as a mention; the sent text kept is the one he saw. `attach`
 * gives the files that go with it (a draft's screenshot, app/api/chat-send); when it fails, nothing is sent.
 * @param {() => Promise<object[]>} [attach]
 */
export async function sendDraft(proposal, text, post = postMessage, attach = async () => []) {
  if (proposal.sent) return proposal.sent
  if (inflight.has(proposal.id)) return inflight.get(proposal.id)
  const clean = String(text ?? '').trim()
  if (!clean) throw new Error('the message is empty')
  if (clean.length > MAX_TEXT) throw new Error(`the message is too long (over ${MAX_TEXT} characters)`)
  const pending = Promise.all([attach(), clean.includes('@') ? membersOf(proposal.space) : []])
    .then(([files, members]) => post(proposal.space, withMentions(clean, members), proposal.id, files))
    .then((sent) => (proposal.sent = { ...sent, text: clean }))
    .finally(() => inflight.delete(proposal.id))
  inflight.set(proposal.id, pending)
  return pending
}
