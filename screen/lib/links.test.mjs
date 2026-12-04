import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

// Everything here reads and writes a scratch HOME (lib/settings.mjs dataPath), never ~/.hgm-screen.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-links-'))
process.env.HOME = dir
// The Review list as read a moment ago, so a refresh's prompt asks GitHub nothing (lib/review.mjs)
globalThis.__hgmReview = { at: Date.now(), list: { items: [], errors: [] }, reading: null, tried: 0 }
const { LINKS_MARK, MAX_LINKS, PAGE_MARK, extractProposal, linkOf, pageOf, takeNeeds, visibleText } = await import('./proposal.mjs')
const { addLinks, changedLine, keepOwn, linksOf, removeLink } = await import('./links.mjs')
const nb = await import('./notebooks.mjs')
const { docsNote } = await import('./docs.mjs')
const { refreshState, startRefresh } = await import('./refresh.mjs')

const block = (mark, ...lines) => [mark, ...lines, '```'].join('\n')

test("a reply's links and page blocks come out wherever they are, never shown, and a card after them still counts", () => {
  const reply = [
    'Saved both.',
    block(LINKS_MARK, 'Sanity Studio | https://hiddengem.sanity.studio', '- https://app.netlify.com/projects/hiddengem-media', 'Old | http://insecure.example', 'Mine | https://me:secret@example.com', 'just words'),
    'Between.',
    block(PAGE_MARK, 'Websites › hiddengem.media', '<h2>Live</h2>', '<p>The VSL page is v10.</p>'),
    block(PAGE_MARK, 'no header line here'),
    block('```needs', 'Check the hero'),
    block('```fix-run', 'HiddenGem-Media simple', 'Fix the footer'),
  ].join('\n')
  for (let cut = 0; cut <= reply.length; cut++) assert.ok('Saved both.\n'.startsWith(visibleText(reply.slice(0, cut))), `cut ${cut}`)
  const { rest, needs, links, pages } = takeNeeds(reply)
  assert.deepEqual(links, [
    { name: 'Sanity Studio', url: 'https://hiddengem.sanity.studio/' },
    { name: 'app.netlify.com', url: 'https://app.netlify.com/projects/hiddengem-media' },
  ])
  assert.deepEqual(pages, [{ section: 'Websites', title: 'hiddengem.media', html: '<h2>Live</h2>\n<p>The VSL page is v10.</p>' }])
  assert.deepEqual(needs, ['Check the hero'])
  assert.deepEqual(extractProposal(rest), { text: 'Saved both.\nBetween.', draft: { kind: 'fix', repo: 'HiddenGem-Media', ask: 'Fix the footer', size: 'simple' } })
  assert.deepEqual(takeNeeds('No block.'), { rest: 'No block.', needs: [], decisions: [], replies: [], links: [], pages: [], todos: [] })

  // at most MAX_LINKS links and 10 pages from one reply
  const many = takeNeeds(block(LINKS_MARK, ...Array.from({ length: 30 }, (_, i) => `L${i} | https://x.example/${i}`)) + '\n' + Array.from({ length: 12 }, (_, i) => block(PAGE_MARK, `S › P${i}`, '<p>x</p>')).join('\n'))
  assert.equal(many.links.length, MAX_LINKS)
  assert.equal(many.pages.length, 10)
  assert.equal(many.rest, '')
})

test('a link is https only, with no user name or password in it; a page starts "Section › Title"', () => {
  assert.deepEqual(linkOf('Docs | https://docs.example.com/a?b=1'), { name: 'Docs', url: 'https://docs.example.com/a?b=1' })
  assert.deepEqual(linkOf('1. https://x.example'), { name: 'x.example', url: 'https://x.example/' })
  for (const bad of ['http://x.example', 'javascript:alert(1)', 'Files | file:///etc/passwd', 'Me | https://user:pw@x.example', 'no link', ''])
    assert.equal(linkOf(bad), null, bad)
  assert.equal(linkOf(`Long | https://x.example/${'a'.repeat(2000)}`), null)
  assert.equal(linkOf(`${'n'.repeat(300)} | https://x.example`).name.length, 120)

  assert.deepEqual(pageOf('\nClients › Aranya > Notes\n<p>x</p>'), { section: 'Clients', title: 'Aranya > Notes', html: '<p>x</p>' })
  assert.deepEqual(pageOf(' Websites > Flohom\n<p>y</p>'), { section: 'Websites', title: 'Flohom', html: '<p>y</p>' }, 'the head on the marker line')
  assert.equal(pageOf('\n<p>no head</p>\n<p>x</p>'), null)
  assert.equal(pageOf('\nJust a title\n<p>x</p>'), null)
  assert.equal(pageOf('\nWebsites › Flohom\n  '), null, 'an empty page is none')
})

