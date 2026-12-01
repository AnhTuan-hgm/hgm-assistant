import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-rooms-'))
process.env.ROOMS_FILE = path.join(dir, 'rooms.json')
process.env.CHATS_DIR = path.join(dir, 'chats')
process.env.GROUPS_FILE = path.join(dir, 'groups.json')
const { GO_ROUND } = await import('./agents.mjs')
const { addDecisions, cardLine, createRoom, deleteRoom, listRooms, roomNote, roomOf, seatChair, setMembers, straightAsk, straightTo } = await import('./rooms.mjs')
const { getChat, saveChat } = await import('./chats.mjs')
const { createGroup, listGroups } = await import('./groups.mjs')

test('roomOf never makes the rooms; the first listRooms makes Design, Dev and Whole team, their chats in the AI group', () => {
  assert.equal(roomOf('anything'), null)
  assert.equal(fs.existsSync(process.env.ROOMS_FILE), false, 'the brain asking about a chat makes nothing')
  const ai = createGroup('AI')
  const rooms = listRooms(ai.id)
  assert.deepEqual(
    rooms.map((r) => [r.name, r.chair, r.members]),
    [
      ['Design', 'jack', ['ava', 'noah']],
      ['Dev', 'lucas', ['leo', 'luke', 'mike']],
      ['Whole team', 'sophia', ['lucas', 'leo', 'luke', 'mike', 'emma', 'olivia', 'jack', 'ava', 'noah', 'ivy', 'felix']],
    ],
  )
  const chat = getChat(rooms[0].id)
  assert.deepEqual([chat.title, chat.agent, chat.turns], ['Design', 'jack', []], "a room's chat is the chair's, titled by the room")
  assert.deepEqual(listGroups()[0].chatIds.toSorted(), rooms.map((r) => r.id).toSorted())
  assert.equal(listRooms(ai.id).length, 3, 'made once')
})

test('he makes a room, changes who is in it and deletes it; its chat stays', () => {
  const room = createRoom({ name: '  Launch   week ', chair: 'emma', members: ['emma', 'lucas', 'lucas'] })
  assert.deepEqual([room.name, room.chair, room.members], ['Launch week', 'emma', ['lucas']], 'the chair once, as chair')
  assert.equal(listRooms()[0].id, room.id, 'a room he makes goes first')
  assert.throws(() => createRoom({ name: ' ', chair: 'emma' }), /name/)
  assert.throws(() => createRoom({ name: 'x', chair: 'nobody' }), /chair/)
  assert.throws(() => setMembers(room.id, ['lucas', '../etc']), /unknown member/)
  assert.deepEqual(setMembers(room.id, ['lucas', 'leo']).members, ['lucas', 'leo'])
  assert.deepEqual(roomOf(room.id).members, ['lucas', 'leo'])
  deleteRoom(room.id)
  assert.equal(roomOf(room.id), null)
  assert.equal(getChat(room.id).agent, 'emma', "the chat stays, one of Emma's")
  assert.throws(() => deleteRoom(room.id), /unknown room/)
  const whole = listRooms().find((r) => r.name === 'Whole team')
  assert.throws(() => deleteRoom(whole.id), /Whole team room stays/)
  assert.ok(roomOf(whole.id), 'Whole team is never deleted')
  assert.equal(listRooms().length, 3, 'deleting every room never makes them again: only a missing file does')
})

test('Decisions keep what the chair agreed and each card, the newest 50', () => {
  const [design] = listRooms()
  addDecisions(design.id, ['Lucy leads the moodboard', cardLine({ kind: 'fix', repo: 'hgm-doc', ask: 'Bigger logo. On every page.' })])
  addDecisions(design.id, [cardLine({ space: 'spaces/AAA', text: 'hi' }), cardLine({ kind: 'push', pr: 'https://github.com/a/b/pull/1', title: 'Logo' })])
  assert.deepEqual(roomOf(design.id).decisions.map((d) => d.text), [
    'Lucy leads the moodboard',
    'Card: code change for hgm-doc: Bigger logo',
    'Card: Chat draft for spaces/AAA',
    'Card: Push live for Logo',
  ])
  addDecisions(design.id, Array.from({ length: 60 }, (_, i) => `d${i}`))
  assert.equal(roomOf(design.id).decisions.length, 50)
  assert.equal(roomOf(design.id).decisions.at(-1).text, 'd59')
})

test("seatChair: the Design room Noah chaired becomes Cooper's, Noah stays in it, its chat is Cooper's, Cooper joins Whole team; once", () => {
  const rooms = listRooms()
  const design = rooms.find((r) => r.name === 'Design')
  const whole = rooms.find((r) => r.name === 'Whole team')
  // as the live screen has them, made before Cooper joined
  fs.writeFileSync(process.env.ROOMS_FILE, JSON.stringify(rooms.map((r) =>
    r === design ? { ...r, chair: 'noah', members: ['ava'] } : r === whole ? { ...r, members: r.members.filter((m) => m !== 'jack') } : r)))
  saveChat({ ...getChat(design.id), agent: 'noah', claudeSessionId: 'kept', turns: [{ role: 'you', text: 'Hero taller' }] })
  assert.deepEqual(seatChair('Design', 'jack'), ['Design room: Cooper chairs it'])
  assert.deepEqual([roomOf(design.id).chair, roomOf(design.id).members], ['jack', ['noah', 'ava']])
  assert.ok(roomOf(whole.id).members.includes('jack'))
  const chat = getChat(design.id)
  assert.deepEqual([chat.agent, chat.claudeSessionId, chat.turns.length], ['jack', 'kept', 1], 'the room keeps its history')
  assert.deepEqual(seatChair('Design', 'jack'), [], 'run again, nothing to change')
  assert.deepEqual(seatChair('Nowhere', 'jack'), [])
})

test('Go round asks everyone, the chair first; an @Name asks only members he named, once each', () => {
  const dev = listRooms().find((r) => r.name === 'Dev')
  assert.deepEqual(straightTo(dev, GO_ROUND), ['lucas', 'leo', 'luke', 'mike'])
  assert.deepEqual(straightTo(dev, '@mike and @Luke, then @Mike again'), ['mike', 'luke'])
  assert.deepEqual(straightTo(dev, '@Lucas what now?'), [], 'the chair answers anyway')
  assert.deepEqual(straightTo(dev, '@Emma is not here, nor is mail@leo.com'), [], 'not in the room, or not a mention')
  const ask = straightAsk(dev, 'luke', '@Luke how is the portal?', [
    { role: 'you', text: 'Morning' },
    { role: 'assistant', text: '**Lucas:** Morning all.' },
  ])
  assert.match(ask, /^AnhTuan asks you straight in the "Dev" meeting room/)
  assert.match(ask, /Lucas chairs it\. With you in it: Lucas, Leo, Mike\./)
  assert.match(ask, /The room so far:\nAnhTuan: Morning\n\n\*\*Lucas:\*\* Morning all\./)
  assert.match(ask, /His message:\n@Luke how is the portal\?$/)
  const round = straightAsk(dev, 'lucas', GO_ROUND, [])
  assert.match(round, /^Go round in the "Dev" meeting room/)
  assert.match(round, /You chair it\./)
  assert.doesNotMatch(round, /His message|The room so far/)
  const note = roomNote(dev)
  assert.match(note, /In it with you: Leo \(leo, .*\), Luke \(luke, .*\), Mike \(mike, .*\)\./)
  assert.match(note, /```handoff\n<one of: leo, luke, mike>/)
  assert.match(note, /```decisions/)
})
