import assert from 'node:assert/strict'
import test from 'node:test'
import { noRepoClients, noRepoOf, planOf, siteOf, sitesOf } from './sites.mjs'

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

test("a developer's websites: clients with a repo of theirs, then their repos no client names", () => {
  assert.deepEqual(
    sitesOf('Lucas', { clients, stack }).map((s) => [s.name, s.domain]),
    [['FLOHOM', 'flohom.com'], ['Treetop Escapes', 'enjoyuniquestays.com']],
  )
  assert.deepEqual(sitesOf('Luke', { clients, stack }).map((s) => [s.name, s.domain]), [['hgm-doc', 'hgmportal.com']])
  // a repo listed twice (a fork and the team's copy) is one site
  const twice = [...stack, { repo: 'AnhTuanBui-design/hgm-doc', notes: '' }]
  assert.deepEqual(sitesOf('Luke', { clients, stack: twice }).map((s) => s.repos), [['hgmwebteam/hgm-doc', 'AnhTuanBui-design/hgm-doc']])
  assert.deepEqual(sitesOf('Mike', { clients, stack }).map((s) => s.repos), [['hgmwebteam/HiddenGem-Media']])
  assert.deepEqual(sitesOf('Noah', { clients, stack }), [])
})

test("a website's Netlify site names come from its client's registry entry, for the Links tab's admin links", () => {
  const more = [{ name: 'Little River Landing', netlify: [{ site: 'little-river-landing-website', url: 'https://staylittleriver.com' }, { site: 'littleriverlanding-landingpage' }], repos: ['hgmwebteam/Little-River-Landing'] }]
  assert.deepEqual(sitesOf('Lucas', { clients: more, stack }).map((s) => s.netlify), [['little-river-landing-website', 'littleriverlanding-landingpage']])
  assert.deepEqual(sitesOf('Lucas', { clients, stack }).map((s) => s.netlify), [[], []], 'an entry with no site name gives none')
  assert.deepEqual(sitesOf('Luke', { clients, stack }).map((s) => s.netlify), [[]], 'the stack names no Netlify site')
})

test('a hidden repo (settings.json hiddenSites) is nobody\'s: its client and stack tile drop', () => {
  const more = [...clients, { name: 'Canopy at Moody Moon Ridge', website: '', netlify: [], repos: ['hgmwebteam/Canopy'] }]
  const extra = [...stack, { repo: 'hgmwebteam/Canopy', notes: '' }, { repo: 'AnhTuanBui-design/PERONSAL-1-', notes: '' }]
  assert.deepEqual(sitesOf('Lucas', { clients: more, stack: extra }).map((s) => s.name), ['FLOHOM', 'Treetop Escapes'])
})

test('the clients with no repo, offboarded ones aside, are the sites Lucas has no code for', () => {
  const more = [
    ...clients,
    { name: 'Starlight Haven', status: 'current', repos: [] },
    { name: 'Big Moon Ranch', status: 'offboarded', repos: [] },
    { name: 'Raven Rock Mountain', status: 'current' },
  ]
  assert.deepEqual(noRepoClients({ clients: more }), ['Starlight Haven', 'Raven Rock Mountain'])
})

test("an Asana task is a no-repo client's when one of its projects is in their asana entry or its name names them", () => {
  const more = [
    ...clients,
    { name: 'Starlight Haven', status: 'current', repos: [], asana: { onboarding: '1210584334026590', management: '1210650922668279', handover: '' } },
    { name: 'Three Suns Cabins', status: 'current', repos: [], asana: { handover: '1211057928144280, 1218696104902028' } },
    { name: 'Best Texas Travel / River Road Cabins', status: 'current', repos: [], asana: {} },
    { name: 'Big Moon Ranch', status: 'offboarded', repos: [], asana: { management: '99' } },
  ]
  const of = (name, gids) => noRepoOf(name, gids, { clients: more })
  assert.equal(of('Website Switch over for Black Friday', ['1210650922668279']), 'Starlight Haven')
  assert.equal(of('Handover call', ['5', '1218696104902028']), 'Three Suns Cabins', 'a gid in a comma list')
  assert.equal(of('starlight haven: Black Friday bio page', []), 'Starlight Haven')
  assert.equal(of('River Road Cabins: new photos', [undefined]), 'Best Texas Travel / River Road Cabins')
  assert.equal(of('Big Moon Ranch: footer links', ['99']), null, 'offboarded')
  assert.equal(of('FLOHOM: footer links', []), null, "a client with a repo stays Lucas's")
  assert.equal(of('Starlight Havens retreat', []), null, 'a whole name only')
})

test('the plan is the numbered list a job opens with', () => {
  const text = '**Mike:** Plan:\n1. Read the **header** code\n2. Change `nav.tsx`\n\n3. Check in the browser\nThen I start.\n1. not this one'
  assert.deepEqual(planOf(text), ['Read the header code', 'Change nav.tsx', 'Check in the browser'])
  assert.deepEqual(planOf('No list here.'), [])
})
