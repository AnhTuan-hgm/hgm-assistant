import { test } from 'node:test'
import assert from 'node:assert/strict'
import { stamp, transcriptLines } from './watch.mjs'

test('stamp writes m:ss, and h:mm:ss past an hour', () => {
  assert.equal(stamp(0), '0:00')
  assert.equal(stamp(75.9), '1:15')
  assert.equal(stamp(3725), '1:02:05')
})

test('transcriptLines shifts each part by its start and drops empty segments', () => {
  assert.deepEqual(
    transcriptLines(
      [
        { start: 3.2, text: ' Hello ' },
        { start: 9, text: ' ' },
      ],
      1200,
    ),
    ['[20:03] Hello'],
  )
})
