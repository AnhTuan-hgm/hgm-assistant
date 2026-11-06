import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

// daily-review.mjs pulls in brain.mjs, which reads CLAUDE_BIN once at import: a fake claude that echoes each message back
// first, then the module (dynamic, so the env is set before the import runs). Never the real ~/.hgm-screen files.
let dir, review, chats, groups, reports
before(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-review-'))
  process.env.HUB_ROOT = dir
  process.env.CHATS_DIR = path.join(dir, 'chats')
  process.env.SCREEN_UPLOADS = path.join(dir, 'uploads')
  process.env.REPORTS_FILE = path.join(dir, 'reports.json')
  process.env.CHANNEL_FILE = path.join(dir, 'channel.json')
  process.env.DISMISSED_FILE = path.join(dir, 'dismissed.json')
  process.env.GROUPS_FILE = path.join(dir, 'groups.json')
  process.env.TURN_BUDGET_FILE = path.join(dir, 'turn-budget.json') // the review is a scheduled turn of Olivia's; never her real count
  process.env.CLAUDE_BIN = path.join(dir, 'fake-claude')
  fs.writeFileSync(process.env.CLAUDE_BIN, `#!/usr/bin/env node
let buf = '', started = false
const out = (o) => console.log(JSON.stringify(o))
process.stdin.setEncoding('utf8').on('data', (d) => {
  const lines = (buf + d).split('\\n')
  buf = lines.pop()
  for (const line of lines.filter(Boolean)) {
    if (!started) out({ type: 'system', subtype: 'init', session_id: 'fake-session' })
    started = true
    const text = JSON.parse(line).message.content[0].text
    out({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text } } })
    out({ type: 'result', subtype: 'success', result: text, session_id: 'fake-session' })
  }
})
`, { mode: 0o755 })
  review = await import('./daily-review.mjs')
  chats = await import('./chats.mjs')
  groups = await import('./groups.mjs')
  reports = await import('./reports.mjs')
})
after(() => fs.rmSync(dir, { recursive: true, force: true }))

const until = (brain, type) => new Promise((resolve) => brain.emitter.on('event', (ev) => ev.type === type && resolve(ev)))

test("Olivia's daily review: the cards that waited on him today, then one unspoken turn in a new Daily review chat, reported to Sophia", async () => {
  const now = Date.parse('2026-10-30T20:00:00Z') // Fri 4 PM in Toronto
  const iso = (h) => new Date(now - h * 3600_000).toISOString()
  const PR = 'https://github.com/AnhTuan-hgm/hgm-assistant/pull/7'
  const chat = (id, agent, updated, turns) => chats.saveChat({ id, title: 'x', createdAt: updated, updatedAt: updated, claudeSessionId: '', agent, turns })
  chat('11111111-1111-4111-8111-111111111111', 'leo', iso(1), [
    { role: 'assistant', text: 'a', at: iso(7), proposal: { id: 'p', kind: 'fix', repo: 'hgm-assistant', ask: 'Queue says why it waits.', ran: iso(4.5) } },
    { role: 'assistant', text: 'b', at: iso(2), proposal: { id: 'q', kind: 'push', pr: PR, title: 'Queue why' } },
  ])
  chat('22222222-2222-4222-8222-222222222222', 'emma', iso(20), [
    { role: 'assistant', text: 'c', at: iso(22), proposal: { id: 'r', space: 'spaces/A', text: 'Hi', sent: { createTime: iso(21) } } }, // yesterday
    { role: 'assistant', text: 'd', at: iso(21), proposal: { id: 's', kind: 'fix', repo: 'hgm-doc', ask: 'Survey page.', ran: iso(6) } },
  ])
  chat('33333333-3333-4333-8333-333333333333', 'lucas', iso(100), [{ role: 'assistant', text: 'e', at: iso(100), proposal: { id: 't', kind: 'fix', repo: 'x', ask: 'Old.' } }])
  fs.writeFileSync(process.env.REPORTS_FILE, JSON.stringify([{ id: '1', at: iso(3), agent: 'leo', asked: 'Queue why', said: `PR open: ${PR}` }]))

  assert.deepEqual(review.cardLines(now), [
    "Thu 7:00 p.m. | in Emma's chat, code change for hgm-doc (Luke's): Survey page; he tapped Run at Fri 10:00 a.m., 15 h 0 min later",
    "Fri 9:00 a.m. | in Leo's chat, code change for hgm-assistant (Olivia's): Queue says why it waits; he tapped Run at Fri 11:30 a.m., 2 h 30 min later",
    `Fri 2:00 p.m. | in Leo's chat, Push live on PR ${PR} (Olivia's): Queue why; not tapped yet, 2 h 0 min so far`,
  ])

  const ai = groups.createGroup('AI team')
  const brain = await review.startReview(now, async () => 'OPEN')
  await until(brain, 'turn_end')
  const saved = chats.getChat(brain.chat.id)
  assert.equal(saved.title, review.REVIEW_TITLE)
  assert.equal(saved.agent, 'olivia')
  assert.equal(saved.turns[0].text, review.REVIEW_ASK) // the chat shows the ask alone
  const heard = saved.turns[1].text // the fake claude echoes what Olivia was handed
  assert.match(heard, /Leo reported on "Queue why"/)
  assert.match(heard, /Cards that waited on him[^]*not tapped yet/)
  assert.ok(heard.includes(`${PR} is OPEN`))
  assert.ok(groups.listGroups().find((g) => g.id === ai.id).chatIds.includes(saved.id))
  assert.equal(reports.recentReports(1)[0].agent, 'olivia') // reported to Sophia
  brain.close()
})
