import test from 'node:test'
import assert from 'node:assert/strict'
import { parseLine } from './parse.mjs'

test('init line becomes ready with the session id', () => {
  const line = JSON.stringify({ type: 'system', subtype: 'init', session_id: 'c08348d9' })
  assert.deepEqual(parseLine(line), { type: 'ready', sessionId: 'c08348d9' })
})

test('text delta becomes delta', () => {
  const line = JSON.stringify({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: 'stream ' } } })
  assert.deepEqual(parseLine(line), { type: 'delta', text: 'stream ' })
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
})

test('non-text deltas, hook lines and non-object JSON return null', () => {
  assert.equal(parseLine(JSON.stringify({ type: 'system', subtype: 'hook_response', outcome: 'success' })), null)
  assert.equal(parseLine(JSON.stringify({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'thinking_delta', thinking: 'hmm' } } })), null)
  assert.equal(parseLine(JSON.stringify({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text: '' } } })), null)
  assert.deepEqual(parseLine(JSON.stringify({ type: 'system', subtype: 'init' })), { type: 'ready', sessionId: '' })
  assert.equal(parseLine('null'), null)
  assert.equal(parseLine('42'), null)
  assert.equal(parseLine('[]'), null)
})
