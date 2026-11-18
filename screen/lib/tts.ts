import { execFile, execFileSync } from 'node:child_process'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const WAV = { 'Content-Type': 'audio/wav', 'Cache-Control': 'no-store' }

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

export const VOICE_ID = process.env.ELEVEN_VOICE_ID ?? 'EXAVITQu4vr4xnSDxMaL' // Sarah
export const MODEL_ID = process.env.ELEVEN_MODEL ?? 'eleven_flash_v2_5'

// Letters only Vietnamese writes (ă â đ ê ô ơ ư and the tone marks on them), and the plain-vowel tones (à á ... ý), which
// French or Spanish loan words in English also carry ("résumé"), so it takes two different ones of those.
const VI_ONLY = /[ăâđêôơưảãạẻẽẹỉĩịỏõọủũụỷỹỵấầẩẫậắằẳẵặếềểễệốồổỗộớờởỡợứừửữự]/i
const VI_TONE = /[àáèéìíòóùúý]/gi
/** Whether a sentence is Vietnamese (AnhTuan, 2026-11-16: every agent speaks Vietnamese and English with him). */
export const isVietnamese = (text: string) => VI_ONLY.test(text) || new Set(text.toLowerCase().match(VI_TONE) ?? []).size >= 2
let elevenError = ''

/**
 * Stream one sentence from ElevenLabs in a voice of his account (lib/agents.mjs voiceFor). Null when the key is missing
 * or the call fails (credits, network, an unknown voice id), so the caller falls back to the next voice. Each new
 * failure is logged once.
 */
export async function streamSpeech(text: string, voice: string = VOICE_ID, language?: string): Promise<Response | null> {
  const key = elevenKey()
  if (!key) return null
  try {
    const upstream = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}/stream?output_format=mp3_44100_128`, {
      method: 'POST',
      headers: { 'xi-api-key': key, 'content-type': 'application/json' },
      body: JSON.stringify({ text, model_id: MODEL_ID, ...(language && { language_code: language }) }),
      signal: AbortSignal.timeout(20_000),
    })
    if (!upstream.ok || !upstream.body) throw new Error(`${upstream.status} ${(await upstream.text()).slice(0, 200)}`)
    elevenError = ''
    return new Response(upstream.body, { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' } })
  } catch (e) {
    const msg = (e as Error).message
    if (msg !== elevenError) console.error(`[tts] elevenlabs ${voice}, using the next voice:`, msg)
    elevenError = msg
    return null
  }
}

/** The Voicebox app's own server on this Mac (Voicebox 0.5.0, its /openapi.json); up only while the app is open. */
const VOICEBOX = 'http://127.0.0.1:17493'
const lastError = new Map<string, string>() // per profile, so each new failure is logged once

/** The fields of a Voicebox profile (GET /profiles) that pick how it speaks. */
type Profile = { id: string; name: string; language?: string | null; preset_engine?: string | null; default_engine?: string | null }

/**
 * One sentence in a Voicebox voice profile, found by name, as a whole WAV, in that profile's own engine: a preset
 * profile (a Kokoro voice) its preset_engine, else the default_engine set on it, else Voicebox's own default (qwen,
 * at its default model size). Null when Voicebox is closed, has no such profile or model, or fails, so the caller
 * falls back to the next voice. Read in full before answering, so a failure mid-sentence still falls back instead of
 * cutting the speaker off.
 */
export async function voiceboxSpeech(text: string, profile: string): Promise<Response | null> {
  // Voicebox 0.5.0 has no Vietnamese (its language pattern: zh, en, ja, ko, de, fr, ru, pt, es, it, he, ar, da, el, fi,
  // hi, ms, nl, no, pl, sv, sw, tr; its /openapi.json, 2026-11-16), so a Vietnamese sentence goes to the next voice.
  if (isVietnamese(text)) return null
  try {
    const signal = AbortSignal.timeout(20_000)
    const profiles: Profile[] = await (await fetch(`${VOICEBOX}/profiles`, { signal })).json()
    const p = profiles.find((x) => x.name === profile)
    if (!p) throw new Error(`no profile named ${profile}`)
    const engine = p.preset_engine || p.default_engine
    const r = await fetch(`${VOICEBOX}/generate/stream`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ profile_id: p.id, text, language: p.language || 'en', ...(engine && { engine }) }),
      signal,
    })
    if (!r.ok) throw new Error(`${r.status} ${(await r.text()).slice(0, 200)}`)
    const wav = await r.arrayBuffer()
    lastError.delete(profile)
    return new Response(wav, { headers: WAV })
  } catch (e) {
    const msg = (e as Error).message
    if (lastError.get(profile) !== msg) console.error(`[tts] voicebox ${profile}, using the next voice:`, msg)
    lastError.set(profile, msg)
    return null
  }
}

function say(text: string, out: string, voice?: string) {
  return new Promise<void>((resolve, reject) => {
    const args = [...(voice ? ['-v', voice] : []), '--file-format=WAVE', '--data-format=LEI16@22050', '-o', out, '-f', '-']
    execFile('say', args, { timeout: 20_000 }, (e) => (e ? reject(e) : resolve())).stdin?.end(text)
  })
}

/**
 * One sentence in a macOS voice, written to a WAV by `say`. A voice this Mac lacks fails, and the system voice says it
 * instead. A 424 when `say` itself fails, so the page speaks it in the browser voice (lib/speaker.ts).
 */
export async function macSpeech(text: string, voice: string | null): Promise<Response> {
  const dir = await mkdtemp(join(tmpdir(), 'hgm-say-'))
  const out = join(dir, 'say.wav')
  try {
    await say(text, out, voice ?? undefined).catch(() => say(text, out))
    return new Response(new Uint8Array(await readFile(out)), { headers: WAV })
  } catch (e) {
    console.error('[tts] say failed:', (e as Error).message)
    return new Response('tts failed', { status: 424 })
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
