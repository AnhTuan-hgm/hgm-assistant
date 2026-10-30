import { execFile } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

/**
 * Working copies stop filling the disk (AnhTuan's Loom 2026-10-30, "Why So Many Hidden Gem Folders?": 28 worktrees,
 * about 3 GB free). A /fix job drops its worktree's node_modules when it ends (dropNodeModules, run by
 * scripts/drop-node-modules.mjs), and once a day the loop removes each worktree under the HiddenGem and AI sites folders
 * whose PR is merged or closed, with nothing uncommitted and no commit GitHub lacks (tidyWorktrees), and tells Sophia
 * what went and what stayed. A LIVE checkout is never touched: only a linked worktree (its .git a file, not a folder) is
 * a candidate, and none whose folder name says LIVE.
 */
export const TIDY_ASK = 'Daily tidy of working copies'
const SKIP = new Set(['node_modules', '.git', '.next', '.netlify'])
const DS_STORE = /^\?\? (.*\/)?\.DS_Store$/ // a line of `git status --porcelain -z`

const exec = (cmd, args, cwd) =>
  new Promise((resolve, reject) =>
    execFile(cmd, args, { cwd, timeout: 120_000, maxBuffer: 10 * 1024 * 1024 }, (err, out, errOut) =>
      err ? reject(new Error(String(errOut || err.message).trim().split('\n').pop())) : resolve(out.trim()),
    ),
  )
const git = (dir, ...args) => exec('git', ['-C', dir, ...args])
const gh = (dir, ...args) => exec('gh', args, dir)

/** A linked worktree: its .git is a file pointing into the main repo's .git/worktrees. Never a main (LIVE) checkout. */
export function isWorktree(dir) {
  try {
    return /^gitdir: .*\/worktrees\//m.test(fs.readFileSync(path.join(dir, '.git'), 'utf8'))
  } catch {
    return false
  }
}

/** The linked worktrees under `roots`, up to `depth` folders down (hiddengem-media/.wt-* is two). */
// ponytail: a sync walk, once a day; under a second here. Async readdir if a root grows a deep tree.
export function findWorktrees(roots, depth = 3) {
  const found = []
  const walk = (dir, left) => {
    let entries = []
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true })
    } catch {}
    for (const e of entries) {
      if (!e.isDirectory() || SKIP.has(e.name)) continue
      const sub = path.join(dir, e.name)
      if (isWorktree(sub)) found.push(sub)
      if (left > 1) walk(sub, left - 1)
    }
  }
  for (const root of roots) walk(root, depth)
  return found
}

/** Deletes a worktree's node_modules, its own and one folder down (the hub's screen/). Refuses a LIVE checkout. */
export function dropNodeModules(dir) {
  if (!isWorktree(dir)) throw new Error(`${dir} is not a worktree of its own (a LIVE checkout?), so nothing was deleted.`)
  const subs = fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && !SKIP.has(e.name))
  const dropped = [dir, ...subs.map((e) => path.join(dir, e.name))].map((d) => path.join(d, 'node_modules')).filter((d) => fs.existsSync(d))
  for (const d of dropped) fs.rmSync(d, { recursive: true, force: true })
  return dropped
}

/**
 * Why a worktree stays (`why`), with its PR when it has one; no `why` when it can go: its PR merged or closed, nothing
 * uncommitted, and every commit it has in the PR on GitHub.
 */
async function check(dir, all, run) {
  if (/LIVE/.test(path.basename(dir))) return { why: 'a LIVE checkout' }
  // removing it would take the inner one with it, if that one is git-ignored here
  if (all.some((d) => d.startsWith(dir + path.sep))) return { why: 'another working copy inside it' }
  const branch = await run.git(dir, 'branch', '--show-current')
  if (!branch) return { why: 'no branch' }
  const changes = (await run.git(dir, 'status', '--porcelain', '-z', '--untracked-files=all')).split('\0').filter(Boolean)
  // Finder's .DS_Store files are not work. Alone, they are deleted first (tidyWorktrees): git refuses any untracked file.
  if (changes.some((c) => !DS_STORE.test(c))) return { why: 'changes not committed' }
  const [pr] = JSON.parse(await run.gh(dir, 'pr', 'list', '--head', branch, '--state', 'all', '--json', 'number,state,headRefOid', '--limit', '1'))
  if (!pr) return { why: 'no PR' }
  if (pr.state === 'OPEN') return { why: 'PR open', pr: `#${pr.number}` }
  const label = `#${pr.number} ${pr.state.toLowerCase()}`
  const head = await run.git(dir, 'rev-parse', 'HEAD')
  // a squash merge leaves the branch's commits off main, so the PR's head on GitHub is what they must be in
  const inPr = head === pr.headRefOid || (await run.git(dir, 'merge-base', '--is-ancestor', head, pr.headRefOid).then(() => true, () => false))
  return inPr ? { pr: label, junk: changes.map((c) => c.slice(3)) } : { why: 'commits GitHub does not have', pr: label }
}

/**
 * One tidy: each worktree under `roots` removed (git worktree remove, which itself refuses one with changes) or kept,
 * with why. Names are relative to their root.
 */
export async function tidyWorktrees(roots, run = { git, gh }) {
  const all = findWorktrees(roots)
  const removed = []
  const kept = []
  for (const dir of all) {
    const root = roots.find((r) => dir.startsWith(r + path.sep))
    const name = root ? path.relative(root, dir) : dir
    try {
      const { why, pr, junk } = await check(dir, all, run)
      const label = pr ? `${name} (${pr})` : name
      if (why) {
        kept.push({ name: label, why })
        continue
      }
      for (const f of junk) fs.rmSync(path.join(dir, f), { force: true })
      // from the main checkout, which stays as it is; the first worktree listed is always the main one
      const main = /^worktree (.+)$/m.exec(await run.git(dir, 'worktree', 'list', '--porcelain'))[1]
      await run.git(main, 'worktree', 'remove', dir)
      removed.push(label)
    } catch (err) {
      kept.push({ name, why: `could not tidy it (${err.message.slice(0, 80)})` })
    }
  }
  return { removed, kept }
}

/** What Sophia reads: what went, then what stayed, grouped by why. */
export function tidyReport({ removed, kept }) {
  const groups = Map.groupBy(kept, (k) => k.why)
  return [
    removed.length ? `Removed ${removed.length} working ${removed.length === 1 ? 'copy' : 'copies'} whose PR is done: ${removed.join(', ')}.` : 'Removed no working copies.',
    kept.length ? `Kept ${kept.length}:` : 'None kept.',
    ...[...groups].map(([why, ks]) => `- ${why}: ${ks.map((k) => k.name).join(', ')}`),
  ].join('\n')
}
