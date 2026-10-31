// PreToolUse hook for the claudes the screen starts (lib/steps.mjs guardSettings): the brain's SQL stays SELECT only, and a
// Run step job makes only the call its card shows, once. `node tool-guard.mjs [dir]`, the call as JSON on stdin.
// Exit 2 blocks the call and tells claude why. It fails closed: anything that goes wrong here blocks the call too, since
// any other exit code would let it through.
let input = ''
for await (const chunk of process.stdin) input += chunk
try {
  const { toolRefusal } = await import('../lib/steps.mjs')
  const { tool_name: name, tool_input: args } = JSON.parse(input)
  const why = toolRefusal(name, args ?? {}, process.argv[2] ?? '')
  if (why) {
    process.stderr.write(why)
    process.exit(2)
  }
} catch (err) {
  process.stderr.write(`The screen's tool check failed, so the call was blocked: ${err.message}`)
  process.exit(2)
}
