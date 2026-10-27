import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parseIdeas } from './ideas.mjs'

test('parseIdeas reads the JSON array in Olivia\'s answer and drops what is not an idea', () => {
  const answer = 'Here you go:\n[{"title": " Self-serve page edits ", "why": "Clients wait days for copy changes."}, {"title": ""}, {"why": "no title"}, {"title": "Status emails"}]\nThanks'
  assert.deepEqual(parseIdeas(answer), [
    { title: 'Self-serve page edits', why: 'Clients wait days for copy changes.' },
    { title: 'Status emails', why: '' },
  ])
  assert.deepEqual(parseIdeas('no list here'), [])
  assert.deepEqual(parseIdeas('[not json]'), [])
})
