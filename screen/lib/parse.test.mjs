import test from 'node:test'
import assert from 'node:assert/strict'
import { parseLine } from './parse.mjs'

test('init line becomes ready with the session id', () => {
  const line = JSON.stringify({ type: 'system', subtype: 'init', session_id: 'c08348d9' })
  assert.deepEqual(parseLine(line), { type: 'ready', sessionId: 'c08348d9' })
  const noId = JSON.stringify({ type: 'system', subtype: 'init' })
  assert.deepEqual(parseLine(noId), { type: 'ready', sessionId: '' })
})

test('a replayed user message becomes taken; a tool result does not', () => {
  const replay = { type: 'user', message: { role: 'user', content: [{ type: 'text', text: 'also this' }] }, isReplay: true }
  assert.deepEqual(parseLine(JSON.stringify(replay)), { type: 'taken' })
  const toolResult = { type: 'user', message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'x', content: 'a.txt' }] } }
  assert.equal(parseLine(JSON.stringify(toolResult)), null)
})

test('text delta becomes delta', () => {
  const line = JSON.stringify({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: 'stream ' } } })
  assert.deepEqual(parseLine(line), { type: 'delta', text: 'stream ' })
})

test('a text block start becomes a paragraph break', () => {
  const line = JSON.stringify({ type: 'stream_event', event: { type: 'content_block_start', index: 2, content_block: { type: 'text', text: '' } } })
  assert.deepEqual(parseLine(line), { type: 'delta', text: '\n\n' })
})

test('tool_use, thinking and malformed block starts return null', () => {
  const start = (block) => JSON.stringify({ type: 'stream_event', event: { type: 'content_block_start', index: 2, content_block: block } })
  assert.equal(parseLine(start({ type: 'tool_use', id: 'x', name: 'Read', input: {} })), null)
  assert.equal(parseLine(start({ type: 'thinking', thinking: '', signature: '' })), null)
  assert.equal(parseLine(JSON.stringify({ type: 'stream_event', event: { type: 'content_block_start', index: 2 } })), null)
})

test('successful result becomes turn_end', () => {
  const line = JSON.stringify({ type: 'result', subtype: 'success', result: 'stream check ok', session_id: 'c08348d9' })
  assert.deepEqual(parseLine(line), { type: 'turn_end', result: 'stream check ok' })
})

test('error results carry the message from errors[] or result', () => {
  const viaErrors = JSON.stringify({ type: 'result', subtype: 'error_max_turns', is_error: true, errors: ['Reached maximum number of turns (5)'] })
  assert.deepEqual(parseLine(viaErrors), { type: 'error', message: 'Reached maximum number of turns (5)' })
  const viaResult = JSON.stringify({ type: 'result', subtype: 'success', is_error: true, result: 'API Error: 529 overloaded' })
  assert.deepEqual(parseLine(viaResult), { type: 'error', message: 'API Error: 529 overloaded' })
  const bare = JSON.stringify({ type: 'result', subtype: 'error_during_execution', is_error: true })
  assert.deepEqual(parseLine(bare), { type: 'error', message: 'unknown error' })
  const two = JSON.stringify({ type: 'result', subtype: 'error_during_execution', is_error: true, errors: ['first', 'second'] })
  assert.deepEqual(parseLine(two), { type: 'error', message: 'first; second' })
  const both = JSON.stringify({ type: 'result', subtype: 'error_during_execution', is_error: true, errors: ['from errors'], result: 'from result' })
  assert.deepEqual(parseLine(both), { type: 'error', message: 'from errors' })
})

test('non-text deltas and hook lines return null', () => {
  assert.equal(parseLine(JSON.stringify({ type: 'system', subtype: 'hook_response', outcome: 'success' })), null)
  assert.equal(parseLine(JSON.stringify({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'thinking_delta', thinking: 'hmm' } } })), null)
  assert.equal(parseLine(JSON.stringify({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: '' } } })), null)
  assert.equal(parseLine('null'), null)
  assert.equal(parseLine('42'), null)
  assert.equal(parseLine('[]'), null)
})

test('noise and junk return null', () => {
  assert.equal(parseLine(JSON.stringify({ type: 'system', subtype: 'hook_started' })), null)
  assert.equal(parseLine(JSON.stringify({ type: 'stream_event', event: { type: 'message_start' } })), null)
  assert.equal(parseLine(JSON.stringify({ type: 'assistant', message: {} })), null)
  assert.equal(parseLine('not json'), null)
  assert.equal(parseLine(''), null)
})
