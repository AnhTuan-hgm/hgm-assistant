import { spawn } from 'node:child_process'
import { CLAUDE_BIN, HUB_ROOT, claudeEnv } from './brain.mjs'
import { agentOf, agentPrompt } from './agents.mjs'
import { channelLines } from './channel.mjs'
import { alreadyDone, dismiss } from './dismissed.mjs'
import { TZ } from './settings.mjs'
import { myTodo } from './todo.mjs'

/**
 * Refresh on My to-do (AnhTuan's Loom, 2026-11-02, 1:43 PM: his to-do and Lucas's Hear from card still asked him to sign
 * off Leshan's RedSky edits after his yes had gone at 1:42, on the Team channel): a one-shot Sophia reads his open lines
 * against the channel's last 48 hours and says which are already done, with the channel line that shows it. Each goes to
 * his Done with "Already done <time>, <what>" (lib/dismissed.mjs). She runs with no tools at all, so she reads only what
 * she is given and changes nothing else: no sends, no Asana, no calendar.
 */
// ponytail: the newest 200 channel lines, about 15,000 tokens; a busier 48 hours drops its oldest.
const MAX_LINES = 200
const clock = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short', hour: 'numeric', minute: '2-digit' })
const flat = (s, n) => s.replace(/\s+/g, ' ').trim().slice(0, n)

export function alreadyPrompt(items, lines) {
  return [
    'Which lines of his to-do below are already done? Answer from the Team channel below alone; you have no tools.',
    'A line is done when the channel shows that what it asks him for already happened: he sent that message or gave that',
    'answer, ran or pushed that change, or a teammate finished it, even if the line came in after. Only when the channel',
    'plainly shows it; when unsure, leave the line out.',
    'His to-do, one line each as key | who | what:',
    ...items.map((i) => `${i.key} | ${i.name} | ${flat(i.text, 400)}`),
    'The Team channel, newest first, one line each as number | time | who | what:',
    ...lines.map((l, n) => `${n + 1} | ${clock.format(new Date(l.at))} | ${agentOf(l.agent)?.name ?? 'AnhTuan'} | ${flat(l.text, 300)}`),
    'Answer with only a JSON array, [] when none is done:',
    '[{"key": "a to-do key", "line": the number of the channel line that shows it, "what": "who did what, a few words, like AnhTuan sent Leshan his yes"}]',
  ].join('\n')
}

/** The lines in Sophia's answer, cleaned: known keys, each once, each with a channel line that exists; [] when none. */
export function parseAlready(text, keys, count) {
  const start = text.indexOf('[')
  const end = text.lastIndexOf(']')
  if (start < 0 || end < start) return []
  const known = new Set(keys)
  try {
    const list = JSON.parse(text.slice(start, end + 1))
    if (!Array.isArray(list)) return []
    return list
      .filter((m) => known.has(m?.key) && Number.isInteger(m.line) && m.line >= 1 && m.line <= count && typeof m.what === 'string' && m.what.trim() && known.delete(m.key))
      .map((m) => ({ key: m.key, line: m.line, what: flat(m.what, 120) }))
  } catch {
    return []
  }
}

/** The one-shot's arguments: Sophia's role, and no tools, built in or MCP. */
export const alreadyArgs = (prompt) => [
  '-p', prompt, '--output-format', 'json', '--no-session-persistence',
  '--tools', '', '--strict-mcp-config', '--permission-prompts', 'none', '--setting-sources', 'user,project',
  '--append-system-prompt', agentPrompt('sophia'),
]

// One run at a time, shared by every page that asks meanwhile; survives Next dev hot reloads via globalThis.
const g = globalThis
g.__hgmAlready ??= { running: null, error: '', at: null, folded: 0 }

function check(items, lines) {
  return new Promise((resolve) => {
    const job = spawn(CLAUDE_BIN, alreadyArgs(alreadyPrompt(items, lines)), { cwd: HUB_ROOT, env: claudeEnv(), stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    job.stdout.setEncoding('utf8').on('data', (d) => (out += d))
    job.stderr.setEncoding('utf8').on('data', (d) => console.error('[already]', String(d).trim()))
    const stop = setTimeout(() => job.kill(), 4 * 60_000) // a stuck run must not hold Refresh forever
    let ended = false
    const done = (why) => {
      if (ended) return // 'error' and 'exit' can both come
      ended = true
      clearTimeout(stop)
      const state = g.__hgmAlready
      let result = null
      try {
        result = JSON.parse(out).result ?? null
      } catch {}
      const now = Date.now()
      const byKey = new Map(items.map((i) => [i.key, i]))
      const found = result === null ? [] : parseAlready(result, items.map((i) => i.key), lines.length)
      for (const m of found) dismiss(m.key, byKey.get(m.key).text, now, true, alreadyDone(lines[m.line - 1].at, m.what, now))
      Object.assign(state, { at: new Date(now).toISOString(), folded: found.length, error: result === null ? why || 'Sophia could not finish. Try Refresh again.' : '' })
      resolve()
    }
    job.on('error', (err) => done(`Sophia could not start: ${err.message}`))
    job.on('exit', (code) => done(code ? `Sophia stopped early (${code}).` : ''))
  })
}

/**
 * Where Refresh stands: whether Sophia is checking, when she last finished and how many lines she moved to Done. `fresh`
 * (his tap) starts a check unless one runs; nothing to check, or no channel, is done at once with none moved.
 */
export function refreshTodo({ fresh = false } = {}) {
  const state = g.__hgmAlready
  if (fresh && !state.running) {
    const items = myTodo()
    const lines = channelLines().slice(0, MAX_LINES)
    state.error = ''
    if (items.length && lines.length) state.running = check(items, lines).finally(() => (state.running = null))
    else Object.assign(state, { at: new Date().toISOString(), folded: 0 })
  }
  return { working: Boolean(state.running), error: state.error, at: state.at, folded: state.folded }
}
