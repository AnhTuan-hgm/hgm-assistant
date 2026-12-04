// PreToolUse hook for the claudes the screen starts (lib/steps.mjs guardSettings): the brain's SQL stays SELECT only, and a
// Run step job makes only the call its card shows, once. `node tool-guard.mjs [dir] [figma|felix|call]`, the call as JSON on
// stdin: dir is a Run step's folder ('' for a brain), figma marks Noah's or Lucy's own chat, where the Figma import may
// run, call enforces the voice read-only tool list, and felix Felix's, where his browser keeps to wp-admin work (lib/steps.mjs wpRefusal).
// Exit 2 blocks the call and tells claude why. It fails closed: anything that goes wrong here blocks the call too, since
// any other exit code would let it through.
let input = ''
for await (const chunk of process.stdin) input += chunk
try {
  const { toolRefusal } = await import('../lib/steps.mjs')
  const { tool_name: name, tool_input: args } = JSON.parse(input)
  const why = toolRefusal(name, args ?? {}, process.argv[2] ?? '', process.argv[3] === 'figma', process.argv[3] === 'felix', process.argv[3] === 'call')
  if (why) {
    process.stderr.write(why)
    process.exit(2)
  }
} catch (err) {
  process.stderr.write(`The screen's tool check failed, so the call was blocked: ${err.message}`)
  process.exit(2)
}
