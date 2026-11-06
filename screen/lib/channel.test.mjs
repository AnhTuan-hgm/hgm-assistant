import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-channel-'))
process.env.CHANNEL_FILE = path.join(dir, 'channel.json')
process.env.REPORTS_FILE = path.join(dir, 'reports.json')
const { channelLines, channelNote, firstUrl, gist, post } = await import('./channel.mjs')
const { report } = await import('./reports.mjs')

test('gist and firstUrl: a job report as one line, and its PR', () => {
  const said = "**Lucas:** **Done**\n**Gillian's title on her portal page.**\nhttps://github.com/hgmwebteam/hgm-doc/pull/90."
  assert.equal(gist(said), "Done: Gillian's title on her portal page.")
  assert.equal(firstUrl(said), 'https://github.com/hgmwebteam/hgm-doc/pull/90')
  assert.equal(gist('## Next\n- **Footer** fixed'), 'Next')
  assert.equal(gist(''), '')
})

// AnhTuan, 2026-11-06: replies open with a plan or the gate's facts, so Lucas's and Olivia's lines read "Plan" or "1. Request: ...".
test('gist: the answer, not the plan or the gate\'s facts that open a reply', () => {
  // Olivia's 12:34 PM: a Plan heading and its list, the gate's facts, then the bold answer
  const olivia = '**Plan**\n1. List what Lucas did.\n2. Check his PRs.\n\nFacts for the gate: 1. Request: check Lucas. 2. This command reads PR #190.\n\n**Mostly yes. His research is on track.**\n\n## Working well\n- **Research:** every 30 minutes'
  assert.equal(gist(olivia), 'Mostly yes. His research is on track.')
  // Lucas's 12:06 PM: the gate's facts as a list, the answer, then his plan
  const lucas = "1. Request: work Ashley's Asana task.\n2. Command: reads PR #10's file list.\n\n**This is a small display change, so here's a fix card.**\n\n1. Read the task\n2. Put up the card"
  assert.equal(gist(lucas), "This is a small display change, so here's a fix card.")
  // Lucas's 9:53 AM: his name, "Plan:" and its list, what he found, then Not done with its reason
  const notDone = '**Lucas:** Plan:\n1. Check the registry.\n2. Read the live site.\n\nAway2PA is a WordPress site.\n\n**Not done: away2pa.com has no repo, so there is no fix card.**\n- **What it runs on:** WordPress'
  assert.equal(gist(notDone), 'Not done: away2pa.com has no repo, so there is no fix card.')
  // no bold line: the first line after the plan and the gate's facts
  const plainReply = '**Plan**\n1. Read the task.\n2. Answer.\n\nFacts for this check: he asked for the link.\n1. Request: the deck link.\n2. This command reads PR #181.\n\nThe deck is at /marketing/mclemore.\n- **Where:** slide 01'
  assert.equal(gist(plainReply), 'The deck is at /marketing/mclemore.')
  // a text block glued to the one before it, with or without the speaker's name, starts a line of its own
  assert.equal(gist('**Plan**\n1. Find the page.\n2. Say why.**The Calendar page loads only your calendar.**'), 'The Calendar page loads only your calendar.')
  const glued = '**Olivia:** **Plan:**\n1. Read the mockup.\n2. Put up one card.**Olivia:** Reading how Hear from works.\n\n**Done**\n\n**The Needs you table is one fix card.**'
  assert.equal(gist(glued), 'Done: The Needs you table is one fix card.')
  // a "**Not done:**" label is no speaker's name; a "Your turn:" line is no answer
  assert.equal(gist("**Not done:** I couldn't read the ids, so I made no change.\n\n**Your turn:** send the two ids."), "Not done: I couldn't read the ids, so I made no change.")
  assert.equal(gist('Triage of the two findings.\n\n- **L143:** fixed\n\n**Your turn:** open the page.'), 'Triage of the two findings.')
  // a reply that is all plan keeps its first line, as before
  assert.equal(gist('**Plan**\n1. Read it.'), 'Plan')
})

// AnhTuan's Loom, 2026-11-02: Emma's note to Gillian went at 9:10, then Lucas asked him to tell Gillian her title was live.
test('the Gillian case: Emma\'s Send and Lucas\'s report are on the channel every agent reads, with the rule', async () => {
  const old = { id: 'old', at: new Date(Date.now() - 49 * 3_600_000).toISOString(), agent: 'mike', text: 'Two days ago', link: '', chat: '' }
  fs.writeFileSync(process.env.CHANNEL_FILE, JSON.stringify([old]))
  post({ agent: 'emma', text: 'AnhTuan sent this draft to Client Websites (spaces/AAAA5iI), for Gillian Conley: "Hi @Gillian Conley, your new title is live."', chat: 'c-emma' })
  await new Promise((done) => setTimeout(done, 5)) // Lucas came later
  report({ agent: 'lucas', asked: "Gillian's title on hgm-doc", said: "**Done**\n**Gillian's title on her portal page.**\nhttps://github.com/hgmwebteam/hgm-doc/pull/90", chat: 'c-lucas' })
  post({ agent: 'emma', text: '   ' }) // nothing to say: no line

  const lines = channelLines()
  assert.deepEqual(lines.map((l) => l.agent), ['lucas', 'emma'], 'newest first; older than 48 hours left out')
  assert.deepEqual([lines[0].link, lines[0].chat], ['https://github.com/hgmwebteam/hgm-doc/pull/90', 'c-lucas'])
  assert.equal(lines[0].text, `On "Gillian's title on hgm-doc": Done: Gillian's title on her portal page.`)

  const note = channelNote()
  assert.match(note, /^\[Team channel, last 48 hours/)
  assert.match(note, /\n- \w{3} \d+:\d\d [ap]\.?m\.?, Emma: AnhTuan sent this draft to Client Websites \(spaces\/AAAA5iI\), for Gillian Conley: "Hi @Gillian Conley, your new title is live\."\n/i)
  assert.match(note, /, Lucas: On "Gillian's title on hgm-doc": Done: .* https:\/\/github\.com\/hgmwebteam\/hgm-doc\/pull\/90\n/)
  assert.match(note, /say "already done", with when and by whom, and do not ask him for it again\.$/)
  assert.ok(!note.includes('Two days ago'))
})

test('a quiet 48 hours: no note at all', () => {
  assert.equal(channelNote(Date.now() + 72 * 3_600_000), '')
})
