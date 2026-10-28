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
