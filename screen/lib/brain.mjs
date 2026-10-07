import { spawn } from 'node:child_process'
import { EventEmitter } from 'node:events'
import os from 'node:os'
import path from 'node:path'
import { parseLine } from './parse.mjs'

/** Hub root: the folder that holds CLAUDE.md and .claude/skills. Next runs with cwd = screen/. */
export const HUB_ROOT = process.env.HUB_ROOT ?? path.resolve(process.cwd(), '..')
export const CLAUDE_BIN = process.env.CLAUDE_BIN ?? 'claude'
export const ALLOWED_TOOLS = [
  'mcp__claude_ai_Google_Calendar__list_calendars',
  'mcp__claude_ai_Google_Calendar__list_events',
  'mcp__claude_ai_Google_Calendar__search_events',
  'mcp__claude_ai_Google_Calendar__get_event',
  'mcp__claude_ai_Google_Calendar__create_event', // the one write: AnhTuan asked (2026-10-07) that calendar adds he requests just happen
  'mcp__claude_ai_Gmail__search_threads',
  'mcp__claude_ai_Gmail__get_thread',
  'mcp__claude_ai_Asana__get_my_tasks',
  'mcp__claude_ai_Asana__get_task',
  'mcp__claude_ai_Asana__get_task_stories',
  'mcp__claude_ai_Asana__search_tasks',
  'mcp__claude_ai_Wispr_Flow__get_account_info',
  'mcp__claude_ai_Wispr_Flow__get_calendar_event',
  'mcp__claude_ai_Wispr_Flow__get_meeting',
  'mcp__claude_ai_Wispr_Flow__get_meeting_by_calendar_id',
  'mcp__claude_ai_Wispr_Flow__get_meeting_participants_enriched',
  'mcp__claude_ai_Wispr_Flow__get_scratchpad_note',
  'mcp__claude_ai_Wispr_Flow__get_upcoming_meeting',
  'mcp__claude_ai_Wispr_Flow__list_meeting_series',
  'mcp__claude_ai_Wispr_Flow__list_upcoming_meetings',
  'mcp__claude_ai_Wispr_Flow__resolve_calendar_link',
  'mcp__claude_ai_Wispr_Flow__resolve_share_link',
  'mcp__claude_ai_Wispr_Flow__search_calendar_events',
  'mcp__claude_ai_Wispr_Flow__search_meetings',
  'mcp__claude_ai_Wispr_Flow__search_scratchpad_notes',
  // No bare Read, Grep or Glob here: a bare name pre-approves every path. They exist through --tools and by default
  // work only inside the hub root and --add-dir.
  'Skill',
  'ToolSearch',
].join(',')
// Outside the hub root the brain may read only what the hub CLAUDE.md ("Where things are") sends it to: the client
// memory, and the hub's own memory. Change this list together with that section.
export const ADD_DIRS = [
  path.join(os.homedir(), '.claude/projects/-Users-anhtuan-Documents-HiddenGem----hiddengem-media/memory'),
  path.join(os.homedir(), '.claude/projects/-Users-anhtuan-Documents-Me-Tuan-Anh/memory'),
]
const IDLE_MS = 60_000

// --allowedTools only pre-approves: --tools removes the write and shell tools, --permission-prompts none denies everything else,
// --add-dir keeps reads in the hub and two memory folders, --setting-sources skips settings.local.json, where "always allow" lands.
export function brainArgs() {
  return [
    '-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--include-partial-messages',
    '--tools', 'Read,Grep,Glob,Skill,ToolSearch', '--permission-prompts', 'none', '--setting-sources', 'user,project',
    '--add-dir', ...ADD_DIRS,
    '--allowedTools', ALLOWED_TOOLS,
  ]
}

export class Brain {
  /** @param {{ onIdle: () => void }} opts */
  constructor(opts) {
    this.onIdle = opts.onIdle
    this.emitter = new EventEmitter()
    this.sessionId = ''
    this.busy = false
    this.textSeen = false // real text emitted yet this turn? Set in handle(), cleared in ask().
    this.proc = null
    this.subscribers = 0
    this.idleTimer = null
    this.start()
    this.#armIdle()
  }

