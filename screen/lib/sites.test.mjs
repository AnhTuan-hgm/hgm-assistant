import assert from 'node:assert/strict'
import test from 'node:test'
import { planOf, siteOf } from './sites.mjs'

const clients = [
  { name: 'FLOHOM', website: 'flohom.com', netlify: [{ url: 'https://flohom.com' }], repos: ['hgmwebteam/flohom'] },
  { name: 'Treetop Escapes', website: 'enjoyuniquestays.com/treetop-escapes (own site coming)', netlify: [], repos: ['hgmwebteam/treetop-escapes'] },
]
const stack = [
  { repo: 'hgmwebteam/hgm-doc', notes: 'HiddenGem client/team portal (hgmportal.com): static Vite SPA, package-lock.json and netlify.toml.' },
  { repo: 'hgmwebteam/HiddenGem-Media', notes: 'Agency site, netlify.toml builds with npm.' },
]

test('a repo names its client site, else the domain its stack notes give, else itself', () => {
  assert.deepEqual(siteOf('Flohom', { clients, stack }), { name: 'FLOHOM', domain: 'flohom.com' })
  assert.deepEqual(siteOf('treetop-escapes', { clients, stack }), { name: 'Treetop Escapes', domain: 'enjoyuniquestays.com' })
  assert.deepEqual(siteOf('hgm-doc', { clients, stack }), { name: 'hgm-doc', domain: 'hgmportal.com' })
  assert.deepEqual(siteOf('HiddenGem-Media', { clients, stack }), { name: 'HiddenGem-Media', domain: '' })
  assert.deepEqual(siteOf('nowhere', { clients, stack }), { name: 'nowhere', domain: '' })
})

test('the plan is the numbered list a job opens with', () => {
  const text = '**Mike:** Plan:\n1. Read the **header** code\n2. Change `nav.tsx`\n\n3. Check in the browser\nThen I start.\n1. not this one'
  assert.deepEqual(planOf(text), ['Read the header code', 'Change nav.tsx', 'Check in the browser'])
  assert.deepEqual(planOf('No list here.'), [])
})
