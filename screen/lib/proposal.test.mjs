import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FIX_MARK, HANDOFF_MARK, MARK, MAX_ASK, MAX_TODOS, TODO_MARK, extractProposal, findProposal, fixTitle, minutesOver, minutesSince, newestLine, planOf, takeNeeds, todoOf, visibleText } from './proposal.mjs'

test("a job's minutes are whole minutes since Run, never below 0, and over only past the top of its usual range", () => {
  const ran = '2026-10-30T23:00:00.000Z'
  const at = (s) => Date.parse(ran) + s * 1000
  assert.deepEqual([at(59), at(60), at(9 * 60 + 59), at(-30)].map((t) => minutesSince(ran, t)), [0, 1, 9, 0])
  const usual = { low: 8, high: 15, n: 6, sized: true }
  assert.deepEqual([minutesOver(15, usual), minutesOver(22, usual), minutesOver(70, null)], [0, 7, 0])
})

const reply = `Here is the draft for Dustin.\n${MARK}\nspaces/AAAA_b-1\nHi Dustin,\n\nsee you at 1pm.\n\`\`\``

test('visibleText never shows any part of the block, wherever the stream splits it', () => {
  for (let cut = 0; cut <= reply.length; cut++) {
    const shown = visibleText(reply.slice(0, cut))
    assert.ok('Here is the draft for Dustin.\n'.startsWith(shown), `cut ${cut} leaked ${JSON.stringify(shown)}`)
  }
  assert.equal(visibleText(reply), 'Here is the draft for Dustin.\n')
})

test('a reply without a block passes through whole once it ends', () => {
  assert.equal(visibleText('No draft here.'), 'No draft here.')
  assert.deepEqual(extractProposal('Plain `code` and ``` fences ```'), { text: 'Plain `code` and ``` fences ```', draft: null })
})

test('extractProposal reads the space and a multi-line message', () => {
  assert.deepEqual(extractProposal(reply), {
    text: 'Here is the draft for Dustin.',
    draft: { space: 'spaces/AAAA_b-1', text: 'Hi Dustin,\n\nsee you at 1pm.' },
  })
})

test("a chat-send block's image line right after the space is kept only for a team repo's screenshot, and never in the text", () => {
  const shot = 'https://github.com/hgmwebteam/hgm-doc/blob/0a1b2c3/.pr-shots/request-form.png?raw=true'
  const draft = (line) => extractProposal(`Ready.\n${MARK}\nspaces/A\n${line}\nHi Gillian,\nhere it is.\n\`\`\``).draft
  assert.deepEqual(draft(`image: ${shot}`), { space: 'spaces/A', text: 'Hi Gillian,\nhere it is.', image: shot })
  assert.equal(draft(`Image:   ${shot}  `).image, shot)
  for (const bad of ['https://github.com/someone/else/blob/abc/a.png?raw=true', 'https://evil.example/a.png', 'https://github.com/hgmwebteam/hgm-doc/blob/abc/x.svg?raw=true']) {
    assert.deepEqual(draft(`image: ${bad}`), { space: 'spaces/A', text: 'Hi Gillian,\nhere it is.' }, bad)
  }
  // only the first line after the space: anywhere else it is the message's own words
  assert.equal(extractProposal(`x\n${MARK}\nspaces/A\nHi\nimage: ${shot}\n\`\`\``).draft.image, undefined)
  assert.equal(extractProposal(`x\n${MARK}\nspaces/A\nimage: ${shot}\n\`\`\``).draft, null, 'an image with no message is no draft')
})

test('a bad space id, an empty or an oversized message gives no draft', () => {
  for (const space of ['users/123', 'spaces/', 'spaces/a b', 'spaces/../x']) {
    assert.equal(extractProposal(`x\n${MARK}\n${space}\nhello\n\`\`\``).draft, null, space)
  }
  assert.equal(extractProposal(`x\n${MARK}\nspaces/A\n\n\`\`\``).draft, null)
  assert.equal(extractProposal(`x\n${MARK}\nspaces/A\n${'a'.repeat(4097)}\n\`\`\``).draft, null)
})

test('findProposal finds a draft on any turn by id', () => {
  const p = { id: 'p1', space: 'spaces/A', text: 'hi' }
  const chat = { turns: [{ role: 'you', text: 'q' }, { role: 'assistant', text: 'a', proposal: p }] }
  assert.equal(findProposal(chat, 'p1'), p)
  assert.equal(findProposal(chat, 'nope'), null)
  assert.equal(findProposal(null, 'p1'), null)
})

const fix = `Drop the zoom and fix the row on phones.\n${FIX_MARK}\nVSL-LANDINGPAGE\non /hiddengem-media-offer-new remove the scroll zoom on videos\nand fix the content preview on mobile\n\`\`\``

test('a fix-run block is hidden while streaming and read as a fix proposal', () => {
  for (let cut = 0; cut <= fix.length; cut++) {
    assert.ok('Drop the zoom and fix the row on phones.\n'.startsWith(visibleText(fix.slice(0, cut))), `cut ${cut}`)
  }
  assert.deepEqual(extractProposal(fix), {
    text: 'Drop the zoom and fix the row on phones.',
    draft: { kind: 'fix', repo: 'VSL-LANDINGPAGE', ask: 'on /hiddengem-media-offer-new remove the scroll zoom on videos\nand fix the content preview on mobile' },
  })
})