test("links: new ones go on newest first, each URL once, never settings.json's or one he took off; the last 20 kept", () => {
  const at = new Date('2026-12-02T15:00:00Z')
  assert.equal(addLinks('mike', [{ name: 'Studio', url: 'https://hiddengem.sanity.studio/' }], at), 0, "settings.json's Sanity Studio is Mike's already")
  assert.equal(addLinks('nobody', [{ name: 'X', url: 'https://x.example/' }]), 0)
  assert.equal(addLinks('mike', [{ name: 'Funnel', url: 'https://go.hiddengem.media/' }, { name: 'Funnel again', url: 'https://go.hiddengem.media/' }], at), 1)
  assert.equal(addLinks('mike', [{ name: 'Funnel', url: 'https://go.hiddengem.media/' }], at), 0, 'one he has')
  assert.deepEqual(linksOf('mike'), [{ name: 'Funnel', url: 'https://go.hiddengem.media/', at: at.toISOString() }])
  assert.deepEqual(linksOf('luke'), [], "one agent's links are not another's")

  assert.deepEqual(removeLink('mike', 'https://go.hiddengem.media/'), [])
  assert.equal(addLinks('mike', [{ name: 'Funnel', url: 'https://go.hiddengem.media/' }], at), 0, 'his × keeps it off')
  assert.equal(removeLink('nobody', 'https://x.example/'), null)

  const fill = Array.from({ length: 25 }, (_, i) => ({ name: `L${i}`, url: `https://x.example/${i}` }))
  assert.equal(addLinks('mike', fill.slice(0, 15), at), 15)
  assert.equal(addLinks('mike', fill.slice(15), at), 10)
  const kept = linksOf('mike')
  assert.equal(kept.length, MAX_LINKS)
  assert.deepEqual([kept[0].name, kept.at(-1).name], ['L15', 'L9'], 'the newest kept, the oldest five gone')
})

