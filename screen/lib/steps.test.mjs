import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { extractProposal } from './proposal.mjs'
import { NETLIFY_ENV_TOOL, RSVP_TOOL, SQL_TOOL, readOnlySql, runStep, stepArgs, stepRefusal, toolRefusal } from './steps.mjs'

const SITE = '3f2a1b4c-5d6e-4f70-8a9b-0c1d2e3f4a5b'
const REF = 'iymhjrmmgwrxdggcvmjn'
const block = (head, body = '') => `Ready.\n\`\`\`run-step\n${head}\n${body}\n\`\`\``
const GUARD = path.join(path.dirname(fileURLToPath(import.meta.url)), '../scripts/tool-guard.mjs')

test('a run-step block becomes a step card; a bad target, a missing value or an unknown step does not', () => {
  assert.deepEqual(extractProposal(block(`supabase-sql ${REF}`, 'alter table clients add column notes text')), {
    text: 'Ready.',
    draft: { kind: 'step', step: 'supabase-sql', target: REF, value: 'alter table clients add column notes text' },
  })
  assert.deepEqual(extractProposal(block(`netlify-env ${SITE} RESEND_FROM`, 'hello@hiddengem.media')).draft, { kind: 'step', step: 'netlify-env', target: SITE, key: 'RESEND_FROM', value: 'hello@hiddengem.media' })
  assert.equal(extractProposal(block(`netlify-deploy ${SITE}`)).draft.value, '')
  assert.equal(extractProposal(block('github-repo hgmwebteam/aranya-mockup', 'Aranya mockup')).draft.target, 'hgmwebteam/aranya-mockup')
  assert.equal(extractProposal(block('github-repo someone-else/x')).draft, null, 'only hgmwebteam repos')
  assert.equal(extractProposal(block('netlify-deploy aranya-website')).draft, null, 'a site goes by its id')
  assert.equal(extractProposal(block(`supabase-sql ${REF}`)).draft, null, 'no SQL, no card')
  assert.equal(extractProposal(block(`netlify-env ${SITE}`, 'x')).draft, null, 'no key, no card')
  assert.equal(extractProposal(block(`netlify-delete ${SITE}`)).draft, null)
})

test('stepRefusal: booking or money, deletes, drops and a second statement stop it; a plain step does not', () => {
  const step = (s, target, value, key) => ({ kind: 'step', step: s, target, value, ...(key && { key }) })
  assert.equal(stepRefusal(step('supabase-sql', REF, 'alter table clients add column notes text;')), '')
  assert.equal(stepRefusal(step('netlify-deploy', SITE, '')), '')
  assert.match(stepRefusal(step('netlify-env', SITE, 'sk_live_1', 'STRIPE_SECRET_KEY')), /Leshan/)
  assert.match(stepRefusal(step('supabase-sql', REF, 'update bookings set nights = 2')), /Leshan/)
  assert.match(stepRefusal(step('github-repo', 'hgmwebteam/taberg-checkout', '')), /Leshan/)
  assert.match(stepRefusal(step('supabase-sql', REF, 'drop table clients')), /deletes or drops/)
  assert.match(stepRefusal(step('supabase-sql', REF, 'DELETE FROM clients')), /deletes or drops/)
  assert.match(stepRefusal(step('supabase-sql', REF, 'alter table a add column b text; alter table c add column d text')), /more than one/)
})

test('readOnlySql: the brain runs one read statement, never a write hidden in one', () => {
  for (const q of ['select * from clients limit 5;', 'with x as (select 1) select * from x', 'select created_at, updated_at, deleted_at from clients'])
    assert.equal(readOnlySql(q), '', q)
  for (const q of [
    'insert into clients (name) values (1)',
    'select 1; delete from clients',
    'with gone as (delete from clients returning *) select * from gone',
    'select * into backup from clients',
    "select pg_terminate_backend(123)",
    "select set_config('role', 'postgres', false)",
    'alter table clients add column x text',
    '',
  ])
    assert.match(readOnlySql(q), /SELECT only/, q)
})

