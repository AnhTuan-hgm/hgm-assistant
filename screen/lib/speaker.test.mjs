import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import ts from 'typescript'

// Exercise the call's Web Audio path without a DOM or network. The rest of Speaker keeps its HTMLAudio path.
const source = fs.readFileSync(new URL('./speaker.ts', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext } }).outputText
  .replaceAll("'./sentences.mjs'", JSON.stringify(new URL('./sentences.mjs', import.meta.url).href))
  .replaceAll("'./strip.mjs'", JSON.stringify(new URL('./strip.mjs', import.meta.url).href))
const { Speaker } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'))
const tick = () => new Promise((r) => setImmediate(r))

function context(decode) {
  const calls = []
  const nodes = []
  return {
    state: 'running', destination: {}, calls, nodes,
    decodeAudioData: async () => decode ? decode() : {},
    resume: async () => { calls.push('resume') },
    createBufferSource() {
      const node = { connect() {}, disconnect() {}, start() { calls.push('start') }, stop() { calls.push('stop') }, onended: null }
      nodes.push(node)
      return node
    },
  }
}

test('call audio plays on the unlocked context and later sentences keep the agent voice', async (t) => {
  const requests = []
  t.mock.method(globalThis, 'fetch', async (_url, options) => { requests.push(JSON.parse(options.body)); return new Response(new Blob(['audio'])) })
  const ctx = context(), events = []
  const speaker = new Speaker({ context: ctx, onStart: () => events.push('start'), onEnd: () => events.push('end') })
  speaker.agent = 'felix'
  speaker.push('Hello. Another answer. ')
  speaker.flush()
  for (let i = 0; i < 10 && !ctx.nodes.length; i++) await tick()
  assert.equal(ctx.nodes.length, 1)
  ctx.nodes[0].onended()
  for (let i = 0; i < 10 && ctx.nodes.length < 2; i++) await tick()
  assert.equal(ctx.nodes.length, 2)
  ctx.nodes[1].onended()
  await tick()
  assert.deepEqual(requests.map((r) => r.agent), ['felix', 'felix'])
  assert.equal(speaker.busy, false)
  assert.deepEqual(events, ['start', 'end'])
})

test('talk-over stops the playing source and drops later speech', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(new Blob(['audio'])))
  const ctx = context()
  const speaker = new Speaker({ context: ctx, onStart() {}, onEnd() {} })
  speaker.push('One answer. Another answer. ')
  speaker.flush()
  for (let i = 0; i < 10 && !ctx.nodes.length; i++) await tick()
  speaker.stop()
  await tick()
  assert.deepEqual(ctx.calls, ['resume', 'start', 'stop'])
  assert.equal(speaker.busy, false)
})

test('a call ended while decoding cannot play late audio', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(new Blob(['audio'])))
  let decoded
  const ctx = context(() => new Promise((r) => { decoded = r }))
  const speaker = new Speaker({ context: ctx, onStart() {}, onEnd() {} })
  speaker.push('Answer. ')
  speaker.flush()
  for (let i = 0; i < 10 && !decoded; i++) await tick()
  assert.ok(decoded)
  speaker.stop()
  decoded({})
  await tick()
  assert.equal(ctx.nodes.length, 0)
})
