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
