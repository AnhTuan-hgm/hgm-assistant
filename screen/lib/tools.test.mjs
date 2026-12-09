import assert from 'node:assert/strict'
import test from 'node:test'
import { BRAIN_TOOLS, agentAllowed } from './brain.mjs'
import { toolGroups, toolKind } from './tools.mjs'

// what app/api/agents/tools gives an agent's Tools tab
const groupsOf = (agent) => toolGroups([...BRAIN_TOOLS.split(','), ...agentAllowed(agent).split(',')])
const of = (agent, name) => groupsOf(agent).find((g) => g.name === name)

test("an agent's tools by connector, with what each may do and which are claude.ai's", () => {
  const names = groupsOf('lucas').map((g) => g.name)
  assert.equal(names[0], 'Files', "Claude Code's own come first, as the brain lists them")
  for (const n of ['Google Calendar', 'Gmail', 'Asana', 'Netlify', 'Supabase', 'Google Chat', 'Figma', 'Browser', 'Skills', 'Shell']) assert.ok(names.includes(n), n)
  assert.ok(!names.includes('Bash'), 'a bare Bash is no tool of its own')
  assert.deepEqual(of('lucas', 'Files').tools, ['Read', 'Grep', 'Glob'])
  assert.deepEqual(of('lucas', 'Skills').tools, ['Skill', 'ToolSearch'], 'once each, though both lists name them')
  assert.deepEqual(of('lucas', 'Google Calendar').may, ['read', 'edit'])
  assert.deepEqual(of('lucas', 'Gmail').may, ['read'], 'no Gmail write at all')
  // an email's attachment, such as a PDF, opens as a read too (2026-12-09)
  assert.deepEqual(of('lucas', 'Gmail').tools, ['search_threads', 'get_thread', 'get_message', 'download_gmail_attachment'])
  assert.deepEqual(of('lucas', 'Supabase').may, ['read'], 'its SQL is SELECT only')
  assert.deepEqual(of('lucas', 'Google Chat').may, ['read', 'draft'], 'drafts go on a card')
  assert.deepEqual(of('lucas', 'Higgsfield').may, ['read', 'make'])
  // claude.ai connectors go off on any account but his; his local servers stay
  assert.ok(of('lucas', 'Asana').claudeAi && of('lucas', 'Wispr Flow').claudeAi)
  assert.ok(!of('lucas', 'Google Chat').claudeAi && !of('lucas', 'Figma').claudeAi && !of('lucas', 'Shell').claudeAi)
  assert.match(of('lucas', 'Shell').note, /refuses any other command/)
})

test("Figma edit and the import show for Noah and Lucy only", () => {
  assert.deepEqual(of('lucas', 'Figma').may, ['read'])
  assert.deepEqual(of('lucas', 'Shell').tools, ['gh pr view *'])
  for (const agent of ['noah', 'ava']) {
    assert.deepEqual(of(agent, 'Figma').may, ['read', 'edit'], agent)
    assert.match(of(agent, 'Figma').note, /own chat/, agent)
    assert.deepEqual(of(agent, 'Shell').tools, ['gh pr view *', 'node screen/scripts/figma-import.mjs *'], agent)
    assert.deepEqual(of(agent, 'Shell').may, ['read', 'edit'], agent)
    assert.match(of(agent, 'Shell').note, /Figma import/, agent)
  }
  assert.doesNotMatch(of('lucas', 'Shell').note, /Figma/)
})

test("Felix's browser types, fills and uploads in his own chat only, and says what holds it", () => {
  assert.deepEqual(of('felix', 'Browser').may, ['read', 'edit'])
  assert.ok(of('felix', 'Browser').tools.includes('browser_file_upload'))
  assert.match(of('felix', 'Browser').note, /saves only on your yes[^]*password field[^]*uploads folder/)
  assert.deepEqual(of('lucas', 'Browser').may, ['read'])
  assert.match(of('lucas', 'Browser').note, /no typing or forms/)
  const handoff = toolGroups([...BRAIN_TOOLS.split(','), ...agentAllowed('felix', false).split(',')])
  assert.deepEqual(handoff.find((g) => g.name === 'Browser').may, ['read'], 'not in a handoff')
})

test('a tool that changes something never shows as a read', () => {
  // a name that does not read like a read must be placed in lib/tools.mjs EDITS or MAKES first
  const READS = /^(get|list|search|read|query|guide|whoami|resolve|download_chat_attachment$|download_gmail_attachment$|jobs_wait$|create_session$|execute_sql$|browser_|netlify-.+-reader$|Read$|Grep$|Glob$|Skill$|ToolSearch$|gh pr view \*$)/
  for (const g of groupsOf('noah')) for (const t of g.tools) if (toolKind(t) === 'read') assert.match(t, READS, `${g.name}: ${t}`)
})
