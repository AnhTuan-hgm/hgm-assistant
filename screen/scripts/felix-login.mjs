// Signs Felix's browser in where AnhTuan signs it in, since Felix never types a password (AnhTuan in Olivia's chat,
// 2026-12-01). Run it in Terminal, in the hub folder:
//   node screen/scripts/felix-login.mjs [the site's wp-admin URL]
// His installed Chrome opens on a fresh profile, never his own, with the sign-ins already saved for Felix
// (lib/brain.mjs felixState). He signs in to each WordPress admin Felix needs, then closes the window: they are saved
// there (0600, outside git) for Felix's next turn, and again after every page load, so quitting Chrome loses nothing.
// Like Felix's own browser it blocks Kyle's origins (lib/brain.mjs FELIX_BLOCKED), so his Google account, Claude and
// 1Password never land in that file.
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'
import { FELIX_BLOCKED, felixState } from '../lib/brain.mjs'

// each origin as Playwright MCP routes it (its originOrHostGlob, @playwright/mcp 0.0.86), so both block the same
const globOf = (o) => (/^https?:\/\/[^/:]+:\*$/.test(o) ? `${o}/**` : URL.canParse(o) && new URL(o).origin !== 'null' ? `${new URL(o).origin}/**` : `*://${o}/**`)

const arg = process.argv[2] ?? ''
const url = !arg ? 'about:blank' : /^https?:\/\//i.test(arg) ? arg : `https://${arg}`
const file = felixState()
fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 })

const browser = await chromium.launch({ channel: 'chrome', headless: false })
const context = await browser.newContext({ viewport: null, ...(fs.existsSync(file) && { storageState: file }) })
for (const o of FELIX_BLOCKED.split(';')) await context.route(globOf(o), (route) => route.abort('blockedbyclient'))

/** His sign-ins as they are now, written whole: a temp file at 0600, then renamed over the old one. */
async function save() {
  const state = await context.storageState()
  const tmp = `${file}.tmp`
  fs.writeFileSync(tmp, JSON.stringify(state), { mode: 0o600 })
  fs.chmodSync(tmp, 0o600) // a temp file left from before keeps its own mode
  fs.renameSync(tmp, file)
}
let ending = null // once: the last window closing and Ctrl+C both end it
const done = () =>
  (ending ??= save()
    .then(() => console.log(`Saved Felix's sign-ins to ${file}.`))
    .catch((err) => console.error(`Could not save Felix's sign-ins: ${err.message}`))
    .finally(() => browser.close()))

context.on('page', (page) => {
  page.on('load', () => save().catch(() => {}))
  page.on('close', () => context.pages().length || done())
})
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => done().finally(() => process.exit(0)))

console.log('Sign in to each WordPress admin Felix needs in this Chrome window, then close it. Google account, Claude and 1Password pages are blocked here.')
await (await context.newPage()).goto(url).catch((err) => console.error(err.message))
