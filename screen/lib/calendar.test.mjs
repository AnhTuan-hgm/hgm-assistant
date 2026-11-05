import assert from 'node:assert/strict'
import test from 'node:test'
import { embedUrl } from './calendar.mjs'
import { TEAM_CALENDARS } from './settings.mjs'

const params = (owner, mode) => new URL(embedUrl(owner, mode)).searchParams

test("his to-do's Schedule panel carries one src, his own; the Calendar tab's week adds each team calendar once", () => {
  assert.deepEqual(params('owner@example.com', 'schedule').getAll('src'), ['owner@example.com'])
  assert.equal(params('owner@example.com', 'schedule').get('mode'), 'AGENDA')
  assert.deepEqual(params('owner@example.com', undefined).getAll('src'), ['owner@example.com', ...TEAM_CALENDARS])
  assert.equal(params('owner@example.com', undefined).get('mode'), 'WEEK')
  assert.deepEqual(params(TEAM_CALENDARS[0], undefined).getAll('src'), TEAM_CALENDARS)
})
