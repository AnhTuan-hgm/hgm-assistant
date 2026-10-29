// Runs once when the server starts (Next calls register()); the daily loop lives for as long as the server does.
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  // before the loop, so no agent works under the old id (lib/rename-agent.mjs)
  try {
    const { renameAgent } = await import('@/lib/rename-agent.mjs')
    for (const [from, to] of [['ethan', 'mike'], ['luke', 'henry']]) {
      const moved = renameAgent(from, to)
      if (moved.length) console.log(`[rename] ${from} is ${to} now: ${moved.join(', ')}`)
    }
  } catch (err) {
    console.error('[rename]', err)
  }
  const { startLoop } = await import('@/lib/loop.mjs')
  startLoop()
}
