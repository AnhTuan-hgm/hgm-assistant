import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

process.env.ANSWERS_FILE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-answers-')), 'answers.md')
const { answerBook, deleteAnswer, keepAnswer, listAnswers, looksSecret, yourTurns } = await import('./answers.mjs')

test('yourTurns: the Your turn lines without their label; a tap on a card asks nothing', () => {
  const reply = [
    'PR #80 is open.',
    '**Your turn:** Should the launch email cc Dustin?',
    '- Your turn: which Asana project gets portal bugs?',
    '**Your turn:** tap Run on the card below.',
  ].join('\n')
  assert.deepEqual(yourTurns(reply), ['Should the launch email cc Dustin?', 'which Asana project gets portal bugs?'])
  assert.deepEqual(yourTurns('Nothing for you.'), [])
})

test('looksSecret: passwords, tokens and keys are caught; plain answers, URLs and ids are not', () => {
  for (const line of [
    'the password is hunter2',
    'Netlify token: abc',
    'use sk-ant-api03-xyz',
    'ghp_16C7e42F292c6912E7710c838347Ae178B4a',
    'it is Zk8vQm2LpX9rT4wYb7NcHs3D',
    'the login is admin / Spring2026',
  ]) assert.ok(looksSecret(line), line)
  for (const line of [
    'Yes, cc Dustin and Gillian.',
    'Put them in https://app.asana.com/0/1211787699775340/1211787699775999 please',
    'branch fix/portal-email-recipients-2026-10-28',
    'commit c560fa3c2b1d4e5f60718293a4b5c6d7e8f90123',
  ]) assert.ok(!looksSecret(line), line)
})

test('an answer is kept dated, newest first, without secret lines; the book reaches the prompt; a delete removes it', () => {
  const now = new Date('2026-10-28T18:05:00Z')
  assert.equal(keepAnswer({ agent: 'leo', asked: [], answer: 'yes' }), null, 'no question, nothing kept')
  assert.equal(keepAnswer({ agent: 'leo', asked: ['Which login?'], answer: 'ok' }), null, 'the only question looks secret')
  assert.equal(keepAnswer({ agent: 'leo', asked: ['Where does it go?'], answer: 'password: hunter2' }), null, 'the only answer looks secret')
  keepAnswer({ agent: 'leo', asked: ['Should the launch email cc Dustin?'], answer: 'Yes, cc Dustin.\nThe token is abc123', now })
  keepAnswer({ agent: 'emma', asked: ['Reply to Kristal today?'], answer: 'Tomorrow morning.', now: new Date('2026-10-28T19:00:00Z') })
  const file = fs.readFileSync(process.env.ANSWERS_FILE, 'utf8')
  assert.match(file, /^# Answer book\n/)
  assert.match(file, /## 2026-10-28, 14:05 · Leo\nQ: Should the launch email cc Dustin\?\nA: Yes, cc Dustin\.\n/)
  assert.doesNotMatch(file, /abc123/, 'the token line is never written')
  const list = listAnswers()
  assert.deepEqual(list.map((a) => a.heading), ['2026-10-28, 15:00 · Emma', '2026-10-28, 14:05 · Leo'])
  assert.deepEqual(list[1].asked, ['Should the launch email cc Dustin?'])
  assert.equal(list[1].answer, 'Yes, cc Dustin.')
  assert.match(answerBook(), /look here[\s\S]*Q: Reply to Kristal today\?\nA: Tomorrow morning\.[\s\S]*Q: Should the launch email cc Dustin\?/)
  assert.ok(deleteAnswer(list[0].id))
  assert.ok(!deleteAnswer(list[0].id), 'already gone')
  assert.deepEqual(listAnswers().map((a) => a.heading), ['2026-10-28, 14:05 · Leo'])
  deleteAnswer(listAnswers()[0].id)
  assert.equal(answerBook(), '', 'an empty book adds nothing to the prompt')
})