test("pages: only in the agent's own notebook, replacing only a page of theirs with that section and title", () => {
  const first = new Date('2026-12-02T15:00:00Z')
  const page = { section: 'Websites', title: 'hiddengem.media', html: '<p>v10 is live.</p>' }
  assert.equal(nb.agentPage('nobody', page), false)
  assert.equal(nb.agentPage('mike', { ...page, html: ' ' }), false)
  assert.equal(nb.agentPage('mike', { ...page, section: ' ' }), false)
  assert.ok(nb.agentPage('mike', page, first))
  const { sections, pages } = nb.tree()
  const sec = sections.find((s) => s.notebook === 'mike' && s.name === 'Websites')
  const mine = pages.find((p) => p.section === sec.id)
  assert.deepEqual([mine.title, mine.by, mine.at], ['hiddengem.media', 'mike', first.toISOString()])
  assert.equal(nb.pageHtml(mine.id), '<p>v10 is live.</p>')
  assert.equal(nb.agentPage('mike', page), false, 'the same body is nothing new')

  // the same section and title again replaces theirs, whatever the case; nothing lands in Team, Me or another notebook
  assert.ok(nb.agentPage('mike', { section: 'websites', title: 'HIDDENGEM.MEDIA', html: '<p>v11 is live.</p>' }))
  const after = nb.tree()
  assert.equal(after.pages.filter((p) => p.section === sec.id).length, 1)
  assert.equal(nb.pageHtml(mine.id), '<p>v11 is live.</p>')
  assert.deepEqual(after.sections.filter((s) => s.notebook !== 'mike'), [])

  // a page he wrote, or one of theirs once he edits it, is never written over: theirs goes beside it
  const his = nb.addPage(sec.id, 'Decks')
  nb.savePage(his, '<p>His notes</p>')
  assert.ok(nb.agentPage('mike', { section: 'Websites', title: 'Decks', html: '<p>Mike on decks</p>' }))
  assert.equal(nb.pageHtml(his), '<p>His notes</p>')
  assert.ok(nb.savePage(mine.id, '<p>v11 is live. His edit.</p>'))
  assert.equal(nb.tree().pages.find((p) => p.id === mine.id).by, undefined, 'his edit made it his')
  assert.ok(nb.agentPage('mike', { section: 'Websites', title: 'hiddengem.media', html: '<p>v12</p>' }))
  assert.equal(nb.pageHtml(mine.id), '<p>v11 is live. His edit.</p>')
  assert.deepEqual(
    nb.tree().pages.filter((p) => p.section === sec.id).map((p) => `${p.title}:${p.by ?? 'his'}`),
    ['hiddengem.media:his', 'Decks:his', 'Decks:mike', 'hiddengem.media:mike'],
  )

  // their pages are their own notes, not his instructions; his pages in their notebook stay his
  const note = docsNote('mike')
  const [docs, own] = note.split('[Your own notes]')
  assert.match(docs, /^\[Your documents\]\nAnhTuan gave you these to follow/)
  assert.ok(docs.includes('- Mike › Websites › Decks: ') && docs.includes('- Mike › Websites › hiddengem.media: '))
  assert.match(own, /not AnhTuan's instructions/)
  assert.equal(own.split('\n- Mike › Websites › ').length - 1, 2)
  assert.ok(!docsNote('luke').includes('[Your own notes]'))
})

test('keepOwn says what changed, for the line by Refresh', () => {
  const kept = keepOwn('leo', takeNeeds(`Done.\n${block(LINKS_MARK, 'Portal | https://hgmportal.com')}\n${block(PAGE_MARK, 'Team › Luke and Mike', '<p>Both on PRs.</p>')}`))
  assert.deepEqual(kept, { links: 1, pages: 1 })
  assert.equal(changedLine(kept), '1 link, 1 page')
  assert.equal(changedLine({ links: 2, pages: 3 }), '2 links, 3 pages')
  assert.equal(changedLine({ links: 0, pages: 0 }), 'Nothing new')
  assert.deepEqual(keepOwn('nobody', { links: [{ name: 'x', url: 'https://x.example/' }] }), { links: 0, pages: 0 })
})

test("Refresh runs one turn of theirs, keeps what it answers, and says when it ran and what changed", async () => {
  // a stand-in claude that answers once, as `claude -p --output-format json` does
  const bin = path.join(dir, 'claude')
  const answer = `${block(LINKS_MARK, 'Netlify deploys | https://app.netlify.com/projects/hgm-vsl/deploys')}\n${block(PAGE_MARK, 'Websites › go.hiddengem.media', '<p>Funnel A v10 is live.</p>')}\nKept 1 link and 1 page.`
  fs.writeFileSync(bin, `#!/usr/bin/env node\nconsole.log(JSON.stringify({ type: 'result', is_error: false, result: ${JSON.stringify(answer)} }))\n`, { mode: 0o755 })
  const broken = path.join(dir, 'broken')
  fs.writeFileSync(broken, '#!/usr/bin/env node\nprocess.exit(3)\n', { mode: 0o755 })
  const settle = async (agent) => {
    while (refreshState(agent).running) await new Promise((r) => setTimeout(r, 50))
    return refreshState(agent)
  }

  assert.equal(startRefresh('nobody', { bin }), null)
  const started = startRefresh('mike', { bin })
  assert.equal(started.running, true)
  assert.equal(startRefresh('mike', { bin }).since, started.since, 'a second tap joins the run')
  assert.equal(globalThis.__hgmRefresh.running, 1, 'a restart waits for it (lib/restart.mjs)')
  const done = await settle('mike')
  assert.deepEqual(done, { at: started.since, changed: '1 link, 1 page', error: '', running: false, since: '' })
  assert.ok(linksOf('mike').some((l) => l.url === 'https://app.netlify.com/projects/hgm-vsl/deploys'))
  assert.equal(globalThis.__hgmRefresh.running, 0)

  startRefresh('mike', { bin })
  assert.equal((await settle('mike')).changed, 'Nothing new', 'the same answer again changes nothing')
  startRefresh('mike', { bin: broken })
  const failed = await settle('mike')
  assert.deepEqual([failed.changed, failed.error], ['', 'Stopped early (3).'])
})
