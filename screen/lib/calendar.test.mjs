import assert from 'node:assert/strict'
import test from 'node:test'
import { embedUrl } from './calendar.mjs'

const params = (owner) => new URL(embedUrl(owner)).searchParams

test('the Calendar tab and his to-do panel show his own calendar only, from today', () => {
  assert.deepEqual(params('owner@example.com').getAll('src'), ['owner@example.com'])
  assert.equal(params('owner@example.com').get('mode'), 'AGENDA')
})
