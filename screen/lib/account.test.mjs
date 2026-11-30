import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { account, accountEnv, accountToken, accountTools, onOwnAccount, pickAccount, tokens } from './account.mjs'
import { CLAUDE_ACCOUNTS } from './settings.mjs'

// account.mjs reads his pick at each call: a scratch file, never the real ~/.hgm-screen/account.json. Lily's and the
// Web team's tokens are seeded, so no test reads them from the real Keychain.
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-account-'))
process.env.ACCOUNT_FILE = path.join(scratch, 'account.json')
tokens.set('hgm-claude-lily', 'lily-token')
tokens.set('hgm-claude-webteam', 'webteam-token')
after(() => fs.rmSync(scratch, { recursive: true, force: true }))

test('his own login until he picks another; a pick is a known account with its token, and counts from the next call', () => {
  assert.equal(account(), CLAUDE_ACCOUNTS[0], 'no file: the first, this Mac own login')
  assert.equal(account().id, 'anhtuan')
  assert.ok(onOwnAccount())
  assert.deepEqual(pickAccount('nobody'), { error: 'unknown account' })
  assert.equal(fs.existsSync(process.env.ACCOUNT_FILE), false, 'a refused pick writes nothing')
  const out = pickAccount('lily')
  assert.equal(out.current, 'lily')
  assert.deepEqual(out.accounts.map((a) => [a.id, a.name, a.keychain, a.ready]), [
    ['anhtuan', 'AnhTuan', '', true],
    ['lily', 'Lily', 'hgm-claude-lily', true],
    ['webteam', 'Web team', 'hgm-claude-webteam', true],
  ])
  assert.ok(!/lily-token|webteam-token/.test(JSON.stringify(out)), 'the menu never gets a token')
  assert.equal(account().name, 'Lily')
  assert.ok(!onOwnAccount())
  fs.writeFileSync(process.env.ACCOUNT_FILE, '{not json')
  assert.equal(account().id, 'anhtuan', 'a broken file is his own login')
  fs.writeFileSync(process.env.ACCOUNT_FILE, JSON.stringify({ id: 'gone' }))
  assert.equal(account().id, 'anhtuan', 'and so is an account settings.json no longer has')
})

test('on another account a claude gets its token and no claude.ai connector, and no mcp__claude_ai_ tool is allowed', (t) => {
  t.after(() => fs.rmSync(process.env.ACCOUNT_FILE, { force: true }))
  const tools = 'mcp__claude_ai_Asana__update_tasks,mcp__google-chat__get_messages,mcp__claude_ai_Supabase__execute_sql,Bash(gh pr view *)'
  pickAccount('anhtuan')
  assert.deepEqual(accountEnv(), {}, 'his own login: nothing added')
  assert.equal(accountTools(tools), tools)
  pickAccount('lily')
  assert.deepEqual(accountEnv(), { CLAUDE_CODE_OAUTH_TOKEN: 'lily-token', ENABLE_CLAUDEAI_MCP_SERVERS: 'false' })
  assert.equal(accountTools(tools), 'mcp__google-chat__get_messages,Bash(gh pr view *)')
})

test('a token the Keychain does not have is null, and asked for again next time', () => {
  // a made-up service, so the real Keychain is only asked for something it does not hold
  const missing = { keychain: `hgm-claude-test-${crypto.randomUUID()}` }
  assert.equal(accountToken(missing), null)
  assert.equal(tokens.has(missing.keychain), false, 'a miss is not kept')
  assert.equal(accountToken({ id: 'anhtuan' }), null, 'no Keychain service: no token')
})
