import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { account, accountEnv, accountList, accountToken, accountTools, onOwnAccount, pickAccount, tokens } from './account.mjs'
import { CLAUDE_ACCOUNTS } from './settings.mjs'

// account.mjs reads his pick at each call: a scratch file, never the real ~/.hgm-screen/account.json. Lily's and the
// Web team's tokens are seeded, so no test reads them from the real Keychain: made-up ones in a real token's shape
// (sk-ant-oat01- and 40 characters at least), put together here so no secret scanner takes one for a leak.
const fake = (who) => `sk-ant-oat01-${who}-${'x'.repeat(40)}`
const LILY = fake('lily')
const WEBTEAM = fake('webteam')
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-account-'))
process.env.ACCOUNT_FILE = path.join(scratch, 'account.json')
tokens.set('hgm-claude-lily', LILY)
tokens.set('hgm-claude-webteam', WEBTEAM)
after(() => fs.rmSync(scratch, { recursive: true, force: true }))

test('his own login until he picks another; a pick is a known account with its token, and counts from the next call', () => {
  assert.equal(account(), CLAUDE_ACCOUNTS[0], 'no file: the first, this Mac own login')
  assert.equal(account().id, 'anhtuan')
  assert.ok(onOwnAccount())
  assert.deepEqual(pickAccount('nobody'), { error: 'unknown account' })
  assert.equal(fs.existsSync(process.env.ACCOUNT_FILE), false, 'a refused pick writes nothing')
  const out = pickAccount('lily')
  assert.equal(out.current, 'lily')
  assert.deepEqual(out.accounts.map((a) => [a.id, a.name, a.keychain, a.ready, a.invalid]), [
    ['anhtuan', 'AnhTuan', '', true, false],
    ['lily', 'Lily', 'hgm-claude-lily', true, false],
    ['webteam', 'Web team', 'hgm-claude-webteam', true, false],
  ])
  assert.ok(!JSON.stringify(out).includes('sk-ant-'), 'the menu never gets a token')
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
  assert.deepEqual(accountEnv(), { CLAUDE_CODE_OAUTH_TOKEN: LILY, ENABLE_CLAUDEAI_MCP_SERVERS: 'false' })
  assert.equal(accountTools(tools), 'mcp__google-chat__get_messages,Bash(gh pr view *)')
})

test('only a real setup token counts: a short value or a wrong prefix is not valid, never passed or shown', (t) => {
  t.after(() => {
    tokens.set('hgm-claude-webteam', WEBTEAM)
    fs.rmSync(process.env.ACCOUNT_FILE, { force: true })
  })
  const webteam = CLAUDE_ACCOUNTS.find((a) => a.id === 'webteam')
  for (const [why, value] of [
    ['a short value, 39 characters', `sk-ant-oat01-${'x'.repeat(26)}`],
    ['a wrong prefix', `sk-ant-api03-${'x'.repeat(40)}`],
    ['a character not allowed', `${WEBTEAM}.`],
    ['the 4 characters of 2026-12-01', 'abcd'],
  ]) {
    tokens.set('hgm-claude-webteam', value)
    assert.equal(accountToken(webteam), null, why)
    const row = accountList().accounts.find((a) => a.id === 'webteam')
    assert.deepEqual([row.ready, row.invalid], [false, true], `${why}: the menu says Token not valid`)
    fs.rmSync(process.env.ACCOUNT_FILE, { force: true })
    const out = pickAccount('webteam')
    assert.match(out.error, /^Token not valid for Web team: Keychain service hgm-claude-webteam /, `${why}: refused, naming its service`)
    assert.equal(fs.existsSync(process.env.ACCOUNT_FILE), false, `${why}: nothing written`)
    assert.ok(!JSON.stringify([out, accountList()]).includes(value), `${why}: the value is never returned`)
    fs.writeFileSync(process.env.ACCOUNT_FILE, JSON.stringify({ id: 'webteam' })) // a pick made while it was good
    assert.equal(account().id, 'anhtuan', `${why}: that pick counts as his own login`)
    assert.ok(onOwnAccount())
    assert.deepEqual(accountEnv(), {}, `${why}: no token passed`)
    assert.deepEqual(accountEnv(webteam), {}, `${why}: not even for that account by name`)
  }
  const good = `sk-ant-oat01-${'x'.repeat(27)}`
  tokens.set('hgm-claude-webteam', good)
  assert.equal(accountToken(webteam), good, 'a good one counts, from 40 characters')
  assert.deepEqual(accountList().accounts.find((a) => a.id === 'webteam'), { id: 'webteam', name: 'Web team', keychain: 'hgm-claude-webteam', ready: true, invalid: false })
  assert.equal(account().id, 'webteam', 'and the pick counts again')
  assert.deepEqual(accountEnv(), { CLAUDE_CODE_OAUTH_TOKEN: good, ENABLE_CLAUDEAI_MCP_SERVERS: 'false' })
  assert.equal(pickAccount('webteam').current, 'webteam')
})

test('a token the Keychain does not have is null, and asked for again next time', () => {
  // a made-up service, so the real Keychain is only asked for something it does not hold
  const missing = { keychain: `hgm-claude-test-${crypto.randomUUID()}` }
  assert.equal(accountToken(missing), null)
  assert.equal(tokens.has(missing.keychain), false, 'a miss is not kept')
  assert.equal(accountToken({ id: 'anhtuan' }), null, 'no Keychain service: no token')
})
