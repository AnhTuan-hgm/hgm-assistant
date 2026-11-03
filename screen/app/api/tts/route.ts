import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { agentOf, macVoiceFor, voiceFor, voiceboxFor } from '@/lib/agents.mjs'
import { pausedUntil } from '@/lib/pause.mjs'
import { macSpeech, streamSpeech, voiceboxSpeech } from '@/lib/tts'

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
  // Sophia, and any chat with no agent, speaks in his Voicebox profile "Alex" first, then her ElevenLabs voice, as the
  // terminal does (scripts/speak.sh). Every other agent speaks in their own ElevenLabs voice first, then "Alex"
  // (AnhTuan, 2026-11-03). Their own Mac voice is the last (lib/agents.mjs voiceFor, voiceboxFor, macVoiceFor).
  const id = who?.id ?? 'sophia'
  const t = text.trim()
  const eleven = () => streamSpeech(t, voiceFor(id) ?? undefined)
  const local = () => voiceboxSpeech(t, voiceboxFor(id)!)
  const [first, second] = id === 'sophia' ? [local, eleven] : [eleven, local]
  return (await first()) ?? (await second()) ?? macSpeech(t, macVoiceFor(id))
}
