import { execFile } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
import { HUB_ROOT } from './brain.mjs'
import { MONEY_LINE, MONEY_PATH } from './push.mjs'

/**
 * Run command cards (AnhTuan, 2026-11-03: "a run-command card any agent can put up"): one shell command an agent names with
 * the folder it runs in and why. His Agree runs it once on the server in that folder (app/api/run-command), and the card
 * shows the tail of its output; Not agree tells the agent no (app/api/card-cancel). Refused on Agree too, and so refused
 * here, both when the card is made (the card shows why, with no Agree) and again before it runs: a git push from main, a
 * merge, reset or clean, gh pr merge, rm -rf, sudo, a read of a .env file, port 2222 or the live hub checkout, and anything
 * that names a booking or money flow (the same words as Push live and Run step cards, lib/push.mjs and lib/steps.mjs).
 * Each run is logged on the Team channel by the route, like a Run step.
 */
export const COMMAND_TIMEOUT = 5 * 60_000
const TAIL_LINES = 30
const TAIL_CHARS = 2000
// ponytail: words, not a parser. A command that builds one of these words (say `m""erge`) gets through; the live checkout
// is also named by a relative path (`cd ../..`) only by luck. A stricter sandbox is the upgrade if this ever matters.
const WORDS = [
  [/\b(merge|reset|clean)\b/i, 'It merges, resets or cleans something, which a command card never does.'],
  [/\brm\s+(?:-\w*[rRfF]\w*|--recursive|--force)/, 'It is an rm with -r or -f, which a command card never runs.'],
  [/\bsudo\b/, 'It runs with sudo, which a command card never does.'],
  [/(?:^|[\s/'"=<>])\.env(?![\w-])/, 'It reads a .env file, which a command card never does.'],
  [/\b2222\b/, 'It names port 2222, the live screen, which a command card never touches.'],
]
const PUSH_MAIN = /\bgit\b.*\bpush\b.*\b(main|master)\b/i
const ESC = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** The live hub checkout (HUB_ROOT), but not a worktree under it: those are where the work happens. */
const inLive = (p, hub) => p === hub || (p.startsWith(hub + path.sep) && !p.startsWith(path.join(hub, '.claude', 'worktrees') + path.sep))

/**
 * Why this card may not run, or '' (pure: the folder's branch is checked in runCommand). `hub` and `home` are the live
 * checkout and his home folder; passed in by tests.
 */
export function commandRefusal(c, { hub = HUB_ROOT, home = os.homedir() } = {}) {
  const folder = String(c.folder ?? '')
  const command = String(c.command ?? '')
  const money = [folder, command, c.why ?? ''].join('\n')
  const hit = money.match(MONEY_LINE) ?? money.match(MONEY_PATH)
  if (hit) return `It names a booking or money flow ("${hit[0]}"), so it goes to Leshan, not run from here.`
  if (!path.isAbsolute(folder) || !folder.startsWith(home + path.sep)) return 'It runs in a folder outside your home folder, which a command card never does.'
  if (inLive(path.resolve(folder), hub)) return 'It runs in the live hub checkout, which a command card never touches. Use a worktree.'
  if (new RegExp(`${ESC(hub)}(?!${ESC(path.sep)}\\.claude${ESC(path.sep)}worktrees)`).test(command)) return 'It names the live hub checkout, which a command card never touches. Use a worktree.'
  if (PUSH_MAIN.test(command)) return 'It pushes to main, which a command card never does.'
  for (const [re, why] of WORDS) if (re.test(command)) return why
  return ''
}

const branchOf = (folder) =>
  new Promise((resolve) =>
    execFile('git', ['-C', folder, 'branch', '--show-current'], { timeout: 30_000 }, (err, out) => resolve(err ? '' : String(out).trim())),
  )

/** The command run once in folder, by the shell: { code, out, errOut, killed }. */
export const shell = (command, folder) =>
  new Promise((resolve) =>
    execFile('/bin/sh', ['-c', command], { cwd: folder, timeout: COMMAND_TIMEOUT, maxBuffer: 4 * 1024 * 1024 }, (err, out, errOut) =>
      resolve({
        code: err ? (typeof err.code === 'number' ? err.code : 1) : 0,
        out: String(out ?? ''),
        errOut: String(errOut ?? ''),
        killed: Boolean(err?.killed),
      }),
    ),
  )

/** The last lines of the output, stdout then stderr, cut to TAIL_CHARS: what the card and the agent see. */
export function tailOf(out = '', errOut = '') {
  const text = [out.trimEnd(), errOut.trimEnd()].filter(Boolean).join('\n')
  return text.split('\n').slice(-TAIL_LINES).join('\n').slice(-TAIL_CHARS)
}

/**
 * Carry out one card he agreed to: { ok, code, said, tail }. One the screen may not run throws (commandRefusal). A git push
 * is refused too when the folder is on main or master, since a bare push then goes to main.
 */
export async function runCommand(c, { run = shell, branch = branchOf, opts } = {}) {
  const why = commandRefusal(c, opts)
  if (why) throw new Error(why)
  if (/\bgit\b/.test(c.command) && /\bpush\b/.test(c.command)) {
    const on = await branch(c.folder)
    if (on === 'main' || on === 'master') throw new Error('The folder is on main, so a push from it would go to main; a command card never does that.')
  }
  const { code, out, errOut, killed } = await run(c.command, c.folder)
  const said = `${killed ? `Stopped after ${COMMAND_TIMEOUT / 60_000} min` : `Exit ${code}`}.`
  return { ok: !killed && code === 0, code, said, tail: tailOf(out, errOut) }
}
