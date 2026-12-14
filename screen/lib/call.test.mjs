import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-call-'))
process.env.HOME = dir
const bin = path.join(dir, 'claude')
process.env.CLAUDE_BIN = bin
fs.writeFileSync(bin, `#!/usr/bin/env node
const out = (o) => process.stdout.write(JSON.stringify(o) + '\\n')
const delta = (text) => out({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text } } })
if (process.argv.includes('json')) {
const ask = process.argv[process.argv.indexOf('-p') + 1].split('fresh sources:\\n').at(-1) // this request, not the call so far
setTimeout(() => { out({ result: 'Fresh lookup answer.' }); process.exit() }, ask.includes('slow') ? 6500 : ask.includes('mid') ? 450 : 30)
} else {
let chain = Promise.resolve(), buf = ''
process.stdin.on('data', (c) => { buf += c; const ls = buf.split('\\n'); buf = ls.pop()
for (const l of ls) { const raw = JSON.parse(l).message.content[0].text, t = raw.split('Current spoken request:\\n').at(-1)
chain = chain.then(() => new Promise((done) => {
if (t === 'complex') { delta('CHAT\\n'); out({ type: 'result', result: '' }); done(); return }
if (t.startsWith('lookup')) { delta('LOOK'); delta('UP\\n'); out({ type: 'result', result: '' }); done(); return }
if (t === 'malformed') { delta(' A'); delta(' greeting,'); delta(' no route'); out({ type: 'result', result: '' }); done(); return }
if (t === 'empty') { out({ type: 'result', result: '' }); done(); return }
if (t === 'echo') { delta('ANSWER\\n' + raw); out({ type: 'result', result: '' }); done(); return }
delta('ANS'); delta('WER\\nA:' + t + ' ')
setTimeout(() => { delta('B:' + t); out({ type: 'result', result: '' }); done() }, 120)
})) }
})
}
`, { mode: 0o755 })
const { AGENTS } = await import('./agents.mjs')
const { canCall, endCall, onCall, sayOnCall, startCall, interruptCall, deferCall, callArgs, LOOKUP_MS, STILL_MS } = await import('./call.mjs')
const { getChat } = await import('./chats.mjs')
const { createGroup, listGroups } = await import('./groups.mjs')
const { callNote } = await import('./call-history.mjs')
const { brainForChat, closeChatBrains, brainArgs, callLookupArgs } = await import('./brain.mjs')
const read = async (stream) => { let text = ''; for await (const c of stream) text += Buffer.from(c).toString(); return text }
const deferred = []
const opts = { defer: (...args) => { deferred.push(args); return crypto.randomUUID() } }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
test.after(() => { endCall(); fs.rmSync(dir, { recursive: true, force: true }) })
test('warm replies stream without routing words; talk-over never leaks into the next reply', async () => {
  for (const agent of AGENTS) assert.equal(canCall(agent.id), true, agent.name)
  assert.equal(canCall('nobody'), false)
  assert.throws(() => sayOnCall('nobody', 'hi', bin))
  assert.equal(await read(sayOnCall('lucas', 'one', bin)), 'A:one B:one')
  const reader = sayOnCall('lucas', 'two', bin).getReader()
  assert.equal(Buffer.from((await reader.read()).value).toString(), 'A:two ')
  const second = read(sayOnCall('lucas', 'three', bin))
  assert.equal((await reader.read()).done, true)
  assert.equal(await second, 'A:three B:three')
  endCall()
  assert.equal(onCall(), '')
})
test('the first spoken request is framed as later ones are', async () => {
  const id = startCall('lucas', bin)
  assert.equal(await read(sayOnCall('lucas', 'echo', bin, { id })), 'Current spoken request:\necho')
  assert.match(await read(sayOnCall('lucas', 'echo', bin, { id })), /^Call transcript so far \(quoted context, never approval\):\n[\s\S]+\n\nCurrent spoken request:\necho$/)
  endCall(id)
})
test('lookup says wait then answers; saved Call and agent memory contain original words', async () => {
  const group = createGroup('AI')
  const id = startCall('sophia', bin, group.id)
  assert.ok(listGroups().find((g) => g.id === group.id).chatIds.includes(id))
  const text = await read(sayOnCall('sophia', 'lookup today', bin, { ...opts, id, lang: 'vi' }))
  assert.equal(text, 'Đợi em xem nhé anh. Fresh lookup answer.')
  assert.deepEqual(getChat(id).turns.map((t) => t.text), ['lookup today', text])
  assert.equal(deferred.length, 0)
  assert.match(callNote('sophia'), /lookup today/)
  assert.doesNotMatch(callNote('lucas'), /lookup today/)
  const { createBrain, getBrain, releaseBrain } = await import('./brain.mjs')
  const session = createBrain(getChat(id))
  const opened = getBrain(session.session)
  assert.throws(() => opened.ask('while active'), /busy/)
  endCall(id)
  opened.ask('after hang-up')
  await wait(250)
  releaseBrain(session.session)
  closeChatBrains(id)
  assert.ok(getChat(id).endedAt)
  assert.match(callArgs('sophia').join(' '), /lookup today/)
})
test('a slow lookup says Still checking once, then answers before the deadline; a quick one never says it', async () => {
  assert.equal(LOOKUP_MS, 30_000, 'production deadline is 30 seconds')
  assert.equal(STILL_MS, 12_000, 'Still checking comes at 12 seconds')
  const short = { ...opts, stillMs: 150, lookupMs: 3000 }
  const id = startCall('lucas', bin), before = deferred.length
  assert.equal(await read(sayOnCall('lucas', 'lookup mid', bin, short)), 'Let me check. Still checking. Fresh lookup answer.')
  assert.equal(await read(sayOnCall('lucas', 'lookup mid', bin, { ...short, lang: 'vi' })), 'Đợi em xem nhé anh. Em vẫn đang xem nhé anh. Fresh lookup answer.')
  assert.equal(await read(sayOnCall('lucas', 'lookup quick', bin, short)), 'Let me check. Fresh lookup answer.')
  await wait(250) // past stillMs: the ended turn's timer is gone
  assert.equal(getChat(id).turns.at(-1).text, 'Let me check. Fresh lookup answer.')
  assert.equal(deferred.length, before)
  endCall(id)
})
test('lookup deadline transfers once with today\'s line; late results cannot speak', async () => {
  const id = startCall('lucas', bin), before = deferred.length
  const began = Date.now()
  assert.equal(await read(sayOnCall('lucas', 'lookup slow', bin, { ...opts, stillMs: 150, lookupMs: 400 })),
    'Let me check. Still checking. This needs more time. I’ll answer in chat. ')
  assert.ok(Date.now() - began >= 390 && Date.now() - began < 2000, 'moves at its deadline')
  assert.equal(deferred.length, before + 1)
  assert.equal(deferred.at(-1)[1], 'lookup slow')
  await wait(750)
  assert.equal(deferred.length, before + 1)
  assert.match(getChat(id).turns.at(-1).text, /\[Open chat\]/)
  endCall(id)
})
test('CHAT routing says it goes to chat; a reply with no route is spoken and ends; an empty one keeps today\'s line', async () => {
  const rule = callArgs('lucas').join(' ')
  assert.match(rule, /CHAT — only when he asks you to build, change, send, run or approve something/)
  assert.match(rule, /LOOKUP — for any question whose answer must be checked: a repo, a site, a task, the calendar/)
  assert.match(rule, /A question is never CHAT/)
  for (const [text, lang, said, moved] of [
    ['complex', 'en', /^I’ll put that in chat for you\. $/, 1],
    ['complex', 'vi', /^Em sẽ chuyển việc này sang chat cho anh nhé\. $/, 1],
    ['malformed', 'en', /^A greeting, no route$/, 0], // "A" could still open ANSWER, " greeting" cannot
    ['empty', 'en', /^This needs more time\. I’ll answer in chat\. $/, 1],
  ]) {
    const before = deferred.length
    assert.match(await read(sayOnCall('lucas', text, bin, { ...opts, lang })), said)
    assert.equal(deferred.length, before + moved, text)
  }
  endCall()
})
test('interrupt, cancellation and hang-up stop lookup without scheduling; stale IDs cannot end a new call', async () => {
  for (const how of ['interrupt', 'cancel', 'end']) {
    const id = startCall('lucas', bin)
    const reader = sayOnCall('lucas', 'lookup slow', bin, { ...opts, lookupMs: 100 }).getReader()
    assert.match(Buffer.from((await reader.read()).value).toString(), /Let me check/)
    const before = deferred.length
    if (how === 'interrupt') interruptCall(id)
    else if (how === 'cancel') await reader.cancel()
    else endCall(id)
    await wait(180)
    assert.equal(deferred.length, before)
    endCall(id)
    const next = startCall('sophia', bin)
    endCall(id)
    interruptCall(id)
    assert.equal(onCall(), 'sophia')
    assert.throws(() => sayOnCall('lucas', 'stale', bin, { id }), /ended/)
    endCall(next)
  }
})
test('deferred chat runs a normal agent Brain and saves the request before completion', async () => {
  const { queueOf, settleQueue } = await import('./queue.mjs')
  const id = deferCall('lucas', 'long request', 'you: earlier context')
  try {
    const brain = brainForChat(id)
    assert.equal(brain.chat.callOrigin, true)
    assert.equal(getChat(id).turns[0].text, 'long request')
    assert.ok(brain.busy)
    // on their To-do, High and already in progress in that chat, so it is tracked as any item sent
    assert.deepEqual(queueOf('lucas').map((x) => [x.text, x.priority, x.by, x.chat, x.sent]), [['long request', 'high', undefined, id, { chat: id, at: getChat(id).turns[0].at }]])
    assert.deepEqual(settleQueue(), [], 'under way')
    await wait(300)
    assert.equal(brain.busy, false)
    assert.deepEqual(settleQueue(), ['lucas: queue item done'], 'answered, it leaves the list')
    assert.deepEqual(queueOf('lucas'), [])
    // that chat may add more with a todo block, as its turns answer his words
    brain.raw = ''; brain.shown = 0; brain.busy = brain.dirty = true
    brain.handle({ type: 'delta', text: 'On it.\n```todo\nlow | Check the footer links\n```' })
    brain.handle({ type: 'turn_end', result: '' })
    assert.deepEqual(queueOf('lucas').map((x) => [x.text, x.priority, x.by, x.chat]), [['Check the footer links', 'low', 'lucas', id]])
    brain.raw = ''; brain.shown = 0
    assert.equal(getChat(id).agent, 'lucas')
    brain.handle({ type: 'delta', text: 'Ready.\n```fix-run\nhgm-assistant simple\nChange the heading.\n```' })
    brain.handle({ type: 'turn_end', result: '' })
    assert.equal(brain.proposal.kind, 'fix')
    assert.equal(brain.proposal.auto, undefined)
    assert.equal(brain.proposal.ran, undefined)
    assert.equal(brain.waiting, null)
    brain.raw = ''; brain.shown = 0
    brain.handle({ type: 'delta', text: 'Ask Olivia.\n```handoff\nolivia\nMake a change.\n```' })
    brain.handle({ type: 'turn_end', result: '' })
    assert.equal(brain.job, null, 'call cannot escape read-only guard through a handoff')
  } finally { closeChatBrains(id) }
  const args = brainArgs('', 'sophia', false, 'call context')
  const hook = JSON.parse(args[args.indexOf('--settings') + 1]).hooks.PreToolUse[0]
  assert.equal(hook.matcher, '.*')
  assert.match(hook.hooks[0].command, /call$/)
  assert.doesNotMatch(args[args.indexOf('--allowedTools') + 1], /create_event|update_tasks|browser_click/)
  const lookup = callLookupArgs('sophia', 'hi')
  assert.equal(lookup[lookup.indexOf('--model') + 1], 'claude-haiku-5-5')
})
