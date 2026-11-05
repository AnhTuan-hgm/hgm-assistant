import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-summary-'))
process.env.SUMMARY_FILE = path.join(dir, 'summary.json')
process.env.REPORTS_FILE = path.join(dir, 'reports.json')
process.env.DISMISSED_FILE = path.join(dir, 'dismissed.json')
process.env.CHATS_DIR = path.join(dir, 'chats')
const { daySummary, parseSummary, prStates, summaryKey, summaryLines, summaryPrompt } = await import('./summary.mjs')
const { saveChat } = await import('./chats.mjs')
const { dismiss } = await import('./dismissed.mjs')
const { torontoDay } = await import('./asana.mjs')

test('summaryLines: yesterday and today only, his runs, sends, ticks and Asana, no list checks', () => {
  const now = Date.parse('2026-10-28T21:00:00Z') // 5 PM in Toronto
  const at = (h) => new Date(now - h * 3600_000).toISOString()
  fs.writeFileSync(process.env.REPORTS_FILE, JSON.stringify([
    { id: '1', at: at(1), agent: 'leo', asked: 'Fix the footer', said: 'PR #9 open.' },
    { id: '2', at: at(2), agent: 'emma', asked: 'Her check of client and team Chat', said: '3 still need someone.' },
    { id: '3', at: at(60), agent: 'lucas', asked: 'Old', said: 'Three days ago.' },
  ]))
  saveChat({ id: '11111111-1111-4111-8111-111111111111', title: 'x', createdAt: at(3), updatedAt: at(3), claudeSessionId: '', agent: 'emma', turns: [
    { role: 'assistant', text: 'a', proposal: { id: 'p', kind: 'fix', repo: 'hgm-doc', ask: 'Add the survey page', ran: at(3) } },
    { role: 'assistant', text: 'b', proposal: { id: 'q', space: 'spaces/A', text: 'Hi', sent: { name: 'm', text: 'Hi Nicole, it is live', createTime: at(4) } } },
  ] })
  dismiss('k1', 'Reply to Dustin', now - 5 * 3600_000, true)
  dismiss('k2', 'Not mine', now - 5 * 3600_000, false)
  const { today, yesterday, lines } = summaryLines(now, [{ name: 'CRM Sync', at: at(26), projects: ['Portal'] }])
  assert.equal(today, '2026-10-28')
  assert.equal(yesterday, '2026-10-27')
  assert.equal(lines.length, 5)
  assert.match(lines[0], /^Tue 3:00 p\.m\. \| AnhTuan completed the Asana task "CRM Sync" \(Portal\)$/)
  assert.ok(lines.some((l) => /AnhTuan ran a code change in hgm-doc \(Luke makes it\): Add the survey page/.test(l)))
  assert.ok(lines.some((l) => /sent a Google Chat message: Hi Nicole, it is live/.test(l)))
  assert.ok(lines.some((l) => /ticked done on his to-do: Reply to Dustin/.test(l)))
  assert.match(lines.at(-1), /Leo reported on "Fix the footer": PR #9 open\./)
  assert.ok(!lines.some((l) => /Emma|Three days|Not mine/.test(l)))
  assert.match(summaryPrompt({ today, yesterday, lines }), /yesterday \(2026-10-27\) and today \(2026-10-28\)/)
})

test('parseSummary keeps who and what, an https link only, and at most 12 rows a day', () => {
  const rows = Array.from({ length: 14 }, (_, i) => ({ who: 'Leo', what: `Job ${i}`, status: 'done', link: i ? 'https://github.com/x/pull/1' : 'javascript:alert(1)' }))
  const out = parseSummary(`Here: {"today": ${JSON.stringify(rows)}, "yesterday": [{"who": "", "what": "x"}, {"who": "AnhTuan", "what": "Sent the update"}]}`)
  assert.equal(out.today.length, 12)
  assert.equal(out.today[0].link, '')
  assert.equal(out.today[1].link, 'https://github.com/x/pull/1')
  assert.deepEqual(out.yesterday, [{ who: 'AnhTuan', what: 'Sent the update', status: 'done', link: '' }])
  assert.equal(parseSummary('no json'), null)
})

test('a row he ticked stays done after Sophia makes the table again, and his tick is not new work for her', () => {
  const now = Date.now()
  const pr = { who: 'Leo', what: 'Fixed the footer', status: 'waiting: AnhTuan to merge', link: 'https://github.com/x/y/pull/9' }
  const plain = { who: 'Emma', what: 'Drafted the reply to Dustin', status: 'waiting: his Send', link: '' }
  assert.equal(summaryKey(pr), 'summary:Leo:https://github.com/x/y/pull/9')
  assert.equal(summaryKey(plain), 'summary:Emma:Drafted the reply to Dustin')
  assert.ok(summaryKey({ who: 'Leo', what: 'x', link: `https://x/${'a'.repeat(500)}` }).length <= 400)
  dismiss(summaryKey(pr), `${pr.who}: ${pr.what}`, now, true)
  // Sophia rewords the PR row; the link keeps it ticked. The other row is untouched.
  fs.writeFileSync(process.env.SUMMARY_FILE, JSON.stringify({ at: new Date(now).toISOString(), days: `x|${torontoDay(new Date(now).toISOString())}`, today: [{ ...pr, what: 'Footer fix for Flohom' }, plain], yesterday: [] }))
  const { today } = daySummary({ now })
  assert.equal(today[0].status, 'done')
  assert.equal(today[0].key, summaryKey(pr))
  assert.equal(today[1].status, 'waiting: his Send')
  assert.ok(!summaryLines(now).lines.some((l) => /Fixed the footer/.test(l)))
})

test('prStates: each PR named once, its state now; one GitHub cannot read is left out; the prompt puts them last', async () => {
  const lines = ['Leo reported: PR https://github.com/hgmwebteam/hgm-doc/pull/80 open.', 'again https://github.com/hgmwebteam/hgm-doc/pull/80', 'https://github.com/a/b/pull/1']
  const prs = await prStates(lines, async (url) => {
    if (url.endsWith('/1')) throw new Error('not found')
    return 'MERGED 2026-10-28T21:23:24Z'
  })
  assert.deepEqual(prs, ['https://github.com/hgmwebteam/hgm-doc/pull/80 is MERGED 2026-10-28T21:23:24Z'])
  assert.match(summaryPrompt({ today: 't', yesterday: 'y', lines, prs }), /now on GitHub[^\n]*\nhttps:\/\/github\.com\/hgmwebteam\/hgm-doc\/pull\/80 is MERGED/)
})
