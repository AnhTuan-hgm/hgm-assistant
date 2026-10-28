import { test } from 'node:test'
import assert from 'node:assert/strict'
import { findMentions, withMentions } from './mentions.mjs'

const members = [
  { id: 'users/1', name: 'Leshan Peterson' },
  { id: 'users/2', name: 'Brandon Lee' },
  { id: 'users/3', name: 'Kyle Smith' },
  { id: 'users/4', name: 'Kyle Smith' },
  { id: 'users/5', name: 'Leshan' },
]

test('a full name of one member tags, in any case, and keeps the punctuation after it', () => {
  assert.equal(withMentions('Hi @Leshan Peterson, and @brandon lee!', members), 'Hi <users/1>, and <users/2>!')
})

test('the longest name wins: "@Leshan" alone is the member called Leshan', () => {
  assert.equal(withMentions('@Leshan Peterson and @Leshan', members), '<users/1> and <users/5>')
})

test('a name two members share, a name nobody has, a longer word and an email stay plain text', () => {
  const text = 'cc @Kyle Smith, @Brandon Lees, @Nobody Here, leshan@hiddengem.media'
  assert.equal(withMentions(text, members), text)
  assert.deepEqual(findMentions(text, members), [])
})

test('findMentions says where each tag is and whom it names, for the card preview', () => {
  assert.deepEqual(findMentions('Hey @leshan peterson', members), [{ at: 4, length: 16, id: 'users/1', name: 'Leshan Peterson' }])
  assert.equal(withMentions('no tags here', []), 'no tags here')
})