  /** Arm the idle timer unless one is pending. Also armed at birth, so a brain nobody ever attaches to is still reaped. */
  #armIdle() {
    if (this.idleTimer) return
    this.idleTimer = setTimeout(() => {
      this.idleTimer = null
      this.onIdle()
    }, IDLE_MS)
  }

  start() {
    const env = { ...process.env, VOICE: 'off' }
    delete env.CLAUDECODE
    delete env.CLAUDE_CODE_ENTRYPOINT
    const proc = spawn(CLAUDE_BIN, brainArgs(), { cwd: HUB_ROOT, env, stdio: ['pipe', 'pipe', 'pipe'] })
    this.proc = proc
    let buffer = ''
    // Every handler acts only while this child is the current one: close() or a restart silences its late events.
    proc.stdin.on('error', () => {}) // EPIPE after the child died; the exit handler reports the death
    proc.on('error', (err) => {
      if (this.proc !== proc) return
      this.proc = null
      this.handle({ type: 'error', message: `brain failed to start: ${err.message}` })
    })
    proc.stdout.setEncoding('utf8')
    proc.stdout.on('data', (chunk) => {
      if (this.proc !== proc) return
      buffer += chunk
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''
      for (const line of lines) this.handle(parseLine(line))
    })
    proc.stderr.setEncoding('utf8')
    proc.stderr.on('data', (d) => {
      if (this.proc !== proc) return
      console.error('[brain]', String(d).trim())
    })
    proc.on('exit', (code, signal) => {
      if (this.proc !== proc) return
      this.proc = null
      this.handle({ type: 'error', message: `brain exited (${code ?? signal})` })
    })
  }

  handle(ev) {
    if (!ev) return
    if (ev.type === 'ready') this.sessionId = ev.sessionId
    // Nothing goes out before the first real text of a turn, so a leading text block's separator is dropped.
    // After that every delta passes, including the separators that keep the text blocks around a tool call apart.
    if (ev.type === 'delta' && !this.textSeen) {
      if (!ev.text.trim()) return
      this.textSeen = true
    }
    if (ev.type === 'turn_end' || ev.type === 'error') this.busy = false
    try {
      this.emitter.emit('event', ev)
    } catch (err) {
      console.error('[brain] listener threw', err)
    }
  }

  /** Send one user turn. Throws 'busy' while a turn is still running. */
  ask(text) {
    if (!this.proc) this.start()
    if (this.busy) throw new Error('busy')
    this.busy = true
    this.textSeen = false // after the busy check: a rejected ask() must leave the turn in flight alone
    const msg = { type: 'user', message: { role: 'user', content: [{ type: 'text', text }] } }
    this.proc.stdin.write(JSON.stringify(msg) + '\n')
  }

  attach() {
    this.subscribers += 1
    if (this.idleTimer) {
      clearTimeout(this.idleTimer)
      this.idleTimer = null
    }
  }

  detach() {
    this.subscribers = Math.max(0, this.subscribers - 1)
    if (this.subscribers === 0) this.#armIdle()
  }

  close() {
    if (this.idleTimer) clearTimeout(this.idleTimer)
    this.idleTimer = null
    this.busy = false
    const proc = this.proc
    if (proc) {
      this.proc = null // first: from here on this child's events are ignored
      proc.stdin.end()
      proc.kill()
      // A child that ignores SIGTERM must not outlive its session: SIGKILL after 5 s unless it has exited by then.
      const t = setTimeout(() => proc.kill('SIGKILL'), 5000)
      t.unref()
      proc.once('exit', () => clearTimeout(t))
    }
  }
}

// One registry per Node process; survives Next dev hot reloads via globalThis.
const g = globalThis
g.__hgmBrains ??= new Map()

export function createBrain() {
  const id = crypto.randomUUID()
  g.__hgmBrains.set(id, new Brain({ onIdle: () => closeBrain(id) }))
  return id
}

export function getBrain(id) {
  return g.__hgmBrains.get(id) ?? null
}

export function closeBrain(id) {
  const brain = g.__hgmBrains.get(id)
  if (brain) {
    brain.close()
    g.__hgmBrains.delete(id)
  }
}