test('a fix-run block with a path or flag for a repo, or no ask, gives no proposal', () => {
  for (const repo of ['../hub', '--add-dir', '../hub medium', '', 'x'.repeat(81)]) {
    assert.equal(extractProposal(`x\n${FIX_MARK}\n${repo}\ndo it\n\`\`\``).draft, null, JSON.stringify(repo))
  }
  assert.equal(extractProposal(`x\n${FIX_MARK}\nVSL-LANDINGPAGE\n\n\`\`\``).draft, null)
})

test("a fix-run head line's second word is its size; a card from before sizes, or a word that is no size, keeps the card", () => {
  const draft = (head) => extractProposal(`x\n${FIX_MARK}\n${head}\ndo it\n\`\`\``).draft
  assert.deepEqual(draft('hgm-assistant medium'), { kind: 'fix', repo: 'hgm-assistant', ask: 'do it', size: 'medium' })
  assert.equal(draft('hgm-doc Complex.').size, 'complex')
  assert.deepEqual(draft('hgm-doc'), { kind: 'fix', repo: 'hgm-doc', ask: 'do it' })
  assert.deepEqual(draft('hgm-doc 15min'), { kind: 'fix', repo: 'hgm-doc', ask: 'do it' })
})

test('a long fix ask keeps its card; only one past MAX_ASK is dropped', () => {
  const long = 'step '.repeat(1000) // 5000 characters, past the old 1000 cap
  assert.equal(extractProposal(`x\n${FIX_MARK}\nVSL-LANDINGPAGE\n${long}\n\`\`\``).draft?.ask, long.trim())
  assert.equal(extractProposal(`x\n${FIX_MARK}\nVSL-LANDINGPAGE\n${'a'.repeat(MAX_ASK + 1)}\n\`\`\``).draft, null)
})

test('fixTitle names a fix ask by its first sentence, cut on a word past 80 characters', () => {
  assert.equal(fixTitle('Social Media Management text on home and Services. Add the card to both pages.'), 'Social Media Management text on home and Services')
  assert.equal(fixTitle('on /offer remove the scroll zoom\nand fix the preview on mobile'), 'on /offer remove the scroll zoom')
  assert.equal(fixTitle('Use v1.2 of the font'), 'Use v1.2 of the font', 'a dot inside a word is no sentence end')
  const long = fixTitle(`Make ${'the hero image '.repeat(10)}wider`)
  assert.ok(long.length <= 81 && long.endsWith('image…'), long)
})

// AnhTuan's Loom of Luke's work turn, 2026-11-10: a running job showed a bar and "Thinking…" only.
test("a running job's newest line is the last one with words after its plan, without marks; none while the plan is newest", () => {
  assert.equal(newestLine(''), '')
  assert.equal(newestLine('Reading the code first.'), 'Reading the code first.', 'before any plan')
  assert.equal(newestLine('Plan:\n1. Read the code\n2. Change nav'), '', 'the plan still streaming shows as the plan')
  const plan = 'Plan:\n1. Read the **header** code\n2. Change `nav.tsx`\n3. Check in the browser\n\n'
  assert.equal(newestLine(`${plan}Header read.\n\nChanging **nav.tsx** now.\n`), 'Changing **nav.tsx** now.', 'bold stays for the page to draw')
  assert.equal(newestLine(`${plan}## Checking\n> [!warning]\n\`\`\`\n`), 'Checking', 'heading mark off; an empty callout and a fence passed over')
  assert.equal(newestLine(`${plan}- Built and merged: #71`), 'Built and merged: #71')
  assert.equal(newestLine(`${plan}The one step:\n1. Open the CRM sheet`), '1. Open the CRM sheet', 'a later list is no plan')
  assert.deepEqual(planOf(plan), ['Read the header code', 'Change nav.tsx', 'Check in the browser'])
})

test('a handoff block is hidden while streaming and read as a handoff; a bad agent name or no ask gives none', () => {
  const raw = `Asking Emma.\n${HANDOFF_MARK}\nemma\nwhat did clients ask\nthis week?\n\`\`\``
  assert.equal(visibleText(raw.slice(0, raw.indexOf('emma'))), 'Asking Emma.\n')
  assert.deepEqual(extractProposal(raw), { text: 'Asking Emma.', draft: { kind: 'handoff', agent: 'emma', ask: 'what did clients ask\nthis week?' } })
  for (const head of ['Emma', '--flag', 'emma lucas']) assert.equal(extractProposal(`x\n${HANDOFF_MARK}\n${head}\ndo it\n\`\`\``).draft, null, head)
  assert.equal(extractProposal(`x\n${HANDOFF_MARK}\nemma\n\`\`\``).draft, null)
})

test('a todo block is hidden while streaming and taken out whole: at most five items, each High unless it says low', () => {
  const reply = `Added two.\n${TODO_MARK}\n- high | Check the Cloudbeds sandbox rates\nLOW: Tidy the footer\nFix the menu\n\n${'low | x\n'.repeat(5)}\`\`\`\nAnything else?`
  for (let i = 1; i < reply.length; i++) assert.ok(!visibleText(reply.slice(0, i)).includes('`'), `cut at ${i}`)
  const { rest, todos } = takeNeeds(reply)
  assert.equal(rest, 'Added two.\nAnything else?')
  assert.equal(todos.length, MAX_TODOS)
  assert.deepEqual(todos.slice(0, 3), [
    { priority: 'high', text: 'Check the Cloudbeds sandbox rates' },
    { priority: 'low', text: 'Tidy the footer' },
    { priority: 'high', text: 'Fix the menu' },
  ])
  assert.equal(todoOf('low |   '), null, 'no words, no item')
  assert.equal(todoOf('x'.repeat(400)).text.length, 300)
  assert.deepEqual(takeNeeds('No block.').todos, [])
})
