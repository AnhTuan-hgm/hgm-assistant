import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { voiceFor } from '@/lib/agents.mjs'
import { streamSpeech } from '@/lib/tts'

export const runtime = 'nodejs'

export async function POST(req: Request) {
  const denied = await rejectForeign(req)
  if (denied) return denied
  let body: unknown
  try {
    body = await req.json()
  } catch {
    body = undefined
  }
  if (typeof body !== 'object' || body === null) return NextResponse.json({ error: 'invalid json' }, { status: 400 })
  const { text, agent } = body as { text?: string; agent?: unknown }
  if (typeof text !== 'string' || !text.trim() || text.length > 1000) {
    return NextResponse.json({ error: 'text must be 1 to 1000 characters' }, { status: 400 })
  }
  // An AI team agent speaks in their own voice (lib/agents.mjs voiceFor); any other chat in the screen's voice.
  return streamSpeech(text.trim(), (typeof agent === 'string' && voiceFor(agent)) || undefined)
}
