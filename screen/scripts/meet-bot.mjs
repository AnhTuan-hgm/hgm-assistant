// An agent joins a Google Meet and listens (lib/meet-bot.mjs starts it; AnhTuan in Olivia's chat, 2026-11-13).
//   node scripts/meet-bot.mjs <meet.google.com link> <name>
// His installed Chrome on a fresh profile that never signed in to Google (never ~/.hgm-screen/browser-state.json, so it
// never acts as him), headless unless settings.json meetBot.headed is true (then its window sits off-screen). It joins
// as the guest <name> with no camera or microphone at all, asks to join and waits up to 10 minutes to be let in, turns
// on Meet's captions and prints each finished caption line as JSON {t, speaker, text}. Status lines are JSON
// {status, why}: joining, waiting, in call, and last ended or error, as it exits: when the call ends, it is removed,
// everyone else has gone, on SIGTERM, or when Meet refuses it (why quotes Meet). It never speaks or writes in the call.
import { chromium } from 'playwright-core'
import { meetLink, takeLines } from '../lib/meet-bot.mjs'
import { MEET_HEADED } from '../lib/settings.mjs'

const say = (o) => process.stdout.write(`${JSON.stringify(o)}\n`)
const [url, name] = process.argv.slice(2)
const link = meetLink(url)
if (!link || !name) {
  say({ status: 'error', why: 'usage: node scripts/meet-bot.mjs <meet.google.com link> <name>' })
  process.exit(2)
}

const LET_IN_MS = 10 * 60_000
const ALONE_MS = 2 * 60_000
// Meet's words when it will not take the bot; the line goes out as why
const REFUSED = /you can.t join this (?:video )?call|denied your request|declined your request|no one responded to your request|browser (?:isn.t|is not|version is no longer) supported|check your meeting code|invalid video call name/i

let browser
let page
let inCall = false
let done = false
let turns = []
const memory = { said: [], last: '', at: 0 }

const print = (lines) => lines.forEach((l) => say({ t: new Date().toISOString(), ...l }))

/** Says why it stops, leaves the call if in one, closes Chrome and exits. Once. */
async function quit(status, why) {
  if (done) return
  done = true
  if (inCall) {
    print(takeLines(turns, memory, Date.now(), true))
    await page.getByRole('button', { name: /leave call/i }).first().click({ timeout: 3000 }).catch(() => {})
  }
  say({ status, why })
  await browser?.close().catch(() => {})
  process.exit(status === 'error' ? 1 : 0)
}
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => void quit('ended', 'told to leave'))
// the screen that started it is gone (this bot is an orphan): leave too
setInterval(() => process.ppid === 1 && void quit('ended', 'the screen stopped'), 5000).unref()

const visible = (locator) => locator.first().isVisible().catch(() => false)
const pageText = () => page.evaluate(() => document.body.innerText).catch(() => '')

/** Meet's own words when it refuses the bot, '' while it has not. */
async function refusal() {
  const lines = (await pageText()).split('\n').map((l) => l.trim())
  const said = new Set(lines.filter((l) => REFUSED.test(l) || /^no one can join a meeting/i.test(l)))
  return [...said].some((l) => REFUSED.test(l)) ? `Meet says: ${[...said].join('. ')}` : ''
}

/**
 * In the page: Meet's captions as [{ speaker, text }], oldest first. A speaker's turn is the largest box around one face
 * (an img) in the Captions region; its first line is the name, the rest what they said.
 */
function readCaptions() {
  const region = document.querySelector('[role="region"][aria-label*="caption" i]')
  if (!region) return []
  const boxes = new Set()
  for (const face of region.querySelectorAll('img')) {
    let box = face
    while (box.parentElement && box.parentElement !== region && box.parentElement.querySelectorAll('img').length === 1) box = box.parentElement
    boxes.add(box)
  }
  return [...boxes].flatMap((box) => {
    const [speaker, ...words] = box.innerText.split('\n').map((s) => s.trim()).filter(Boolean)
    return speaker && words.length ? [{ speaker, text: words.join(' ') }] : []
  })
}

async function main() {
  say({ status: 'joining', why: 'opening Meet' })
  browser = await chromium.launch({
    channel: 'chrome',
    headless: !MEET_HEADED,
    chromiumSandbox: true,
    // Playwright mutes only a headless Chrome; a headed one would play the call on his speakers
    args: ['--mute-audio', ...(MEET_HEADED ? ['--window-position=-2400,-2400'] : [])],
  })
  const context = await browser.newContext({ locale: 'en-US', viewport: { width: 1280, height: 800 } })
  // no camera or microphone, whatever Meet asks for: the bot can never be seen or heard
  await context.addInitScript(() => {
    if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no camera or microphone', 'NotAllowedError'))
  })
  page = await context.newPage()
  await page.goto(link, { waitUntil: 'domcontentloaded', timeout: 60_000 })

  // Meet's name screen, past its camera and microphone question
  const nameField = page.getByRole('textbox', { name: /your name/i })
  const noMedia = page.getByRole('button', { name: /continue without microphone and camera/i })
  const named = Date.now() + 60_000
  while (!(await visible(nameField))) {
    if (await visible(noMedia)) await noMedia.first().click().catch(() => {})
    const refused = await refusal()
    if (refused) return quit('error', refused)
    if (Date.now() > named) return quit('error', `Meet showed no name screen. It shows: ${(await pageText()).replace(/\s+/g, ' ').slice(0, 200)}`)
    await page.waitForTimeout(1000)
  }
  await nameField.first().fill(name)
  await page.getByRole('button', { name: /ask to join|join now/i }).first().click({ timeout: 15_000 })
  say({ status: 'waiting', why: 'asked to join; someone in the call has to let me in within 10 minutes' })

  const leave = page.getByRole('button', { name: /leave call/i })
  const letIn = Date.now() + LET_IN_MS
  while (!(await visible(leave))) {
    const refused = await refusal()
    if (refused) return quit('error', refused)
    if (Date.now() > letIn) return quit('error', 'nobody let me in within 10 minutes')
    await page.waitForTimeout(1000)
  }
  inCall = true

  await page.getByRole('button', { name: /turn on captions/i }).first().click({ timeout: 30_000 }).catch(() => page.keyboard.press('c'))
  const captions = await page.getByRole('button', { name: /turn off captions/i }).first().waitFor({ timeout: 10_000 }).then(() => true, () => false)
  if (!captions) return quit('error', "in the call, but Meet's captions would not turn on, so I could not listen")
  say({ status: 'in call', why: "listening through Meet's captions" })

  let gone = 0
  let others = false
  let alone = 0
  while (!done) {
    // no Leave call button for 3 reads in a row: the call is over for the bot
    if (await visible(leave)) gone = 0
    else if (++gone >= 3) return quit('ended', /removed/i.test(await pageText()) ? 'removed from the call' : 'the call ended')
    turns = await page.evaluate(readCaptions).catch(() => [])
    print(takeLines(turns, memory))
    // everyone else gone for 2 minutes, once Meet has shown anyone else's tile at all (data-participant-id)
    const people = await page.evaluate(() => new Set([...document.querySelectorAll('[data-participant-id]')].map((e) => e.getAttribute('data-participant-id'))).size).catch(() => 0)
    if (people > 1) {
      others = true
      alone = 0
    } else if (others) {
      alone ||= Date.now()
      if (Date.now() - alone > ALONE_MS) return quit('ended', 'everyone else left')
    }
    await page.waitForTimeout(1000)
  }
}

main().catch((err) => quit('error', String(err?.message ?? err).split('\n')[0]))
