import assert from 'node:assert/strict'
import test from 'node:test'
import { commandRefusal, runCommand, tailOf } from './command.mjs'
import { extractProposal } from './proposal.mjs'

const HOME = '/Users/x'
const HUB = '/Users/x/Documents/Me/Tuan Anh'
const WT = `${HUB}/.claude/worktrees/run-command-card`
const opts = { hub: HUB, home: HOME }
const card = (command, folder = WT, why = 'to check the change') => ({ kind: 'command', folder, command, why })

const block = (folder, body) => `Ready.\n\`\`\`run-command\n${folder}\n${body}\n\`\`\``

test('a run-command block becomes a command card: the folder is the whole head line, the first body line the command, the rest why', () => {
  const { draft } = extractProposal(block(WT, 'npm test\nthe tests for the change'))
  assert.deepEqual(draft, { kind: 'command', folder: WT, command: 'npm test', why: 'the tests for the change' })
  const spaced = extractProposal(block(`${HUB}/.claude/worktrees/a b`, 'ls\nlist'))
  assert.equal(spaced.draft.folder, `${HUB}/.claude/worktrees/a b`)
})

test('a run-command block with a relative folder, no command or no why is no card', () => {
  assert.equal(extractProposal(block('screen', 'npm test\nwhy')).draft, null)
  assert.equal(extractProposal(block(WT, 'npm test')).draft, null)
  assert.equal(extractProposal(block(WT, '')).draft, null)
})

test('commandRefusal: a plain command in a worktree runs', () => {
  for (const c of ['npm test', 'git status --short', 'npm ci && npm run build', 'git -C "/x" log -3', 'lsof -i :3456']) {
    assert.equal(commandRefusal(card(c), opts), '', c)
  }
})

test('commandRefusal: merge, reset, clean, rm -rf, sudo, .env, port 2222 are refused', () => {
  assert.match(commandRefusal(card('gh pr merge 12 --squash'), opts), /merges, resets or cleans/)
  assert.match(commandRefusal(card('git reset --hard'), opts), /merges, resets or cleans/)
  assert.match(commandRefusal(card('git clean -fd'), opts), /merges, resets or cleans/)
  assert.match(commandRefusal(card('rm -rf node_modules'), opts), /rm with -r or -f/)
  assert.match(commandRefusal(card('rm -fr build'), opts), /rm with -r or -f/)
  assert.match(commandRefusal(card('sudo launchctl list'), opts), /sudo/)
  assert.match(commandRefusal(card('cat .env.local'), opts), /\.env file/)
  assert.match(commandRefusal(card('cat ./.env'), opts), /\.env file/)
  assert.match(commandRefusal(card('next dev -p 2222'), opts), /2222/)
  assert.match(commandRefusal(card('curl localhost:2222'), opts), /2222/)
})

test('commandRefusal: a push to main, the live hub checkout and a folder outside home are refused', () => {
  assert.match(commandRefusal(card('git push origin HEAD:main'), opts), /pushes to main/)
  assert.match(commandRefusal(card('git push origin main'), opts), /pushes to main/)
  assert.match(commandRefusal(card('npm test', HUB), opts), /live hub checkout/)
  assert.match(commandRefusal(card(`cd "${HUB}" && npm test`, WT), opts), /live hub checkout/)
  assert.match(commandRefusal(card('ls', `${HUB}/screen`), opts), /live hub checkout/)
  assert.match(commandRefusal(card('ls', '/tmp/elsewhere'), opts), /outside your home folder/)
  assert.equal(commandRefusal(card(`git -C "${WT}" status`, WT), opts), '')
})

test('commandRefusal: anything that names a booking or money flow is refused, folder and why included', () => {
  assert.match(commandRefusal(card('node scripts/stripe-sync.mjs'), opts), /Leshan/)
  assert.match(commandRefusal(card('npm test', WT, 'to fix the checkout page')), /Leshan/)
  assert.match(commandRefusal(card('npm test', `${HOME}/Documents/bookings-site`), opts), /Leshan/)
})

test('runCommand runs the command once in its folder and keeps the output tail, with exit code', async () => {
  const calls = []
  const run = async (command, folder) => {
    calls.push([command, folder])
    return { code: 2, out: 'line one\nline two\n', errOut: 'boom\n', killed: false }
  }
  const got = await runCommand(card('npm test'), { run, opts })
  assert.deepEqual(calls, [['npm test', WT]])
  assert.equal(got.ok, false)
  assert.equal(got.said, 'Exit 2.')
  assert.equal(got.tail, 'line one\nline two\nboom')
})

test('runCommand refuses before it runs, and a push from a folder on main never runs', async () => {
  let ran = false
  const run = async () => {
    ran = true
    return { code: 0, out: '', errOut: '', killed: false }
  }
  await assert.rejects(runCommand(card('rm -rf build'), { run, opts }), /rm with -r or -f/)
  await assert.rejects(runCommand(card('git push -u origin fix/x'), { run, branch: async () => 'main', opts }), /on main/)
  assert.equal(ran, false)
  const ok = await runCommand(card('git push -u origin fix/x'), { run, branch: async () => 'fix/x', opts })
  assert.equal(ok.ok, true)
})

test('tailOf keeps only the last 30 lines and at most 2000 characters', () => {
  const out = Array.from({ length: 50 }, (_, i) => `row ${i}`).join('\n')
  const lines = tailOf(out).split('\n')
  assert.equal(lines.length, 30)
  assert.equal(lines.at(-1), 'row 49')
  assert.ok(tailOf('x'.repeat(5000)).length <= 2000)
})
