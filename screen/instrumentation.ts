// Runs once when the server starts (Next calls register()); the daily loop lives for as long as the server does.
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  // before the loop, so no agent works under the old id (lib/rename-agent.mjs)
  try {
    const { renameAgent } = await import('@/lib/rename-agent.mjs')
    const moved = renameAgent('ethan', 'mike')
    if (moved.length) console.log(`[rename] ethan is mike now: ${moved.join(', ')}`)
  } catch (err) {
    console.error('[rename]', err)
  }
  // Cooper chairs the Design room from 2026-11-02 (lib/rooms.mjs seatChair), before the loop's first Design sync
  try {
    const { seatChair } = await import('@/lib/rooms.mjs')
    for (const line of seatChair('Design', 'jack')) console.log(`[rooms] ${line}`)
  } catch (err) {
    console.error('[rooms]', err)
  }
  const { startLoop } = await import('@/lib/loop.mjs')
  startLoop()
}
