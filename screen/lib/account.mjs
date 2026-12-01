import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { CLAUDE_ACCOUNTS, dataPath } from './settings.mjs'

/**
 * The Claude account the team runs on (AnhTuan in Olivia's chat, 2026-11-24): his pick in the menu beside Pause team,
 * kept in his data folder's account.json and read at each call, so it counts from the next claude the screen starts
 * (lib/brain.mjs claudeEnv). The first of settings.json `claudeAccounts` is this Mac's own login; any other runs on its
 * `claude setup-token` token from the Keychain, with no claude.ai connector.
 */
const file = () => process.env.ACCOUNT_FILE ?? dataPath('account.json')
const own = CLAUDE_ACCOUNTS[0]

/**
 * The account his pick names, else the first. A missing or broken file, an id settings.json no longer has, or an account
 * whose token is not valid (tokenOf) is the first.
 */
export function account() {
  try {
    const { id } = JSON.parse(fs.readFileSync(file(), 'utf8'))
    const a = CLAUDE_ACCOUNTS.find((x) => x.id === id)
    return a && (a === own || accountToken(a)) ? a : own
  } catch {
    return own
  }
}
export const onOwnAccount = () => account() === own

/** Tokens found in the Keychain, by service, read once per server process like lib/tts.ts elevenKey. A test seeds it. */
export const tokens = new Map()
// A real `claude setup-token` token: sk-ant-oat01- first, 40 characters at least (its 13 and 27 more), all letters,
// digits, - and _.
const SETUP_TOKEN = /^sk-ant-oat01-[\w-]{27,}$/

/**
 * Where an account's token stands, the one check every use goes through (AnhTuan in Olivia's chat, 2026-12-01: a
 * 4-character value in hgm-claude-webteam had every agent turn fail "401 Invalid bearer token"): `{ token }` when its
 * Keychain service holds a real setup token, `{ invalid: true }` when it holds anything else, `{}` when nothing. Only a
 * real token is kept, so a miss or a value not valid is read again next time and one put right later counts. The value
 * leaves this file only as accountEnv's CLAUDE_CODE_OAUTH_TOKEN: never printed, logged or returned to a page.
 */
function tokenOf(a) {
  if (!a?.keychain) return {}
  let value = tokens.get(a.keychain)
  if (value === undefined) {
    try {
      // stderr ignored: a miss prints "could not be found"; the timeout keeps a locked Keychain from holding the server
      value = execFileSync('security', ['find-generic-password', '-s', a.keychain, '-w'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 5000 }).trim()
    } catch {
      return {}
    }
  }
  if (!SETUP_TOKEN.test(value)) return value ? { invalid: true } : {}
  tokens.set(a.keychain, value)
  return { token: value }
}
/** An account's token from its Keychain service when it is a real setup token, else null. */
export const accountToken = (a) => tokenOf(a).token ?? null

/**
 * What a claude gets on top of the server's env: nothing on the first account; on another, its token, and the claude.ai
 * connectors switched off (ENABLE_CLAUDEAI_MCP_SERVERS, read in claude 2.1.329), so no agent reads or writes Asana,
 * Calendar, Gmail, Drive, Netlify or Supabase as that person, even a tool his user settings pre-approve. An account whose
 * token is not valid gets nothing either, as account() counts it the first.
 */
export function accountEnv(a = account()) {
  const token = a && a !== own ? accountToken(a) : null
  return token ? { CLAUDE_CODE_OAUTH_TOKEN: token, ENABLE_CLAUDEAI_MCP_SERVERS: 'false' } : {}
}

/** A comma list of allowed tools, less every mcp__claude_ai_* one on any account but the first (lib/brain.mjs brainRules). */
export const accountTools = (tools) => (onOwnAccount() ? tools : tools.split(',').filter((t) => !t.startsWith('mcp__claude_ai_')).join(','))

/**
 * The menu's list: each account, `ready` once its Keychain service holds a real token (the first always is), `invalid`
 * when it holds anything else (the menu's "Token not valid"), and the one in use. Never a token.
 */
export const accountList = () => ({
  current: account()?.id ?? '',
  accounts: CLAUDE_ACCOUNTS.map((a) => {
    const { token, invalid = false } = a === own ? { token: true } : tokenOf(a)
    return { id: a.id, name: a.name, keychain: a.keychain ?? '', ready: Boolean(token), invalid }
  }),
})

/** His pick (app/api/agents/account): a known account that is ready, else an error and nothing written. Temp file then rename. */
export function pickAccount(id) {
  const a = CLAUDE_ACCOUNTS.find((x) => x.id === id)
  if (!a) return { error: 'unknown account' }
  const { token, invalid } = a === own ? { token: true } : tokenOf(a)
  if (invalid) return { error: `Token not valid for ${a.name}: Keychain service ${a.keychain} holds no token from claude setup-token.` }
  if (!token) return { error: `No token for ${a.name} in Keychain service ${a.keychain}.` }
  const f = file()
  fs.mkdirSync(path.dirname(f), { recursive: true })
  fs.writeFileSync(`${f}.tmp`, JSON.stringify({ id }))
  fs.renameSync(`${f}.tmp`, f)
  return accountList()
}
