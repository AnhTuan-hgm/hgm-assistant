import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'asana-test-'))
after(() => fs.rmSync(root, { recursive: true, force: true }))
process.env.HUB_ROOT = root
for (const k of Object.keys(process.env)) if (k.startsWith('ASANA_')) delete process.env[k]
const { asanaToken, groupTasks, myTasks, taskDetail, torontoDay } = await import('./asana.mjs')

const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } })

test('the token comes from .env.local in the hub when the environment has none, quotes and export allowed', () => {
  assert.equal(asanaToken(), null)
  fs.writeFileSync(path.join(root, '.env.local'), '# notes\nOTHER=1\nexport ASANA_TOKEN="2/123/456:abc"\n')
  assert.equal(asanaToken(), '2/123/456:abc')
  process.env.ASANA_PAT = 'from-env'
  assert.equal(asanaToken(), 'from-env')
  delete process.env.ASANA_PAT
})

test('groupTasks sorts by Toronto day: overdue, today, upcoming soonest first, then no date', () => {
  const tasks = [
    { gid: '1', due: '2026-10-20' },
    { gid: '2', due: '2026-10-14' },
    { gid: '3', due: null },
    { gid: '4', due: '2026-10-16T03:30:00.000Z' }, // 23:30 on the 15th in Toronto
    { gid: '5', due: '2026-10-16' },
    { gid: '6', due: '2026-10-17' },
  ]
  const g = groupTasks(tasks, '2026-10-16')
  assert.deepEqual(Object.fromEntries(Object.entries(g).map(([k, v]) => [k, v.map((t) => t.gid)])), {
    overdue: ['2', '4'],
    today: ['5'],
    upcoming: ['6', '1'],
    none: ['3'],
  })
  assert.equal(torontoDay('2026-10-16T03:30:00.000Z'), '2026-10-15')
})

test('myTasks asks for open tasks in each workspace, follows pages, and sends the token only to Asana', async (t) => {
  const seen = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    seen.push({ url: String(url), auth: init.headers.authorization })
    const u = new URL(url)
    if (u.pathname === '/api/1.0/users/me') return json({ data: { name: 'AnhTuan', workspaces: [{ gid: '9', name: 'HiddenGem' }] } })
    if (!u.searchParams.get('offset'))
      return json({
        data: [{ gid: '11', name: 'Fix links', due_on: '2026-10-16', projects: [{ name: 'Parker Reserve' }], permalink_url: 'https://app.asana.com/0/1/11' }],
        next_page: { offset: 'o2' },
      })
    return json({ data: [{ gid: '12', name: '', due_at: '2026-10-17T15:00:00.000Z', projects: [] }] })
  })
  const tasks = await myTasks()
  assert.deepEqual(
    tasks.map((x) => [x.gid, x.name, x.timed, x.projects]),
    [
      ['11', 'Fix links', false, ['Parker Reserve']],
      ['12', 'Untitled task', true, []],
    ],
  )
  assert.ok(seen.every((s) => s.url.startsWith('https://app.asana.com/api/1.0/') && s.auth === 'Bearer 2/123/456:abc'))
  assert.ok(seen.some((s) => s.url.includes('completed_since=now') && s.url.includes('workspace=9')))
})

test('taskDetail keeps only comments and refuses an id that is not a number', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (String(url).includes('/stories'))
      return json({
        data: [
          { type: 'system', text: 'moved' },
          { type: 'comment', text: 'Done?', created_by: { name: 'Gillian' }, created_at: '2026-10-16T14:00:00Z' },
        ],
      })
    return json({ data: { name: 'Fix links', notes: 'Booking URLs', due_on: '2026-10-16', projects: [{ name: 'Parker Reserve' }], permalink_url: 'u' } })
  })
  const d = await taskDetail('11')
  assert.deepEqual(d.comments, [{ who: 'Gillian', text: 'Done?', time: '2026-10-16T14:00:00Z' }])
  assert.equal(d.notes, 'Booking URLs')
  await assert.rejects(taskDetail('../x'), /not an Asana task id/)
})

test('a 401 says the token was not accepted', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => json({ errors: [{ message: 'Not Authorized' }] }, 401))
  await assert.rejects(myTasks(), /did not accept the token \(401\)/)
})
