import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

// A stand-in claude: each message gets "A:<text> " at once, then "B:<text>" and the result 150 ms later, one at a time.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hgm-call-'))
process.env.HOME = dir // no Team channel of his is read
const bin = path.join(dir, 'claude')
fs.writeFileSync(
  bin,
  `#!/usr/bin/env node
const out = (o) => process.stdout.write(JSON.stringify(o) + '\\n')
const delta = (text) => out({ type: 'stream_event', event: { type: 'content_block_delta', delta: { type: 'text_delta', text } } })
let chain = Promise.resolve(), buf = ''
process.stdin.on('data', (c) => { buf += c; const ls = buf.split('\\n'); buf = ls.pop()
  for (const l of ls) { const t = JSON.parse(l).message.content[0].text
    chain = chain.then(() => new Promise((done) => { delta('A:' + t + ' '); setTimeout(() => { delta('B:' + t); out({ type: 'result', result: '' }); done() }, 150) })) } })
`,
  { mode: 0o755 },
)

const { canCall, endCall, onCall, sayOnCall } = await import('./call.mjs')

const read = async (stream) => {
  let text = ''
  for await (const chunk of stream) text += Buffer.from(chunk).toString()
  return text
}

test('a call streams the reply, and a reply he talks over leaks nothing into the next', async () => {
  assert.equal(canCall('lucas'), true)
  assert.equal(canCall('nobody'), false)
  assert.throws(() => sayOnCall('nobody', 'hi', bin))
  assert.equal(await read(sayOnCall('lucas', 'one', bin)), 'A:one B:one')
  assert.equal(onCall(), 'lucas')
  const first = sayOnCall('lucas', 'two', bin)
  const reader = first.getReader()
  assert.equal(Buffer.from((await reader.read()).value).toString(), 'A:two ')
  const second = read(sayOnCall('lucas', 'three', bin)) // he speaks again before "B:two"
  assert.equal((await reader.read()).done, true)
  assert.equal(await second, 'A:three B:three')
  endCall()
  assert.equal(onCall(), '')
})
