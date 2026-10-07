// Spawns the brain exactly as the app does and checks one known reply. Run from screen/: npm run smoke
import { Brain } from '../lib/brain.mjs'

const brain = new Brain({ onIdle: () => {} })
const timer = setTimeout(() => {
  console.error('FAIL timeout after 90s')
  brain.close()
  process.exit(1)
}, 90_000)
let deltas = ''
brain.emitter.on('event', (ev) => {
  if (ev.type === 'delta') deltas += ev.text
  if (ev.type === 'turn_end') {
    clearTimeout(timer)
    brain.close()
    const ok = ev.result.includes('stream check ok') && deltas.includes('stream check ok') && brain.sessionId.length > 0
    console.log(ok ? 'PASS' : 'FAIL', JSON.stringify({ deltas, result: ev.result, session: brain.sessionId }))
    process.exit(ok ? 0 : 1)
  }
  if (ev.type === 'error') {
    console.error('FAIL', ev.message)
    brain.close()
    process.exit(1)
  }
})
brain.ask('Reply with exactly: stream check ok')
