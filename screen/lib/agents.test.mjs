import { test } from 'node:test'
import assert from 'node:assert/strict'
import { AGENTS, agentPrompt, devFor } from './agents.mjs'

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
  assert.match(agentPrompt('emma'), /no Clients section/)
  assert.equal(agentPrompt('nobody'), '')
})
