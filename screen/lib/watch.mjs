import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

/**
 * Watch a video for the brain, the way AnhTuan's Looms are watched in the terminal: the /watch skill's script fetches it
 * and picks frames (its report lists them with times, plus captions when the video has any), then Groq Whisper writes an
 * English transcript when there were no captions. English is forced: Whisper otherwise hears AnhTuan as Malay. The Groq
 * key is read from the skill's own ~/.config/watch/.env and never logged.
 */

/** The newest installed /watch script, or WATCH_PY. */
export function watchScript() {
  if (process.env.WATCH_PY) return process.env.WATCH_PY
  const base = path.join(os.homedir(), '.claude/plugins/cache/claude-video/watch')
  const versions = fs.existsSync(base) ? fs.readdirSync(base).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })) : []
  const newest = versions.at(-1)
  if (!newest) throw new Error('the /watch skill is not installed')
  return path.join(base, newest, 'skills/watch/scripts/watch.py')
}

/** "m:ss", or "h:mm:ss" past an hour. */
export function stamp(seconds) {
  const s = Math.max(0, Math.floor(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}

/** Whisper segments as "[m:ss] text" lines, shifted by the start of their audio part. */
export function transcriptLines(segments, offset = 0) {
  return segments.map((s) => `[${stamp(offset + s.start)}] ${String(s.text).trim()}`).filter((l) => !l.endsWith('] '))
}

/** Run a command to the end (or kill it at the timeout); never throws. Shared with convert.mjs. */
export const run = (cmd, args, timeoutMs) =>
  new Promise((resolve) => {
    const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] })
    let stdout = ''
    let stderr = ''
    child.stdout.setEncoding('utf8').on('data', (d) => (stdout += d))
    child.stderr.setEncoding('utf8').on('data', (d) => (stderr += d))
    const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs)
    child.on('error', (err) => resolve({ code: -1, stdout, stderr: err.message }))
    child.on('close', (code) => {
      clearTimeout(timer)
      resolve({ code, stdout, stderr })
    })
  })

function groqKey() {
  try {
    const env = fs.readFileSync(path.join(os.homedir(), '.config/watch/.env'), 'utf8')
    return env.match(/^GROQ_API_KEY=(.+)$/m)?.[1].trim() || null
  } catch {
    return null
  }
}

const PART_S = 1200 // 20-minute audio parts: at 64 kb/s each stays under Groq's 25 MB upload cap

async function transcribe(video, dir) {
  const key = groqKey()
  if (!key) return null
  const audio = path.join(dir, 'audio.mp3')
  const a = await run('ffmpeg', ['-loglevel', 'error', '-y', '-i', video, '-vn', '-ac', '1', '-ar', '16000', '-b:a', '64k', audio], 30 * 60_000)
  if (a.code !== 0 || !fs.existsSync(audio)) return null // no audio track
  let parts = [audio]
  if (fs.statSync(audio).size > 24e6) {
    await run(
      'ffmpeg',
      ['-loglevel', 'error', '-y', '-i', audio, '-f', 'segment', '-segment_time', String(PART_S), '-c', 'copy', path.join(dir, 'part_%03d.mp3')],
      10 * 60_000,
    )
    parts = fs
      .readdirSync(dir)
      .filter((f) => /^part_\d+\.mp3$/.test(f))
      .sort()
      .map((f) => path.join(dir, f))
  }
  const lines = []
  for (const [i, part] of parts.entries()) {
    const form = new FormData()
    form.set('model', 'whisper-large-v3')
    form.set('language', 'en')
    form.set('response_format', 'verbose_json')
    form.set('file', new Blob([fs.readFileSync(part)]), path.basename(part))
    const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', { method: 'POST', headers: { authorization: `Bearer ${key}` }, body: form })
    if (!res.ok) throw new Error(`transcription failed (${res.status})`)
    const j = await res.json()
    lines.push(...transcriptLines(j.segments ?? [{ start: 0, text: j.text ?? '' }], i * PART_S))
  }
  const out = path.join(dir, 'transcript.txt')
  fs.writeFileSync(out, `${lines.join('\n')}\n`)
  return out
}

/** Watch one video (a page link or a local file) into `dir`. Returns { report, transcript, captions }: two paths, and whether the report holds captions. */
export async function watchVideo(source, dir) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 })
  const r = await run('python3', [watchScript(), source, '--no-whisper', '--out-dir', dir], 30 * 60_000)
  if (r.code !== 0) throw new Error(r.stderr.trim().split('\n').at(-1) || `the video tool exited (${r.code})`)
  const report = path.join(dir, 'report.md')
  fs.writeFileSync(report, r.stdout)
  if (!/No transcript available/i.test(r.stdout)) return { report, transcript: null, captions: true }
  const downloaded = fs.existsSync(path.join(dir, 'download')) ? fs.readdirSync(path.join(dir, 'download')).find((f) => !f.endsWith('.json')) : null
  const transcript = await transcribe(downloaded ? path.join(dir, 'download', downloaded) : source, dir)
  // The report's own "no transcript" line would contradict the file made just now, so it points at that file instead.
  if (transcript) fs.writeFileSync(report, r.stdout.replace(/_?No transcript available[^\n]*/i, `Transcribed separately, in English: ${transcript}`))
  return { report, transcript, captions: false }
}
