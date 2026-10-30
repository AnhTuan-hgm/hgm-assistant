import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { dropNodeModules, findWorktrees, tidyReport, tidyWorktrees } from './worktrees.mjs'

// A real repo in a scratch folder, its worktrees beside it and inside it as on this Mac; GitHub's answers are faked.
const root = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-tidy-')))
after(() => fs.rmSync(root, { recursive: true, force: true }))
const env = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' }
const git = (dir, ...args) => execFileSync('git', ['-C', dir, '-c', 'commit.gpgsign=false', ...args], { env, encoding: 'utf8', stdio: 'pipe' }).trim()
const at = (...p) => path.join(root, ...p)
const write = (file, text = 'x') => (fs.mkdirSync(path.dirname(file), { recursive: true }), fs.writeFileSync(file, text))
const commit = (dir, file) => (write(path.join(dir, file)), git(dir, 'add', '.'), git(dir, 'commit', '-qm', file), git(dir, 'rev-parse', 'HEAD'))

const prs = {} // branch: what `gh pr list --head <branch>` answers
const run = {
  git: async (dir, ...args) => git(dir, ...args),
  gh: async (dir, ...args) => JSON.stringify(prs[args[args.indexOf('--head') + 1]] ?? []),
}

test('a worktree goes once its PR is merged or closed and nothing of it is only here; a LIVE checkout never', async () => {
  fs.mkdirSync(at('site'))
  git(at('site'), 'init', '-qb', 'main')
  write(at('site', '.gitignore'), 'node_modules\n.wt-*\n')
  commit(at('site'), 'README')
  const add = (dir, branch) => git(at('site'), 'worktree', 'add', '-q', ...(branch ? ['-b', branch] : ['--detach']), dir)

  add(at('site-wt-merged'), 'fix/merged')
  prs['fix/merged'] = [{ number: 1, state: 'MERGED', headRefOid: commit(at('site-wt-merged'), 'a') }]
  write(at('site-wt-merged', 'node_modules', 'pkg', 'index.js')) // ignored: no reason to keep it

  add(at('site-wt-dirty'), 'fix/dirty')
  prs['fix/dirty'] = [{ number: 2, state: 'MERGED', headRefOid: commit(at('site-wt-dirty'), 'b') }]
  write(at('site-wt-dirty', 'notes.txt'))
  write(at('site-wt-dirty', '.DS_Store'))

  add(at('site-wt-finder'), 'fix/finder') // only Finder's files untracked: not work
  prs['fix/finder'] = [{ number: 8, state: 'MERGED', headRefOid: commit(at('site-wt-finder'), 'f') }]
  write(at('site-wt-finder', '.DS_Store'))
  write(at('site-wt-finder', 'new folder', '.DS_Store'))

  add(at('site-wt-open'), 'fix/open')
  prs['fix/open'] = [{ number: 3, state: 'OPEN', headRefOid: commit(at('site-wt-open'), 'c') }]

  add(at('site-wt-ahead'), 'fix/ahead')
  prs['fix/ahead'] = [{ number: 4, state: 'MERGED', headRefOid: commit(at('site-wt-ahead'), 'd') }]
  commit(at('site-wt-ahead'), 'd2') // made after the merge, on no PR

  add(at('site-wt-behind'), 'fix/behind') // the PR got one more commit from elsewhere, then closed
  commit(at('site-wt-behind'), 'e')
  git(at('site-wt-behind'), 'switch', '-qc', 'elsewhere')
  prs['fix/behind'] = [{ number: 5, state: 'CLOSED', headRefOid: commit(at('site-wt-behind'), 'e2') }]
  git(at('site-wt-behind'), 'switch', '-q', 'fix/behind')

  add(at('site-wt-none'), 'fix/none')
  add(at('site LIVE'), 'fix/live')
  prs['fix/live'] = [{ number: 6, state: 'MERGED', headRefOid: git(at('site LIVE'), 'rev-parse', 'HEAD') }]
  add(at('site', '.wt-detached'))
  add(at('site-wt-outer'), 'fix/outer')
  prs['fix/outer'] = [{ number: 7, state: 'MERGED', headRefOid: git(at('site-wt-outer'), 'rev-parse', 'HEAD') }]
  add(at('site-wt-outer', '.wt-inner'), 'fix/inner') // git-ignored there (.wt-*), as in hiddengem-media

  const names = (dirs) => dirs.map((d) => path.relative(root, d)).sort()
  assert.deepEqual(names(findWorktrees([root])), [
    'site LIVE', 'site-wt-ahead', 'site-wt-behind', 'site-wt-dirty', 'site-wt-finder', 'site-wt-merged', 'site-wt-none',
    'site-wt-open', 'site-wt-outer', 'site-wt-outer/.wt-inner', 'site/.wt-detached',
  ]) // never the main checkout

  // A job that ends drops its node_modules, its own and the screen/ kind; never a main checkout's.
  write(at('site-wt-open', 'node_modules', 'a.js'))
  write(at('site-wt-open', 'screen', 'node_modules', 'b.js'))
  write(at('site', 'node_modules', 'live.js'))
  assert.equal(dropNodeModules(at('site-wt-open')).length, 2)
  assert.ok(!fs.existsSync(at('site-wt-open', 'node_modules')) && !fs.existsSync(at('site-wt-open', 'screen', 'node_modules')))
  assert.ok(fs.existsSync(at('site-wt-open', 'screen')))
  assert.throws(() => dropNodeModules(at('site')), /LIVE checkout/)
  assert.ok(fs.existsSync(at('site', 'node_modules', 'live.js')))

  const result = await tidyWorktrees([root], run)
  assert.deepEqual(result.removed.sort(), ['site-wt-behind (#5 closed)', 'site-wt-finder (#8 merged)', 'site-wt-merged (#1 merged)'])
  assert.ok(!fs.existsSync(at('site-wt-merged')) && !fs.existsSync(at('site-wt-behind')) && !fs.existsSync(at('site-wt-finder')))
  assert.deepEqual(Object.fromEntries(result.kept.map((k) => [k.name, k.why])), {
    'site LIVE': 'a LIVE checkout',
    'site-wt-ahead (#4 merged)': 'commits GitHub does not have',
    'site-wt-dirty': 'changes not committed',
    'site-wt-none': 'no PR',
    'site-wt-open (#3)': 'PR open',
    'site-wt-outer': 'another working copy inside it',
    'site-wt-outer/.wt-inner': 'no PR',
    'site/.wt-detached': 'no branch',
  })
  assert.equal(git(at('site'), 'branch', '--show-current'), 'main') // the main checkout as it was
  assert.ok(fs.existsSync(at('site', 'README')) && fs.existsSync(at('site', 'node_modules', 'live.js')))

  const said = tidyReport(result)
  assert.match(said, /^Removed 3 working copies whose PR is done: /)
  assert.match(said, /\nKept 8:\n/)
  assert.ok(said.split('\n').some((l) => l.startsWith('- no PR: ') && l.includes('site-wt-none') && l.includes('site-wt-outer/.wt-inner')))
  assert.equal(tidyReport({ removed: [], kept: [] }), 'Removed no working copies.\nNone kept.')
})
