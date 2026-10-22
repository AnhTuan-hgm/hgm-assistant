// The brain's PostToolUse hook on mcp__google-chat__download_chat_attachment (brainArgs, --settings). A Word, Excel or
// PowerPoint file someone sent in Chat gets its text twin (lib/convert.mjs) before claude sees the download, and claude
// is told where it is, as an upload's twin is made at upload. Anything else passes through silently.
import { toText } from './convert.mjs'

let input = ''
for await (const chunk of process.stdin) input += chunk
// The tool's answer arrives as JSON inside a string inside JSON; collect every plain string in it.
const texts = []
const walk = (v) => {
  if (typeof v === 'string') {
    try { walk(JSON.parse(v)) } catch { texts.push(v) }
  } else if (v && typeof v === 'object') Object.values(v).forEach(walk)
}
walk(JSON.parse(input).tool_response)
const file = texts.join('\n').match(/^Saved to: (.+)$/m)?.[1]
const twin = file ? await toText(file) : null
if (twin) {
  const additionalContext = `Read cannot open a Word, Excel or PowerPoint file. Its text is in ${twin}: Read that instead.`
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext } }))
}
