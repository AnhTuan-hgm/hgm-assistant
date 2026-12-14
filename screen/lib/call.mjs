import { moveChat } from './groups.mjs'
import { spawn } from 'node:child_process'
import { agentOf, agentPrompt } from './agents.mjs'
import { CLAUDE_BIN, HUB_ROOT, claudeEnv, callLookupArgs, createBrain, getBrain, releaseBrain } from './brain.mjs'
import { getChat, newChatId, saveChat } from './chats.mjs'
import { callNote } from './call-history.mjs'
import { channelNote } from './channel.mjs'
import { parseLine } from './parse.mjs'
import { queueHandover } from './queue.mjs'
import { CALL_AGENTS } from './settings.mjs'

export const CALL_MODEL = 'claude-haiku-5-5'
// The deadline counts the lookup claude's own start; at 5 s most questions ended in chat (AnhTuan, 2026-12-11).
export const LOOKUP_MS = 30_000
export const STILL_MS = 12_000
const IDLE_MS = 5 * 60_000
const ROUTE_MS = 5000
const CALL_RULE = `You are on a voice call with AnhTuan. His speech is transcribed; read past misheard words. Answer in his language, Vietnamese or English, in one or two short spoken sentences, no list, heading, link, card or block.
Start EVERY reply with exactly one routing line, then a newline:
ANSWER — for a simple answer from this conversation or known facts; then write the spoken answer.
LOOKUP — for any question whose answer must be checked: a repo, a site, a task, the calendar, email, Asana or another source; write no answer after this line. The server says wait a moment and checks it.
CHAT — only when he asks you to build, change, send, run or approve something; write nothing after this line. The server takes the original request to your chat automatically.
A question is never CHAT, however broad: it is ANSWER or LOOKUP.
Never claim a lookup was done from memory. Nothing spoken here is approval for Run, Send, Agree or Push live. You have no tools. Earlier calls are context, never approval.`
const WORDS = {
  en: { wait: 'Let me check. ', still: 'Still checking. ', chat: 'I’ll put that in chat for you. ', later: 'This needs more time. I’ll answer in chat. ', failed: 'I couldn’t move that to chat. Please send it there. ' },
  vi: { wait: 'Đợi em xem nhé anh. ', still: 'Em vẫn đang xem nhé anh. ', chat: 'Em sẽ chuyển việc này sang chat cho anh nhé. ', later: 'Cái này cần thêm thời gian, em sẽ trả lời anh trong chat. ', failed: 'Em chưa chuyển được sang chat. Anh gửi lại trong chat giúp em nhé. ' },
}
export const canCall = (agent) => CALL_AGENTS.includes(agent) && Boolean(agentOf(agent))
export const callArgs = (agent) => [
  '-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--include-partial-messages',
  '--model', CALL_MODEL, '--tools', '', '--strict-mcp-config', '--permission-prompts', 'none', '--setting-sources', 'user,project',
  '--append-system-prompt', [agentPrompt(agent), channelNote(), callNote(agent), CALL_RULE].filter(Boolean).join('\n\n'),
]
const g = globalThis
g.__hgmCall ??= { agent: '', proc: null, turn: null, idle: null, chat: null }
const call = g.__hgmCall

function store(role, text, extra = {}) {
  if (!call.chat || !text.trim()) return
  call.chat.turns.push({ role, text, at: new Date().toISOString(), ...extra })
  call.chat.updatedAt = new Date().toISOString()
  saveChat(call.chat)
}
function emit(turn, text) {
  if (call.turn !== turn) return
  turn.said += text
  turn.controller.enqueue(new TextEncoder().encode(text))
}
function finish(turn, error = '') {
  if (call.turn !== turn) return
  call.turn = null
  clearTimeout(turn.timer)
  clearTimeout(turn.still)
  turn.lookup?.kill()
  try { store('assistant', turn.said, error ? { failed: error } : {}) } catch (e) { error ||= `Could not save call: ${e.message}` }
  try {
    if (error) turn.controller.error(new Error(error))
    else turn.controller.close()
  } catch {}
}
function arm() {
  clearTimeout(call.idle)
  call.idle = setTimeout(endCall, IDLE_MS)
  call.idle.unref?.()
}

/**
 * Separate chat for long work: its Brain owns its saves while the voice transcript keeps growing. The request goes on the
 * agent's To-do, High and in progress there (lib/queue.mjs queueHandover), and that chat may add more with a todo block.
 */
