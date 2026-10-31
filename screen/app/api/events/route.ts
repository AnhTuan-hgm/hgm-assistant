import { getBrain } from '@/lib/brain.mjs'
import { rejectForeign } from '@/lib/guard.mjs'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  const session = new URL(req.url).searchParams.get('session') ?? ''
  const brain = getBrain(session)
  if (!brain) return new Response('no such session', { status: 404 })
  const enc = new TextEncoder()
  const stream = new ReadableStream({
    start(controller) {
      let closed = false
      // Runs once, from the abort signal or from a failed write; a second run would detach twice.
      function cleanup() {
        if (closed) return
        closed = true
        clearInterval(beat)
        brain.emitter.off('event', send)
        brain.detach()
        try {
          controller.close()
        } catch {
          /* already closed */
        }
      }
      // enqueue throws on a closed stream; that must never reach the brain's emitter or the heartbeat timer.
      const write = (chunk: string) => {
        try {
          controller.enqueue(enc.encode(chunk))
        } catch {
          cleanup()
        }
      }
      const send = (ev: unknown) => write(`data: ${JSON.stringify(ev)}\n\n`)
      brain.attach()
      brain.emitter.on('event', send)
      const beat = setInterval(() => write(': ping\n\n'), 15_000)
      // A page joining mid-turn (a second tab on this chat, a reload) gets what was said so far; nothing can come between.
      send({ type: 'hello', sessionId: brain.sessionId, busy: brain.busy, reply: brain.busy ? brain.partial : '', run: brain.busy ? brain.run : null })
      req.signal.addEventListener('abort', cleanup)
      // Next hands over an already-aborted signal when the client left first; no abort event will follow.
      if (req.signal.aborted) cleanup()
    },
  })
  return new Response(stream, {
    headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive' },
  })
}
