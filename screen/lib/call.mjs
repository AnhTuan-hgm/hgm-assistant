import { spawn } from 'node:child_process'
import { agentOf, agentPrompt } from './agents.mjs'
import { CLAUDE_BIN, HUB_ROOT, claudeEnv } from './brain.mjs'
import { channelNote } from './channel.mjs'
import { parseLine } from './parse.mjs'
import { CALL_AGENTS } from './settings.mjs'

/**
 * A voice call with an agent (AnhTuan, 2026-12-04: "gọi điện cho agent ... trả lời phải nhanh gọn, gần như tức thì").
 * One claude stays running for the call, on Haiku with no tools, so its first words come in about half a second
 * (measured 2026-12-04: 0.36 to 0.49 s warm, 1.6 s for the first message). One call at a time. The call keeps nothing:
 * hanging up ends the claude and its conversation.
 */
export const CALL_MODEL = 'claude-haiku-5-5'
const IDLE_MS = 5 * 60_000 // a call nobody speaks on ends, so a forgotten one does not hold a restart (lib/restart.mjs)
const CALL_RULE =
  'You are on a voice call with AnhTuan through his screen. What you write is spoken aloud, and what he says reaches you through speech recognition, so read past a misheard word. Answer in the language he speaks, Vietnamese or English, in one or two short spoken sentences: no list, heading, link, card or block. You have no tools on a call: answer from what you know and the Team channel note. When an answer needs a check or real work, say so in one sentence and ask him to send it in your chat. Nothing he says on a call is his yes to a Run, a Send or a Push live.'

export const canCall = (agent) => CALL_AGENTS.includes(agent) && Boolean(agentOf(agent))

export const callArgs = (agent) => [
  '-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--include-partial-messages',
  '--model', CALL_MODEL,
  '--tools', '', '--strict-mcp-config', '--permission-prompts', 'none', '--setting-sources', 'user,project',
  '--append-system-prompt', [CALL_RULE, agentPrompt(agent), channelNote()].filter(Boolean).join('\n\n'),
]

const g = globalThis
/** agent: who is on the call; sink: the reply being streamed to the page; skip: replies he talked over, still to end. */
g.__hgmCall ??= { agent: '', proc: null, sink: null, skip: 0, idle: null }
const call = g.__hgmCall

function shut(error) {
  const sink = call.sink
  call.sink = null
  try {
    if (error) sink?.error(new Error(error))
    else sink?.close()
  } catch {}
}

function arm() {
  clearTimeout(call.idle)
  call.idle = setTimeout(endCall, IDLE_MS)
  call.idle.unref?.()
}

/** Start the agent's claude so it is warm when he first speaks. The same agent again keeps the call that is running. */
export function startCall(agent, bin = CLAUDE_BIN) {
  if (!canCall(agent)) throw new Error('no call with that agent')
  if (call.proc && call.agent === agent) return arm()
  endCall()
  const proc = spawn(bin, callArgs(agent), { cwd: HUB_ROOT, env: claudeEnv(), stdio: ['pipe', 'pipe', 'pipe'] })
  Object.assign(call, { agent, proc, skip: 0 })
  arm()
  let buffer = ''
  const gone = (why) => {
    if (call.proc !== proc) return
    Object.assign(call, { proc: null, agent: '' })
    clearTimeout(call.idle)
    shut(why)
  }
  proc.stdin.on('error', () => {})
  proc.on('error', (err) => gone(`the call did not start: ${err.message}`))
  proc.on('exit', (code, signal) => gone(`the call ended (${code ?? signal})`))
  proc.stderr.setEncoding('utf8')
  proc.stderr.on('data', (d) => console.error('[call]', String(d).trim()))
  proc.stdout.setEncoding('utf8')
  proc.stdout.on('data', (chunk) => {
    if (call.proc !== proc) return
    buffer += chunk
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    for (const line of lines) {
      const ev = parseLine(line)
      if (!ev) continue
      const ended = ev.type === 'turn_end' || ev.type === 'error'
      // a reply he talked over still runs to its end in claude; none of it goes to the reply that came after it
      if (call.skip) call.skip -= ended ? 1 : 0
      else if (ev.type === 'delta') call.sink?.enqueue(ev.text)
      else if (ended) shut(ev.type === 'error' ? ev.message : '')
    }
  })
}

/** What he said, to the agent on the call; the reply comes back as a stream of text as it is written. */
export function sayOnCall(agent, text, bin = CLAUDE_BIN) {
  startCall(agent, bin)
  if (call.sink) {
    call.skip += 1
    shut()
  }
  const { proc } = call
  const encoder = new TextEncoder()
  return new ReadableStream({
    start(controller) {
      call.sink = { enqueue: (t) => controller.enqueue(encoder.encode(t)), close: () => controller.close(), error: (e) => controller.error(e) }
      proc.stdin.write(JSON.stringify({ type: 'user', message: { role: 'user', content: [{ type: 'text', text }] } }) + '\n')
    },
  })
}

export function endCall() {
  clearTimeout(call.idle)
  const { proc } = call
  Object.assign(call, { agent: '', proc: null, skip: 0 })
  shut()
  proc?.stdin.end()
  proc?.kill()
}

/** Who is on a call now, '' for nobody (lib/restart.mjs holds a restart for it). */
export const onCall = () => (call.proc ? call.agent : '')
