import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'

let cachedKey: string | null | undefined

/** Groq key: Keychain `groq-api-key`, else GROQ_API_KEY, else the /watch skill's ~/.config/watch/.env. Read once per server process. */
export function groqKey(): string | null {
  if (cachedKey !== undefined) return cachedKey
  cachedKey = null
  try {
    cachedKey = execFileSync('security', ['find-generic-password', '-s', 'groq-api-key', '-w'], { encoding: 'utf8' }).trim() || null
  } catch {}
  cachedKey ??= process.env.GROQ_API_KEY || null
  if (!cachedKey) {
    try {
      cachedKey = readFileSync(`${homedir()}/.config/watch/.env`, 'utf8').match(/^GROQ_API_KEY=(.+)$/m)?.[1].trim() || null
    } catch {}
  }
  return cachedKey
}

export const STT_MODEL = process.env.STT_MODEL ?? 'whisper-large-v3'

/**
 * One clip through Groq Whisper. The language is forced, English unless a call is in Vietnamese (components/agent-call.tsx):
 * auto-detect hears AnhTuan as Malay (see the Loom lesson in memory).
 */
export async function transcribe(audio: Blob, language: 'en' | 'vi' = 'en'): Promise<Response> {
  const key = groqKey()
  if (!key) return new Response('no Groq key', { status: 503 })
  const form = new FormData()
  form.append('file', audio, 'clip.webm')
  form.append('model', STT_MODEL)
  form.append('language', language)
  form.append('response_format', 'json')
  form.append('prompt', 'HiddenGem Media, AnhTuan, Dustin, Gillian, Leshan, Makenna, Pooja, Charlotte, Kyle, Brandon, Alicia, Google Chat message, Asana, Netlify, Supabase, Sanity, Loom, VSL.') // spelling hints for names Whisper would otherwise guess
  let upstream: Response
  try {
    upstream = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: { authorization: `Bearer ${key}` },
      body: form,
      signal: AbortSignal.timeout(30_000),
    })
  } catch (e) {
    console.error('[stt] fetch failed', (e as Error).message)
    return new Response('transcription failed', { status: 424 })
  }
  if (!upstream.ok) {
    console.error('[stt]', upstream.status, (await upstream.text()).slice(0, 200))
    return new Response('transcription failed', { status: 424 })
  }
  const { text } = (await upstream.json()) as { text?: string }
  return Response.json({ text: (text ?? '').trim() })
}
