// Runs once when the server starts (Next calls register()); the daily loop lives for as long as the server does.
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  const { startLoop } = await import('@/lib/loop.mjs')
  startLoop()
}
