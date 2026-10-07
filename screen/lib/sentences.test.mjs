import test from 'node:test'
import assert from 'node:assert/strict'
import { takeSentences } from './sentences.mjs'

test('pulls finished sentences and keeps the tail', () => {
  assert.deepEqual(takeSentences('Your day is clear. One task is due today. Also'), {
    sentences: ['Your day is clear.', 'One task is due today.'],
    rest: 'Also',
  })
})

test('question and exclamation marks end sentences, newlines count as whitespace', () => {
  assert.deepEqual(takeSentences('Ready?\nYes! Then'), { sentences: ['Ready?', 'Yes!'], rest: 'Then' })
})

test('a decimal number does not split', () => {
  assert.deepEqual(takeSentences('It costs 3.5 million dollars'), { sentences: [], rest: 'It costs 3.5 million dollars' })
})

test('a terminator with nothing after it is not finished yet', () => {
  assert.deepEqual(takeSentences('Almost done.'), { sentences: [], rest: 'Almost done.' })
})

test('empty input', () => {
  assert.deepEqual(takeSentences(''), { sentences: [], rest: '' })
})