test('toolRefusal: a step job makes only the call on its card, and only once; the brain only reads', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'step-test-'))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  const step = { kind: 'step', step: 'netlify-env', target: SITE, key: 'RESEND_FROM', value: 'hello@hiddengem.media' }
  fs.writeFileSync(path.join(dir, 'step.json'), JSON.stringify(step))
  const call = (params, operation = 'manage-env-vars') => ({ selectSchema: { operation, params } })
  const exact = { siteId: SITE, envVarKey: 'RESEND_FROM', envVarValue: 'hello@hiddengem.media', upsertEnvVar: true }
  assert.match(toolRefusal(NETLIFY_ENV_TOOL, call({ ...exact, envVarValue: 'other' }), dir), /differs .* in envVarValue\. The step is still unused/)
  assert.match(toolRefusal(NETLIFY_ENV_TOOL, call({ ...exact, deleteEnvVar: true }), dir), /in deleteEnvVar\./)
  assert.match(toolRefusal(NETLIFY_ENV_TOOL, call({ siteId: SITE, name: 'x' }, 'update-project-name'), dir), /in operation, envVarKey, envVarValue, upsertEnvVar\./)
  assert.match(toolRefusal(SQL_TOOL, { project_id: REF, query: 'select 1' }, dir), /Refused mcp__claude_ai_Supabase__execute_sql: it is not this step's tool\. The step is still unused/)
  assert.equal(toolRefusal(NETLIFY_ENV_TOOL, call(exact), dir), '')
  assert.match(toolRefusal(NETLIFY_ENV_TOOL, call(exact), dir), /already ran once/)
  // without a step: the brain's own calls
  assert.equal(toolRefusal(SQL_TOOL, { project_id: REF, query: 'select 1' }), '')
  assert.match(toolRefusal(SQL_TOOL, { project_id: REF, query: 'update clients set name = 1' }), /SELECT only/)
  assert.equal(toolRefusal('mcp__claude_ai_Asana__get_task', { task_gid: '1' }), '')
})

// Lucas's netlify-env card (Run at 11:23 AM, 2026-12-04) came back "Not run" with no word on what the guard refused.
test('toolRefusal: the step passes as JSON text too, once; a refusal names the tool or field, never a value', (t) => {
  const step = { kind: 'step', step: 'netlify-env', target: SITE, key: 'BRAND', value: 'card-secret-value' }
  const folder = () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'step-test-'))
    t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
    fs.writeFileSync(path.join(dir, 'step.json'), JSON.stringify(step))
    return dir
  }
  const params = { siteId: SITE, envVarKey: 'BRAND', envVarValue: 'card-secret-value', upsertEnvVar: true }
  const schema = (p = params) => ({ operation: 'manage-env-vars', params: p })
  const noValue = (why) => {
    assert.ok(why, 'refused')
    for (const v of ['card-secret-value', 'sent-other-value', SITE]) assert.ok(!why.includes(v), `${why} names ${v}`)
    return why
  }

  // selectSchema as JSON text, and its params as JSON text inside an object: each the exact call, once
  for (const input of [{ selectSchema: JSON.stringify(schema()) }, { selectSchema: { operation: 'manage-env-vars', params: JSON.stringify(params) } }]) {
    const dir = folder()
    assert.equal(toolRefusal(NETLIFY_ENV_TOOL, input, dir), '')
    assert.match(toolRefusal(NETLIFY_ENV_TOOL, input, dir), /already ran once/)
  }

  const dir = folder()
  assert.match(noValue(toolRefusal(NETLIFY_ENV_TOOL, { selectSchema: '{"operation": "manage-env-vars", "params": {' }, dir)), /differs .* in operation, siteId/)
  assert.match(noValue(toolRefusal(NETLIFY_ENV_TOOL, { selectSchema: { operation: 'manage-env-vars', params: 'not json' } }, dir)), /in siteId, envVarKey/)
  assert.match(noValue(toolRefusal(NETLIFY_ENV_TOOL, { selectSchema: JSON.stringify(schema({ ...params, envVarValue: 'sent-other-value' })) }, dir)), /in envVarValue\./)
  assert.match(noValue(toolRefusal(NETLIFY_ENV_TOOL, { selectSchema: schema({ ...params, siteId: 'other-site', getAllEnvVars: true }) }, dir)), /in siteId, getAllEnvVars\./)
  assert.match(noValue(toolRefusal('mcp__claude_ai_Netlify__netlify-project-services-reader', { selectSchema: schema() }, dir)), /^Refused mcp__claude_ai_Netlify__netlify-project-services-reader: .* still unused/)
  // none of those used the step: the exact call still goes through, once
  assert.equal(toolRefusal(NETLIFY_ENV_TOOL, { selectSchema: schema() }, dir), '')
  assert.match(toolRefusal(NETLIFY_ENV_TOOL, { selectSchema: schema() }, dir), /already ran once/)

  // a SQL step's refusal names project_id or query, never the statement
  const sqlDir = fs.mkdtempSync(path.join(os.tmpdir(), 'step-test-'))
  t.after(() => fs.rmSync(sqlDir, { recursive: true, force: true }))
  fs.writeFileSync(path.join(sqlDir, 'step.json'), JSON.stringify({ kind: 'step', step: 'supabase-sql', target: REF, value: 'alter table a add column card_col text' }))
  const why = toolRefusal(SQL_TOOL, { project_id: 'otherref', query: 'alter table a add column sent_col text' }, sqlDir)
  assert.match(why, /in project_id, query\./)
  for (const v of ['card_col', 'sent_col', 'otherref', REF]) assert.ok(!why.includes(v), why)
  assert.equal(toolRefusal(SQL_TOOL, { project_id: REF, query: 'alter table a add column card_col text;' }, sqlDir), '')
})

