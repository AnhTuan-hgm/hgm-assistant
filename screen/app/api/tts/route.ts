import { NextResponse } from 'next/server'
import { rejectForeign } from '@/lib/guard.mjs'
import { agentOf, macVoiceFor, voiceFor, voiceboxFor } from '@/lib/agents.mjs'
import { pausedUntil } from '@/lib/pause.mjs'
import { isVietnamese, macSpeech, streamSpeech, voiceboxSpeech } from '@/lib/tts'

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
  // Every agent speaks in their own ElevenLabs voice first, then his Voicebox profile "Alex" (AnhTuan, 2026-11-03),
  // Sophia too since 2026-11-06. A chat with no agent speaks in "Alex" first, then ElevenLabs Sarah, as the terminal
  // does (scripts/speak.sh). Their own Mac voice is the last, Sophia's for a chat with no agent (lib/agents.mjs
  // voiceFor, voiceboxFor, macVoiceFor).
  const id = who?.id ?? 'sophia'
  const t = text.trim()
  // A Vietnamese sentence (AnhTuan, 2026-11-16, "mọi AI agent nói tiếng Việt với mình", English too): ElevenLabs is told
  // the language, Voicebox has none and passes, and the Mac says it in Linh, its Vietnamese voice.
  const vi = isVietnamese(t)
  const eleven = () => streamSpeech(t, voiceFor(who?.id) ?? undefined, vi ? 'vi' : undefined)
  const local = () => voiceboxSpeech(t, voiceboxFor(id)!)
  const [first, second] = who ? [eleven, local] : [local, eleven]
  return (await first()) ?? (await second()) ?? macSpeech(t, vi ? 'Linh' : macVoiceFor(id))
}
