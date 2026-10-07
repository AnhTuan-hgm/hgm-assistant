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

test('error result becomes error', () => {
  const line = JSON.stringify({ type: 'result', subtype: 'error_during_execution', is_error: true, result: 'boom' })
  assert.deepEqual(parseLine(line), { type: 'error', message: 'boom' })
})

test('noise and junk return null', () => {
  assert.equal(parseLine(JSON.stringify({ type: 'system', subtype: 'hook_started' })), null)
  assert.equal(parseLine(JSON.stringify({ type: 'stream_event', event: { type: 'message_start' } })), null)
  assert.equal(parseLine(JSON.stringify({ type: 'assistant', message: {} })), null)
  assert.equal(parseLine('not json'), null)
  assert.equal(parseLine(''), null)
})
