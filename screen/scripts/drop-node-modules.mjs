// What a code change job runs when it ends (the /fix skill, step 6): deletes the node_modules of the worktree it made
// its change in, so finished working copies stop filling the disk (AnhTuan's Loom, 2026-10-30). It refuses a LIVE
// checkout (lib/worktrees.mjs). Another change to the same PR starts with `npm ci` there again.
// Run from anywhere: node "<hub>/screen/scripts/drop-node-modules.mjs" <worktree>
import path from 'node:path'
import { dropNodeModules } from '../lib/worktrees.mjs'

const dir = process.argv[2]
if (!dir) {
  console.error('usage: node drop-node-modules.mjs <worktree>')
  process.exit(2)
}
try {
  const dropped = dropNodeModules(path.resolve(dir))
  console.log(dropped.length ? `deleted ${dropped.join(', ')}` : 'no node_modules there')
} catch (err) {
  console.error(err.message)
  process.exit(1)
}
