// A screen a code change job can look at its change in (the /fix skill, step 4), never the live one: next dev on a free
// port (the live screen has 2222), HOME in a scratch folder so nothing it does reads or writes ~/.hgm-screen, and
// LOOP=off so it runs no daily loop, team work or Emma check. lib/guard.mjs answers only :2222, so its API refuses
// every call and the pages show without data. Run from anywhere: node <worktree>/screen/scripts/check-server.mjs
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'

const screen = path.resolve(import.meta.dirname, '..')
const port = await new Promise((resolve) => {
  const probe = net.createServer().listen(0, '127.0.0.1', () => {
    const { port } = probe.address()
    probe.close(() => resolve(port))
  })
})
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-screen-check-'))
// Only what next needs: nothing the live server put in its environment (its .env.local, the Asana token) comes along.
const env = { PATH: process.env.PATH, TMPDIR: os.tmpdir(), HOME: home, LOOP: 'off' }
const next = spawn(path.join(screen, 'node_modules/.bin/next'), ['dev', '-p', String(port), '-H', '127.0.0.1'], { cwd: screen, env, stdio: 'inherit' })
console.log(`check screen: http://127.0.0.1:${port} (stop it: kill ${process.pid})`)
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => next.kill(sig))
next.on('exit', (code) => {
  fs.rmSync(home, { recursive: true, force: true })
  process.exit(code ?? 0)
})
