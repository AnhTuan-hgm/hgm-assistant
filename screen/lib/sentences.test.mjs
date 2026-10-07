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

test('a blank line ends a sentence that has no terminator', () => {
  assert.deepEqual(takeSentences('Checking your calendar\n\nYou have 3 meetings. '), {
    sentences: ['Checking your calendar', 'You have 3 meetings.'],
    rest: '',
  })
  assert.deepEqual(takeSentences('Checking your calendar\n\n'), { sentences: ['Checking your calendar'], rest: '' })
})

test('fed one character at a time, the first sentence is out as soon as the blank line is complete', () => {
  const text = 'Checking your calendar\n\nYou have 3 meetings. '
  const got = []
  let buffer = ''
  let firstAt = -1
  for (const [i, ch] of [...text].entries()) {
    buffer += ch
    const { sentences, rest } = takeSentences(buffer)
    if (sentences.length && firstAt < 0) firstAt = i
    got.push(...sentences)
    buffer = rest
  }
  assert.deepEqual(got, ['Checking your calendar', 'You have 3 meetings.'])
  assert.equal(buffer, '')
  assert.equal(firstAt, text.indexOf('\n\n') + 1)
})

test('one newline is not a boundary, spaces between two newlines are, leading blank lines make no empty sentence', () => {
  assert.deepEqual(takeSentences('Checking your calendar\n'), { sentences: [], rest: 'Checking your calendar\n' })
  assert.deepEqual(takeSentences('One line\ncontinues here. Next'), { sentences: ['One line\ncontinues here.'], rest: 'Next' })
  assert.deepEqual(takeSentences('\n\nHello\n  \nWorld. '), { sentences: ['Hello', 'World.'], rest: '' })
})