test('stepArgs: the -p ask carries the exact tool input as one JSON object, and the rules say a refused other call leaves the step unused', () => {
  const ask = (step) => {
    const args = stepArgs(step, '/tmp/hgm-step-x')
    return { ask: args[args.indexOf('-p') + 1], rules: args[args.indexOf('--append-system-prompt') + 1] }
  }
  const env = ask({ step: 'netlify-env', target: SITE, key: 'BRAND', value: 'arc "cabins"\nline 2' })
  assert.match(env.ask, new RegExp(`^Make one call to ${NETLIFY_ENV_TOOL} with this input, passed verbatim as one JSON object:\n`))
  assert.deepEqual(JSON.parse(env.ask.split('\n').slice(1).join('\n')), {
    selectSchema: { operation: 'manage-env-vars', params: { siteId: SITE, envVarKey: 'BRAND', envVarValue: 'arc "cabins"\nline 2', upsertEnvVar: true } },
  })
  const q = ask({ step: 'supabase-sql', target: REF, value: 'alter table a add column b text' })
  assert.deepEqual(JSON.parse(q.ask.split('\n').slice(1).join('\n')), { project_id: REF, query: 'alter table a add column b text' })
  assert.match(env.rules, /still unused: then make the step's call/)
  assert.match(env.rules, /Never make the step's call twice/)
})

test('toolRefusal: the brain answers an invite, but never with a note to the organizer', () => {
  const rsvp = (extra = {}) => ({ eventId: 'e1', responseStatus: 'accepted', ...extra })
  assert.equal(toolRefusal(RSVP_TOOL, rsvp()), '')
  assert.equal(toolRefusal(RSVP_TOOL, rsvp({ responseComment: '' })), '')
  assert.match(toolRefusal(RSVP_TOOL, rsvp({ responseComment: 'See you there!' })), /no comment/)
})

test('scripts/tool-guard.mjs blocks with exit 2, lets a read through, and blocks when it cannot tell', () => {
  const hook = (input) => spawnSync(process.execPath, [GUARD], { input, encoding: 'utf8' })
  const read = hook(JSON.stringify({ tool_name: SQL_TOOL, tool_input: { project_id: REF, query: 'select 1' } }))
  assert.equal(read.status, 0, read.stderr)
  const write = hook(JSON.stringify({ tool_name: SQL_TOOL, tool_input: { project_id: REF, query: 'drop table clients' } }))
  assert.equal(write.status, 2)
  assert.match(write.stderr, /SELECT only/)
  assert.equal(hook('not json').status, 2, 'fails closed: exit 1 would let the call through')
})

// Olivia's daily review, 2026-11-02: Lucas could not read stay-on-30a #9 and guessed; it was merged against its own body.
test("toolRefusal: every agent's shell reads one PR in the exact shape; the Figma import only in Noah's or Lucy's own chat", () => {
  const view = (owner, rest = ' --json title,body,state,mergedAt,files') => `gh pr view https://github.com/${owner}/stay-on-30a/pull/9${rest}`
  for (const owner of ['AnhTuan-hgm', 'hgmwebteam']) {
    assert.equal(toolRefusal('Bash', { command: view(owner) }), '', owner)
    assert.equal(toolRefusal('Bash', { command: view(owner, ' --json body') }), '', owner)
  }
  for (const bad of [
    view('someone-else'),
    view('hgmwebteam', ' --web'),
    view('hgmwebteam', ' --json body --web'),
    view('hgmwebteam', ' --json body --jq .body'),
    view('hgmwebteam', ' --json body; rm -rf designs'),
    view('hgmwebteam', ' --json $(cat .env.local)'),
    view('hgmwebteam', ' --json body | sh'),
    view('hgmwebteam', ' --json body > out.txt'),
    view('hgmwebteam', ''),
    'gh pr view 9 --json body',
    'gh pr merge https://github.com/hgmwebteam/stay-on-30a/pull/9 --squash',
    'git pull --ff-only origin main',
  ]) assert.match(toolRefusal('Bash', { command: bad }), /only shell command/, bad)

  const IMPORT = 'node screen/scripts/figma-import.mjs designs/paradise-pointe/event-draft.html https://www.figma.com/api/upload/abc'
  assert.match(toolRefusal('Bash', { command: IMPORT }), /only shell command/, "not from a chat that isn't Noah's or Lucy's")
  assert.equal(toolRefusal('Bash', { command: IMPORT }, '', true), '', "Noah's or Lucy's own chat")
  assert.equal(toolRefusal('Bash', { command: view('hgmwebteam') }, '', true), '', 'they read PRs too')

  // through the hook itself: argv[3] "figma" marks their chat, argv[2] stays the step folder
  const hook = (command, ...argv) => spawnSync(process.execPath, [GUARD, ...argv], { input: JSON.stringify({ tool_name: 'Bash', tool_input: { command } }), encoding: 'utf8' })
  assert.equal(hook(view('AnhTuan-hgm')).status, 0)
  assert.equal(hook(IMPORT).status, 2)
  assert.equal(hook(IMPORT, '', 'figma').status, 0)
})

// AnhTuan in Olivia's chat, 2026-12-01: Felix's browser in his own chats, from Kyle's web-guard.mjs browserCheck.
test("toolRefusal in Felix's own chat: no page scripts or network tools, no password field, uploads only from the uploads folder", (t) => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'felix-guard-'))
  const uploads = path.join(base, 'uploads')
  const before = process.env.SCREEN_UPLOADS
  process.env.SCREEN_UPLOADS = uploads
  t.after(() => (before === undefined ? delete process.env.SCREEN_UPLOADS : (process.env.SCREEN_UPLOADS = before)))
  t.after(() => fs.rmSync(base, { recursive: true, force: true }))
  fs.mkdirSync(uploads)
  const pic = path.join(uploads, 'a1b2.png')
  const secret = path.join(base, 'id_rsa')
  fs.writeFileSync(pic, 'png')
  fs.writeFileSync(secret, 'key')
  fs.symlinkSync(secret, path.join(uploads, 'link.png'))
  const felix = (tool, input = {}) => toolRefusal(`mcp__playwright__${tool}`, input, '', false, true)

  for (const tool of ['browser_evaluate', 'browser_run_code_unsafe', 'browser_network_requests', 'browser_network_request', 'browser_drop', 'browser_install'])
    assert.match(felix(tool), /off in Felix's browser/, tool)
  for (const url of ['javascript:alert(document.cookie)', ' JavaScript:void(0)', 'data:text/html,<script>fetch(1)</script>', 'file:///etc/passwd', 'chrome://settings'])
    assert.match(felix('browser_navigate', { url }), /Web pages only/, url)
  for (const [tool, input] of [
    ['browser_navigate', { url: 'https://staywithbranch.com/wp-admin' }],
    ['browser_navigate', { url: 'staywithbranch.com/wp-admin/post.php?post=12&action=edit' }],
    ['browser_navigate', { url: 'about:blank' }],
    ['browser_click', { element: 'Edit page', target: 'e3' }],
    ['browser_type', { element: 'Title', target: 'e7', text: 'Spring offers' }],
    ['browser_type', { element: 'Bypass list', target: 'e8', text: 'x' }],
    ['browser_fill_form', { fields: [{ name: 'Site Title', type: 'textbox', target: 'e2', value: 'Branch' }] }],
    ['browser_file_upload', { paths: [pic] }],
    ['browser_take_screenshot', {}],
  ])
    assert.equal(felix(tool, input), '', `${tool} ${JSON.stringify(input)}`)
  // a field named as a password or sign-in code (Kyle's words), or WordPress's own password fields by their selector
  for (const input of [
    { element: 'Password', target: 'e5' },
    { element: 'New password', target: 'e9' },
    { element: 'Field', target: '#user_pass' },
    { element: 'Field', target: 'input[name=pass1]' },
    { element: 'Verification code (2FA)', target: 'e4' },
    { element: 'PIN', target: 'e4' },
  ])
    assert.match(felix('browser_type', { ...input, text: 'x' }), /never yours/, JSON.stringify(input))
  const login = [{ name: 'Username', type: 'textbox', target: 'e1', value: 'a' }, { name: 'Password', type: 'textbox', target: 'e2', value: 'b' }]
  assert.match(felix('browser_fill_form', { fields: login }), /never yours/)
  assert.match(felix('browser_type', { target: 'e5', text: 'x' }), /Say which field/, 'a field he does not name could be any')
  // an upload: only a file in the uploads folder, by its full path, never a link out of it
  for (const paths of [[secret], ['a1b2.png'], [path.join(uploads, 'link.png')], [path.join(uploads, 'gone.png')], [pic, secret]])
    assert.match(felix('browser_file_upload', { paths }), /only from the screen's uploads folder/, String(paths))
  // his shell keeps the team's one PR read
  assert.match(toolRefusal('Bash', { command: 'cat ~/.hgm-screen/felix-state.json' }, '', false, true), /only shell command/)

  // through the hook itself: argv[3] "felix" marks his chat; without it the hook is not asked about the browser at all
  const hook = (tool_name, tool_input, ...argv) => spawnSync(process.execPath, [GUARD, ...argv], { input: JSON.stringify({ tool_name, tool_input }), encoding: 'utf8' })
  assert.equal(hook('mcp__playwright__browser_evaluate', { function: '() => document.cookie' }, '', 'felix').status, 2)
  assert.equal(hook('mcp__playwright__browser_file_upload', { paths: [secret] }, '', 'felix').status, 2)
  assert.equal(hook('mcp__playwright__browser_file_upload', { paths: [pic] }, '', 'felix').status, 0)
})

test('runStep: gh makes the repo, the Netlify CLI starts the build, a connector step goes to its job; a refused one never runs', async () => {
  const calls = []
  const run = async (args) => (calls.push(['gh', ...args]), 'https://github.com/hgmwebteam/aranya-mockup\n')
  const cli = async (args) => (calls.push(['netlify', ...args]), JSON.stringify({ id: 'b1', deploy_id: 'd1' }))
  const job = async (s) => (calls.push(['job', s.step]), { ok: true, said: 'Done: 1 row' })
  const ways = { run, cli, job }
  const repo = await runStep({ step: 'github-repo', target: 'hgmwebteam/aranya-mockup', value: 'Aranya mockup' }, ways)
  assert.match(repo.said, /Created https:\/\/github.com\/hgmwebteam\/aranya-mockup, private, with a README/)
  assert.match((await runStep({ step: 'netlify-deploy', target: SITE, value: '' }, ways)).said, /deploy d1/)
  assert.deepEqual(await runStep({ step: 'supabase-sql', target: REF, value: 'alter table clients add column notes text' }, ways), { ok: true, said: 'Done: 1 row' })
  await assert.rejects(runStep({ step: 'supabase-sql', target: REF, value: 'drop table clients' }, ways), /deletes or drops/)
  assert.deepEqual(calls, [
    ['gh', 'repo', 'create', 'hgmwebteam/aranya-mockup', '--private', '--add-readme', '--description', 'Aranya mockup'],
    ['netlify', 'api', 'createSiteBuild', '--data', JSON.stringify({ site_id: SITE })],
    ['job', 'supabase-sql'],
  ])
})

test('stepArgs: the job may use only its one write tool, every MCP call goes past the guard with its step folder', () => {
  const args = stepArgs({ step: 'supabase-sql', target: REF, value: 'select 1' }, '/tmp/hgm-step-x')
  assert.equal(args[args.indexOf('--allowedTools') + 1], `${SQL_TOOL},ToolSearch`)
  assert.equal(args[args.indexOf('--tools') + 1], 'ToolSearch')
  assert.equal(args[args.indexOf('--permission-prompts') + 1], 'none')
  const hook = JSON.parse(args[args.indexOf('--settings') + 1]).hooks.PreToolUse[0]
  assert.equal(hook.matcher, 'mcp__.*')
  assert.match(hook.hooks[0].command, /^node ".*screen\/scripts\/tool-guard\.mjs" "\/tmp\/hgm-step-x"$/)
})

test('call guard blocks writes and unknown tools even if user settings allow them', () => {
  const hook = (tool_name, tool_input = {}) => spawnSync(process.execPath, [GUARD, '', 'call'], {
    input: JSON.stringify({ tool_name, tool_input }), encoding: 'utf8',
  })
  for (const name of ['mcp__claude_ai_Google_Calendar__create_event', 'mcp__claude_ai_Asana__update_tasks', 'mcp__google-chat__send_message', 'mcp__playwright__browser_click', 'mcp__figma__use_figma', 'Bash', 'Write', 'Edit', 'Skill', 'unknown'])
    assert.equal(hook(name).status, 2, name)
  for (const name of ['Read', 'ToolSearch', 'mcp__claude_ai_Asana__get_my_tasks', 'mcp__claude_ai_Google_Calendar__list_events'])
    assert.equal(hook(name).status, 0, name)
  assert.equal(hook(SQL_TOOL, { query: 'delete from tasks' }).status, 2)
  assert.equal(hook(SQL_TOOL, { query: 'select * from tasks' }).status, 0)
})
