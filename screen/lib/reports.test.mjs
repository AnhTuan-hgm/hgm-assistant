import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

process.env.REPORTS_FILE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-reports-')), 'reports.json')
const { recentReports, report, reportLine, takeReports } = await import('./reports.mjs')
const { hearAsk } = await import('./agents.mjs')

test('a report reaches Sophia once, oldest first, and stays on the page', () => {
  report({ agent: 'lucas', asked: 'Fix the footer', said: 'PR #9 open.' })
  report({ agent: 'emma', said: '' }) // nothing came of it: no report
  report({ agent: 'olivia', said: 'Two-way replies; Status emails' })
  report({ agent: 'lucas', asked: hearAsk('Fix the footer'), said: 'I opened PR #9.' }) // a report on a report: none
  const first = takeReports()
  assert.deepEqual(first.map((r) => r.agent), ['lucas', 'olivia'])
  assert.match(reportLine(first[0]), /^Lucas \(.+\), on "Fix the footer": PR #9 open\.$/)
  assert.deepEqual(takeReports(), [], 'already hers')
  assert.deepEqual(recentReports().map((r) => r.agent), ['olivia', 'lucas'])
})
