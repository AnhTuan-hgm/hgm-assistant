import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'asana-test-'))
after(() => fs.rmSync(root, { recursive: true, force: true }))
process.env.HUB_ROOT = root
for (const k of Object.keys(process.env)) if (k.startsWith('ASANA_')) delete process.env[k]
const { addComment, asanaToken, createTask, groupTasks, myTasks, taskDetail, torontoDay, updateTask } = await import('./asana.mjs')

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
        data: [
          {
            gid: '11',
            name: 'Fix links',
            due_on: '2026-10-16',
            projects: [{ name: 'Parker Reserve' }],
            permalink_url: 'https://app.asana.com/0/1/11',
            custom_fields: [{ name: 'Status', display_value: 'On track' }, { name: 'Priority', display_value: '#2' }],
          },
        ],
        next_page: { offset: 'o2' },
      })
    return json({ data: [{ gid: '12', name: '', due_at: '2026-10-17T15:00:00.000Z', projects: [], custom_fields: [{ name: 'Priority', display_value: null }] }] })
  })
  const tasks = await myTasks()
  assert.deepEqual(
    tasks.map((x) => [x.gid, x.name, x.timed, x.projects, x.priority]),
    [
      ['11', 'Fix links', false, ['Parker Reserve'], '#2'],
      ['12', 'Untitled task', true, [], null],
    ],
  )
  assert.ok(seen.every((s) => s.url.startsWith('https://app.asana.com/api/1.0/') && s.auth === 'Bearer 2/123/456:abc'))
  assert.ok(seen.some((s) => s.url.includes('completed_since=now') && s.url.includes('workspace=9')))
})

test('taskDetail keeps only comments and refuses an id that is not a number', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (String(url).includes('/subtasks')) return json({ data: [{ gid: '21', name: 'Check mobile', completed: true }] })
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
  assert.deepEqual(d.subtasks, [{ gid: '21', name: 'Check mobile', completed: true, due: null }])
  await assert.rejects(taskDetail('../x'), /not an Asana task id/)
})

test('a 401 says the token was not accepted', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => json({ errors: [{ message: 'Not Authorized' }] }, 401))
  await assert.rejects(myTasks(), /did not accept the token \(401\)/)
})

test('changes go to Asana as his taps say, and only well-formed ones', async (t) => {
  const seen = []
  t.mock.method(globalThis, 'fetch', async (url, init = {}) => {
    const u = new URL(url)
    seen.push({ path: u.pathname, method: init.method ?? 'GET', data: init.body ? JSON.parse(init.body).data : null })
    if (u.pathname === '/api/1.0/users/me') return json({ data: { workspaces: [{ gid: '9' }] } })
    if (u.pathname.endsWith('/stories')) return json({ data: { text: 'On it', created_by: { name: 'AnhTuan' }, created_at: 't' } })
    if (u.pathname === '/api/1.0/tasks') return json({ data: { gid: '77' } })
    return json({ data: { completed: true, due_on: null, due_at: null } })
  })
  assert.deepEqual(await updateTask('11', { completed: true }), { gid: '11', completed: true, due: null, timed: false })
  await updateTask('11', { due: null })
  await updateTask('11', { due: '2026-10-20' })
  await assert.rejects(updateTask('11', { due: 'tomorrow' }), /nothing to change/)
  await assert.rejects(updateTask('../x', { completed: true }), /not an Asana task id/)
  assert.deepEqual(await addComment('11', '  On it '), { who: 'AnhTuan', text: 'On it', time: 't' })
  await assert.rejects(addComment('11', '   '), /1 to 10,000/)
  assert.equal(await createTask(' Call  Gillian ', '2026-10-17'), '77')
  await assert.rejects(createTask(''), /1 to 500/)
  assert.deepEqual(
    seen.filter((x) => x.method !== 'GET').map((x) => [x.method, x.path, x.data]),
    [
      ['PUT', '/api/1.0/tasks/11', { completed: true }],
      ['PUT', '/api/1.0/tasks/11', { due_on: null }],
      ['PUT', '/api/1.0/tasks/11', { due_on: '2026-10-20' }],
      ['POST', '/api/1.0/tasks/11/stories', { text: 'On it' }],
      ['POST', '/api/1.0/tasks', { name: 'Call Gillian', assignee: 'me', workspace: '9', due_on: '2026-10-17' }],
    ],
  )
  assert.ok(!seen.some((x) => x.method === 'DELETE'))
})
