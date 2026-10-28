import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AGENTS, agentPrompt, canDirect, devFor, taskOwner, voiceFor } from './agents.mjs'

test('devFor: HiddenGem own repos are Leo, any other repo is a client website and Lucas', () => {
  for (const repo of ['hgm-doc', 'hgm-assistant', 'HiddenGem-Media', 'hiddengem-media', 'VSL-LANDINGPAGE']) assert.equal(devFor(repo), 'Leo', repo)
  for (const repo of ['stay-on-30a', 'awayframes', 'Little-River-Landing']) assert.equal(devFor(repo), 'Lucas', repo)
})

test('the five agents AnhTuan named, each with a role prompt; no Clients section makes Emma ask', () => {
  assert.deepEqual(
    AGENTS.map((a) => a.name),
    ['Sophia', 'Lucas', 'Leo', 'Emma', 'Olivia'],
  )
  for (const a of AGENTS) assert.match(agentPrompt(a.id), new RegExp(`Answer as ${a.name}\\.$`))
  for (const a of AGENTS) {
    // The job description he reads on the page is what the agent is told.
    for (const line of [...a.duties, ...a.never]) assert.ok(agentPrompt(a.id).includes(`- ${line}`), `${a.name}: ${line}`)
    assert.ok(agentPrompt(a.id).includes(`You report to ${a.reportsTo}.`))
  }
  assert.match(agentPrompt('emma'), /no Clients section/)
  assert.equal(agentPrompt('nobody'), '')
})

test('canDirect: Sophia directs everyone, Lucas directs Leo, nobody hands work up or sideways', () => {
  for (const to of ['lucas', 'leo', 'emma', 'olivia']) assert.ok(canDirect('sophia', to), to)
  assert.ok(canDirect('lucas', 'leo'))
  for (const [from, to] of [['leo', 'sophia'], ['emma', 'lucas'], ['olivia', 'sophia'], ['lucas', 'sophia'], [undefined, 'emma']]) assert.ok(!canDirect(from, to), `${from} to ${to}`)
})

test('taskOwner: HiddenGem work is Leo, other web work Lucas, the rest nobody', () => {
  assert.equal(taskOwner({ name: 'HGM Portal ticket system: team can add a new request', projects: [] }), 'leo')
  assert.equal(taskOwner({ name: 'Deck: The Preserve custom proposal', projects: [] }), 'leo')
  assert.equal(taskOwner({ name: 'Holiday homes page - RedSky API', projects: ['WebTeam | Stay on 30a - Management'] }), 'lucas')
  assert.equal(taskOwner({ name: 'Roll out Admin Dashboard for all AI Website', projects: [] }), 'lucas')
  assert.equal(taskOwner({ name: 'Send Daily Status Update', projects: [] }), null)
})

test('voiceFor: each agent has a voice of their own, a chat with no agent has none', () => {
  const voices = AGENTS.map((a) => voiceFor(a.id))
  assert.ok(voices.every((v) => /^[A-Za-z0-9]{20}$/.test(v)), 'an ElevenLabs voice id')
  assert.equal(new Set(voices).size, AGENTS.length)
  assert.equal(voiceFor('sophia'), 'EXAVITQu4vr4xnSDxMaL', "Sophia keeps the screen's voice")
  assert.equal(voiceFor('nobody'), null)
})

test('every agent takes a reversible default and lists it under Assumptions, asking only about money, promises, access or booking', () => {
  for (const a of AGENTS) {
    assert.match(agentPrompt(a.id), /reversible default.*under \*\*Assumptions:\*\*.*Assumptions in the PR body/)
    assert.match(agentPrompt(a.id), /Ask him first only about money, what a client is promised, access .*booking/)
  }
})

test("every agent is told to leave a client site's booking and money flow alone and stop on it", () => {
  for (const a of AGENTS) assert.match(agentPrompt(a.id), /Never change the booking or money flow of a client website.*he takes it to Leshan/)
})
