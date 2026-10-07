import { spawn } from 'node:child_process'
import { EventEmitter } from 'node:events'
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
  'mcp__claude_ai_Gmail__search_threads',
  'mcp__claude_ai_Gmail__get_thread',
  'mcp__claude_ai_Asana__get_my_tasks',
  'mcp__claude_ai_Asana__get_task',
  'mcp__claude_ai_Asana__get_task_stories',
  'mcp__claude_ai_Asana__search_tasks',
  'mcp__claude_ai_Wispr_Flow',
  'Read',
  'Grep',
  'Glob',
  'Skill',
  'ToolSearch',
].join(',')
const IDLE_MS = 60_000

export class Brain {
  /** @param {{ onIdle: () => void }} opts */
  constructor(opts) {
    this.onIdle = opts.onIdle
    this.emitter = new EventEmitter()
    this.sessionId = ''
    this.busy = false
    this.proc = null
    this.buffer = ''
    this.subscribers = 0
    this.idleTimer = null
    this.closing = false
    this.start()
  }

  start() {
    this.closing = false
    const env = { ...process.env, VOICE: 'off' }
    delete env.CLAUDECODE
    delete env.CLAUDE_CODE_ENTRYPOINT
    this.proc = spawn(
      CLAUDE_BIN,
      ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--include-partial-messages', '--allowedTools', ALLOWED_TOOLS],
      { cwd: HUB_ROOT, env, stdio: ['pipe', 'pipe', 'pipe'] },
    )
    this.proc.on('error', (err) => {
      this.proc = null
      this.busy = false
      this.emitter.emit('event', { type: 'error', message: `brain failed to start: ${err.message}` })
    })
    this.proc.stdout.setEncoding('utf8')
    this.proc.stdout.on('data', (chunk) => {
      this.buffer += chunk
      const lines = this.buffer.split('\n')
      this.buffer = lines.pop() ?? ''
      for (const line of lines) this.handle(parseLine(line))
    })
    this.proc.stderr.setEncoding('utf8')
    this.proc.stderr.on('data', (d) => console.error('[brain]', String(d).trim()))
    this.proc.on('exit', (code) => {
      this.proc = null
      this.busy = false
      if (!this.closing) this.emitter.emit('event', { type: 'error', message: `brain exited (${code})` })
    })
  }

  handle(ev) {
    if (!ev) return
    if (ev.type === 'ready') this.sessionId = ev.sessionId
    if (ev.type === 'turn_end' || ev.type === 'error') this.busy = false
    this.emitter.emit('event', ev)
  }

  /** Send one user turn. Throws 'busy' while a turn is still running. */
  ask(text) {
    if (!this.proc) this.start()
    if (this.busy) throw new Error('busy')
    this.busy = true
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
    if (this.subscribers === 0 && !this.idleTimer) {
      this.idleTimer = setTimeout(() => this.onIdle(), IDLE_MS)
    }
  }

  close() {
    this.closing = true
    if (this.idleTimer) clearTimeout(this.idleTimer)
    if (this.proc) {
      this.proc.stdin.end()
      this.proc.kill()
      this.proc = null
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
