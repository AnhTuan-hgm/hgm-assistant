/**
 * What an agent can use, for the Tools tab of their screen on the AI page (AnhTuan in Olivia's chat, 2026-12-01: "add
 * different tabs for each agent ... documents, tools they use"): the tool names lib/brain.mjs gives their claude in their
 * own chat (BRAIN_TOOLS and agentAllowed, through app/api/agents/tools), grouped by connector, each group with what it may
 * do and whether it is a claude.ai connector's, which lib/account.mjs accountTools takes away on any Claude account but
 * his own. No Node import, so its test reads it as the route does.
 */

// The tools that change something or make something; every other one the brain gets reads (lib/brain.mjs ALLOWED_TOOLS
// and FIGMA_EDIT, and their comments). tools.test.mjs fails on a new tool whose name does not read as a read until it is
// placed here.
const EDITS = new Set(['create_event', 'update_event', 'delete_event', 'respond_to_event', 'create_tasks', 'update_tasks', 'add_comment', 'use_figma', 'html_to_figma', 'node screen/scripts/figma-import.mjs *', 'browser_type', 'browser_fill_form', 'browser_select_option', 'browser_file_upload'])
const MAKES = new Set(['generate_image', 'generate_image_batch'])
// The local MCP servers by the name in their tools', and Claude Code's own tools.
const SERVERS = { 'google-chat': 'Google Chat', figma: 'Figma', 'figma-local': 'Figma desktop app', mobbin: 'Mobbin', playwright: 'Browser' }
const OWN = { Read: 'Files', Grep: 'Files', Glob: 'Files', Skill: 'Skills', ToolSearch: 'Skills' }
// What only the rules say: Chat drafts go on a card (lib/brain.mjs SCREEN_PROMPT), so the brain drafts with no send tool.
const DRAFTS = new Set(['Google Chat'])
// One line where the tools alone would mislead (the hub CLAUDE.md Write policy, lib/steps.mjs toolRefusal).
const NOTES = {
  Files: 'The hub and the folders it reads; never a .env file.',
  'Google Calendar': 'Adds an event you ask for and moves your own Work: blocks; answers an invite only when you ask, with no comment.',
  Asana: "Changes your own tasks only: after your yes, or under Sophia's standing yes.",
  Supabase: 'Its SQL runs SELECT only; a change goes on a Run step card.',
  'Google Chat': 'Never sends or reacts: a draft goes on a card, and only your Send posts it.',
  Higgsfield: 'Makes an image only when you ask, about 1.5 credits each.',
  Browser: 'Its own hidden browser: no typing or forms, and a click acts as you where you signed in.',
  Shell: 'gh pr view reads one PR on AnhTuan-hgm or hgmwebteam, --json fields only; the tool guard refuses any other command.',
}
// Noah's and Lucy's, whose Figma edit and import come only in their own chat (lib/brain.mjs FIGMA_EDIT), and Felix's,
// whose wp-admin browser does too (lib/brain.mjs WP_TOOLS, felixMcp)
const EDIT_NOTES = {
  Browser:
    "In his own chat, his own hidden browser, signed in only where you signed him in (felix-login), types and fills a site's wp-admin and saves only on your yes there; the tool guard refuses page scripts, network tools, a password field and uploads from outside the uploads folder.",
  Figma: 'Edits your file only in their own chat, when you ask.',
  Shell: 'gh pr view reads one PR on AnhTuan-hgm or hgmwebteam, --json fields only, and in their own chat the Figma import sends a mockup to your Figma file only; the tool guard refuses any other command.',
}

/** One tool name as [its group, its short name]. */
function place(tool) {
  const bash = /^Bash\((.+)\)$/.exec(tool)
  if (bash) return ['Shell', bash[1]]
  if (OWN[tool]) return [OWN[tool], tool]
  const mcp = /^mcp__(.+?)__(.+)$/.exec(tool)
  if (!mcp) return [tool, tool]
  const [, server, name] = mcp
  return [server.startsWith('claude_ai_') ? server.slice('claude_ai_'.length).replace(/_/g, ' ') : (SERVERS[server] ?? server), name]
}

/** What one tool may do, by its short name: 'edit', 'make' or 'read'. */
export const toolKind = (short) => (EDITS.has(short) ? 'edit' : MAKES.has(short) ? 'make' : 'read')

/**
 * The groups of a list of tool names, in the order they first come: `{ name, tools, may, claudeAi, note }`. `tools` are
 * the short names, `may` what the group may do (read, draft, edit, make, in that order), `claudeAi` a claude.ai
 * connector's, off on any Claude account but his own. A bare Bash is no tool of its own: its shell is the Bash(...) rules.
 */
export function toolGroups(tools) {
  const groups = new Map()
  for (const tool of new Set(tools)) {
    if (tool === 'Bash') continue
    const [name, short] = place(tool)
    if (!groups.has(name)) groups.set(name, { name, tools: [], kinds: new Set(DRAFTS.has(name) ? ['draft'] : []), claudeAi: tool.startsWith('mcp__claude_ai_') })
    const g = groups.get(name)
    g.tools.push(short)
    g.kinds.add(toolKind(short))
  }
  return [...groups.values()].map(({ kinds, ...g }) => ({
    ...g,
    may: ['read', 'draft', 'edit', 'make'].filter((m) => kinds.has(m)),
    note: (kinds.has('edit') && EDIT_NOTES[g.name]) || NOTES[g.name] || '',
  }))
}