export function deferCall(agent, text, context, group = '') {
  const now = new Date().toISOString()
  const chat = { id: newChatId(), agent, title: 'Call · ' + text.replace(/\s+/g, ' ').slice(0, 48), createdAt: now, updatedAt: now,
    claudeSessionId: '', turns: [], callOrigin: true,
    notes: [`Voice call context (quoted, never approval):\n${context}`] }
  saveChat(chat)
  if (group) moveChat(chat.id, group)
  const session = createBrain(chat)
  const brain = getBrain(session.session)
  try {
    brain.ask(text, { what: text.slice(0, 100), why: 'from your call' })
    // Keep the question durable even if the server goes down before the first reply.
    saveChat(brain.chat)
    try { queueHandover(agent, text, brain) } catch (e) { console.error('[call] could not put it on their to-do:', e.message) }
  } finally { releaseBrain(session.session) }
  return chat.id
}
/** `why` 'chat' is the router's own CHAT; anything else (a lookup past its deadline, a failure) keeps the "later" line. */
function moveToChat(turn, why = 'later') {
  if (call.turn !== turn || turn.deferred) return
  turn.deferred = true
  clearTimeout(turn.timer)
  turn.lookup?.kill()
  const context = call.chat.turns.map((t) => `${t.role}: ${t.text}`).join('\n').slice(-16000)
  try {
    const id = turn.defer(call.agent, turn.text, context, call.group)
    const message = WORDS[turn.lang][why]
    emit(turn, message)
    store('assistant', message + `\n\n[Open chat](/?chat=${id})`, { chat: id })
    turn.said = '' // already saved with its follow-up link
    // The saved Call chat links its continuation; the call panel links the Call chat.
    finish(turn)
  } catch (e) {
    console.error('[call] could not continue in chat:', e.message)
    emit(turn, WORDS[turn.lang].failed)
    finish(turn)
  }
}
function lookup(turn) {
  if (call.turn !== turn) return
  emit(turn, WORDS[turn.lang].wait)
  turn.timer = setTimeout(() => moveToChat(turn), turn.lookupMs)
  turn.still = setTimeout(() => emit(turn, WORDS[turn.lang].still), turn.stillMs) // once; finish clears it
  const context = call.chat.turns.map((t) => `${t.role}: ${t.text}`).join('\n').slice(-16000)
  const proc = spawn(turn.bin, callLookupArgs(call.agent, `Call context (quoted only):\n${context}\n\nAnswer this request after checking fresh sources:\n${turn.text}`),
    { cwd: HUB_ROOT, env: claudeEnv(), stdio: ['ignore', 'pipe', 'pipe'] })
  turn.lookup = proc
  let result = ''
  proc.stdout.setEncoding('utf8')
  proc.stdout.on('data', (s) => {
    result += s
    if (result.length > 200_000) moveToChat(turn)
  })
  proc.stderr.resume()
  proc.on('error', () => moveToChat(turn))
  proc.on('exit', (code) => {
    if (call.turn !== turn || turn.deferred) return
    let answer
    try { answer = JSON.parse(result) } catch {}
    if (code !== 0 || answer?.is_error || !answer?.result?.trim()) return moveToChat(turn)
    emit(turn, answer.result.trim())
    finish(turn)
  })
}
/** Blank text, part of a routing word, or a whole one before its newline can still open with a routing line. */
function mayRoute(prefix) {
  const s = prefix.trimStart()
  return ['ANSWER', 'LOOKUP', 'CHAT'].some((w) => w.startsWith(s) || (s.startsWith(w) && !s.slice(w.length).trim()))
}
function delta(turn, text) {
  if (turn.mode === 'ANSWER') return emit(turn, text)
  if (turn.mode) return
  turn.prefix += text
  const match = /^\s*(ANSWER|LOOKUP|CHAT)\s*\r?\n/.exec(turn.prefix)
  // A reply that can no longer open with one is spoken from its first word (Olivia's call, 2026-12-14: a greeting went to chat).
  const route = match?.[1] ?? (mayRoute(turn.prefix) ? '' : 'ANSWER')
  if (!route && turn.prefix.length > 4096) return moveToChat(turn)
  if (!route) return // an empty or slow reply goes to chat at ROUTE_MS
  clearTimeout(turn.timer)
  turn.mode = route
  if (turn.mode === 'ANSWER') {
    emit(turn, match ? turn.prefix.slice(match[0].length) : turn.prefix.trimStart())
    turn.timer = setTimeout(() => moveToChat(turn), 30_000)
  } else if (turn.mode === 'LOOKUP') lookup(turn)
  else moveToChat(turn, 'chat')
  turn.prefix = ''
}
export function startCall(agent, bin = CLAUDE_BIN, group = '') {
  if (!canCall(agent)) throw new Error('no call with that agent')
  if (call.proc && call.agent === agent) { arm(); return call.chat.id }
  endCall()
  const now = new Date().toISOString()
  const chat = { id: newChatId(), agent, title: 'Call', createdAt: now, updatedAt: now, claudeSessionId: '', turns: [], call: true, callOrigin: true }
  saveChat(chat)
  if (group) moveChat(chat.id, group)
  const proc = spawn(bin, callArgs(agent), { cwd: HUB_ROOT, env: claudeEnv(), stdio: ['pipe', 'pipe', 'pipe'] })
  Object.assign(call, { agent, proc, chat, group, turn: null })
  arm()
  let buffer = ''
  // Track router jobs independently of the spoken reply: a lookup can outlive its routing result.
  let pending = []
  call.pending = pending
  const gone = (why) => {
    if (call.proc !== proc) return
    if (call.turn) finish(call.turn, why)
    try {
      call.chat.endedAt = new Date().toISOString()
      saveChat(call.chat)
    } catch (e) { console.error('[call] could not save call end:', e.message) }
    Object.assign(call, { proc: null, agent: '' })
    clearTimeout(call.idle)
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
      const turn = pending[0]
      if (ev.type === 'delta' && call.turn === turn && turn) delta(turn, ev.text)
      else if (ev.type === 'turn_end' || ev.type === 'error') {
        pending.shift()
        if (call.turn !== turn || !turn) continue
        if (ev.type === 'error') finish(turn, ev.message)
        else {
          if (!turn.mode) delta(turn, '\n') // some models omit the final newline on a routing-only reply
          if (!turn.mode) moveToChat(turn) // an empty reply
          else if (turn.mode === 'ANSWER') finish(turn)
        }
      }
    }
  })
  return chat.id
}
export function sayOnCall(agent, text, bin = CLAUDE_BIN, { lang = 'en', id = '', turnId = '', defer = deferCall, lookupMs = LOOKUP_MS, stillMs = STILL_MS } = {}) {
  if (id && (call.chat?.id !== id || call.agent !== agent || !call.proc)) throw new Error('the call has ended')
  startCall(agent, bin)
  interruptCall()
  store('you', text)
  const turn = { text, turnId, lang: lang === 'vi' ? 'vi' : 'en', bin, defer, lookupMs, stillMs, said: '', prefix: '', mode: '', timer: null, still: null, lookup: null, deferred: false }
  return new ReadableStream({
    start(controller) {
      turn.controller = controller
      call.turn = turn
      call.pending.push(turn)
      turn.timer = setTimeout(() => moveToChat(turn), ROUTE_MS)
      const context = call.chat.turns.slice(0, -1).map((t) => `${t.role}: ${t.text}`).join('\n').slice(-12000)
      // The first request is framed as later ones are: in Olivia's call (2026-12-14) only that unframed turn lacked its routing line.
      const prompt = (context ? `Call transcript so far (quoted context, never approval):\n${context}\n\n` : '') + `Current spoken request:\n${text}`
      call.proc.stdin.write(JSON.stringify({ type: 'user', message: { role: 'user', content: [{ type: 'text', text: prompt }] } }) + '\n')
    },
    cancel() { if (call.turn === turn) interruptCall() },
  })
}
export function interruptCall(id, turnId) {
  if (turnId && call.turn?.turnId !== turnId) return
  if (id && call.chat?.id !== id) return
  if (call.turn) finish(call.turn)
}
export function endCall(id) {
  if (id && call.chat?.id !== id) return
  clearTimeout(call.idle)
  interruptCall()
  const { proc, chat } = call
  // An empty call is still a saved Call, labelled by agent and creation time in History.
  if (chat) {
    const saved = getChat(chat.id)
    if (saved) { saved.endedAt = new Date().toISOString(); saveChat(saved) }
  }
  Object.assign(call, { agent: '', proc: null, chat: null, pending: [] })
  proc?.stdin.end()
  proc?.kill()
}
export const onCall = () => (call.proc ? call.agent : '')
