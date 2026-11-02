import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { agentOf, macVoiceFor, voiceboxFor } from '@/lib/agents.mjs'
import { pausedUntil } from '@/lib/pause.mjs'
import { macSpeech, voiceboxSpeech } from '@/lib/tts'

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
  const who = typeof agent === 'string' ? agentOf(agent) : null
  // While the team is paused (lib/pause.mjs) no agent is heard: 204, and the page skips the sentence (lib/speaker.ts).
  if (who && pausedUntil()) return new Response(null, { status: 204 })
  // Every AI team agent speaks in his Voicebox profile "Alex", else their own Mac voice (lib/agents.mjs voiceboxFor,
  // macVoiceFor); any other chat as Sophia, as the terminal does (scripts/speak.sh).
  const id = who?.id ?? 'sophia'
  return (await voiceboxSpeech(text.trim(), voiceboxFor(id)!)) ?? macSpeech(text.trim(), macVoiceFor(id))
}
