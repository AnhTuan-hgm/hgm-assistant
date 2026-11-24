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

/** The account his pick names, else the first. A missing or broken file, or an id settings.json no longer has, is the first. */
export function account() {
  try {
    const { id } = JSON.parse(fs.readFileSync(file(), 'utf8'))
    return CLAUDE_ACCOUNTS.find((a) => a.id === id) ?? own
  } catch {
    return own
  }
}
export const onOwnAccount = () => account() === own

/** Tokens found in the Keychain, by service, read once per server process like lib/tts.ts elevenKey. A test seeds it. */
export const tokens = new Map()
/** An account's token from its Keychain service, or null. A miss is looked up again next time, so one added later counts. */
export function accountToken(a) {
  if (!a?.keychain) return null
  if (!tokens.has(a.keychain)) {
    try {
      // stderr ignored: a miss prints "could not be found"; the timeout keeps a locked Keychain from holding the server
      const token = execFileSync('security', ['find-generic-password', '-s', a.keychain, '-w'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 5000 }).trim()
      if (token) tokens.set(a.keychain, token)
    } catch {}
  }
  return tokens.get(a.keychain) ?? null
}

/**
 * What a claude gets on top of the server's env: nothing on the first account; on another, its token, and the claude.ai
 * connectors switched off (ENABLE_CLAUDEAI_MCP_SERVERS, read in claude 2.1.329), so no agent reads or writes Asana,
 * Calendar, Gmail, Drive, Netlify or Supabase as that person, even a tool his user settings pre-approve.
 */
export function accountEnv(a = account()) {
  if (!a || a === own) return {}
  return { CLAUDE_CODE_OAUTH_TOKEN: accountToken(a) ?? '', ENABLE_CLAUDEAI_MCP_SERVERS: 'false' }
}

/** A comma list of allowed tools, less every mcp__claude_ai_* one on any account but the first (lib/brain.mjs brainRules). */
export const accountTools = (tools) => (onOwnAccount() ? tools : tools.split(',').filter((t) => !t.startsWith('mcp__claude_ai_')).join(','))

/** The menu's list: each account, `ready` once its token is in the Keychain (the first always is), and the one in use. */
export const accountList = () => ({
  current: account()?.id ?? '',
  accounts: CLAUDE_ACCOUNTS.map((a) => ({ id: a.id, name: a.name, keychain: a.keychain ?? '', ready: a === own || Boolean(accountToken(a)) })),
})

/** His pick (app/api/agents/account): a known account that is ready, else an error and nothing written. Temp file then rename. */
export function pickAccount(id) {
  const a = CLAUDE_ACCOUNTS.find((x) => x.id === id)
  if (!a) return { error: 'unknown account' }
  if (a !== own && !accountToken(a)) return { error: `No token for ${a.name} in Keychain service ${a.keychain}.` }
  const f = file()
  fs.mkdirSync(path.dirname(f), { recursive: true })
  fs.writeFileSync(`${f}.tmp`, JSON.stringify({ id }))
  fs.renameSync(`${f}.tmp`, f)
  return accountList()
}
