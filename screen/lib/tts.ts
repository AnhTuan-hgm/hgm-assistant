import { execFileSync } from 'node:child_process'

let cachedKey: string | null | undefined

/** ElevenLabs key from macOS Keychain, read once per server process. Null when absent. */
export function elevenKey(): string | null {
  if (cachedKey !== undefined) return cachedKey
  try {
    cachedKey = execFileSync('security', ['find-generic-password', '-s', 'elevenlabs-api-key', '-w'], { encoding: 'utf8' }).trim() || null
  } catch {
    cachedKey = null
  }
  return cachedKey
}

export const VOICE_ID = process.env.ELEVEN_VOICE_ID ?? 'EXAVITQu4vr4xnSDxMaL'
export const MODEL_ID = process.env.ELEVEN_MODEL ?? 'eleven_flash_v2_5'

/** The Voicebox app's own server on this Mac (Voicebox 0.5.0, its /openapi.json); up only while the app is open. */
const VOICEBOX = 'http://127.0.0.1:17493'
let voiceboxError = ''

/**
 * One sentence in a Voicebox voice profile, found by name, as a whole WAV. Null when Voicebox is closed, has no
 * such profile or model, or fails, so the caller falls back to ElevenLabs. Read in full before answering, so a
 * failure mid-sentence still falls back instead of cutting her off. Each new failure is logged once.
 */
export async function voiceboxSpeech(text: string, profile: string): Promise<Response | null> {
  try {
    const signal = AbortSignal.timeout(20_000)
    const profiles: { id: string; name: string }[] = await (await fetch(`${VOICEBOX}/profiles`, { signal })).json()
    const id = profiles.find((p) => p.name === profile)?.id
    if (!id) throw new Error(`no profile named ${profile}`)
    const r = await fetch(`${VOICEBOX}/generate/stream`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ profile_id: id, text, language: 'en', model_size: '1.7B' }),
      signal,
    })
    if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 200)}`)
    const wav = await r.arrayBuffer()
    voiceboxError = ''
    return new Response(wav, { headers: { 'Content-Type': 'audio/wav', 'Cache-Control': 'no-store' } })
  } catch (e) {
    const msg = (e as Error).message
    if (msg !== voiceboxError) console.error('[tts] voicebox, using ElevenLabs:', msg)
    voiceboxError = msg
    return null
  }
}

/** Stream one sentence from ElevenLabs. The caller decides what to do on a non-200. */
export async function streamSpeech(text: string, voice: string = VOICE_ID): Promise<Response> {
  const key = elevenKey()
  if (!key) return new Response('no key', { status: 503 })
  let upstream: Response
  try {
    upstream = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}/stream?output_format=mp3_44100_128`, {
      method: 'POST',
      headers: { 'xi-api-key': key, 'content-type': 'application/json' },
      body: JSON.stringify({ text, model_id: MODEL_ID }),
      signal: AbortSignal.timeout(20_000),
    })
  } catch (e) {
    console.error('[tts] fetch failed', (e as Error).message)
    return new Response('tts failed', { status: 424 })
  }
  if (!upstream.ok || !upstream.body) {
    console.error('[tts]', upstream.status, (await upstream.text()).slice(0, 200))
    return new Response('tts failed', { status: 424 })
  }
  return new Response(upstream.body, { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' } })
}
