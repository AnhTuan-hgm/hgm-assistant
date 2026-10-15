'use client'

type Opts = { onInterim: (text: string) => void; onFinal: (text: string) => void; onError: (message: string) => void }

const MIME = 'audio/webm;codecs=opus'

/**
 * Push-to-talk recorder. start() opens the mic, stop() closes it and sends the clip to /api/stt (Groq Whisper,
 * English forced), then calls onFinal once. Replaced Chrome's own recognizer, which heard "AnhTuan" as "I climb".
 */
export class Recognizer {
  private rec: MediaRecorder | null = null
  private chunks: Blob[] = []
  private wanted = false // a stop() that lands while getUserMedia is still pending must not leave the mic open

  static supported() {
    return typeof window !== 'undefined' && typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
  }

  constructor(private opts: Opts) {}

  async start() {
    if (this.wanted) return
    this.wanted = true
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch (e) {
      this.wanted = false
      this.opts.onError((e as DOMException).name === 'NotAllowedError' ? 'not-allowed' : (e as Error).message)
      return
    }
    if (!this.wanted) {
      stream.getTracks().forEach((t) => t.stop())
      this.opts.onFinal('')
      return
    }
    const rec = new MediaRecorder(stream, MediaRecorder.isTypeSupported(MIME) ? { mimeType: MIME } : undefined)
    this.chunks = []
    rec.ondataavailable = (e) => {
      if (e.data.size) this.chunks.push(e.data)
    }
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop())
      this.rec = null
      void this.transcribe(new Blob(this.chunks, { type: rec.mimeType }))
    }
    this.rec = rec
    rec.start()
  }

  stop() {
    this.wanted = false
    if (this.rec?.state === 'recording') this.rec.stop()
  }

  private async transcribe(clip: Blob) {
    if (clip.size < 2000) return this.opts.onFinal('') // a tap, no speech in it
    this.opts.onInterim('Transcribing…')
    try {
      const res = await fetch('/api/stt', { method: 'POST', body: clip, headers: { 'content-type': clip.type } })
      if (!res.ok) throw new Error(await res.text())
      const { text } = (await res.json()) as { text: string }
      this.opts.onFinal(text.trim())
    } catch (e) {
      this.opts.onInterim('')
      this.opts.onError((e as Error).message)
    }
  }
}
