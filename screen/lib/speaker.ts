'use client'
import { takeSentences } from './sentences.mjs'
import { stripInline, stripListMarkers } from './strip.mjs'

type Opts = { onStart: () => void; onEnd: () => void }

/** The speech route refuses more than 1000 characters; stay well clear of it. */
const MAX_CHARS = 900

/** Cut text into pieces of at most MAX_CHARS, each ending at the last whitespace before the limit. */
function split(text: string): string[] {
  const pieces: string[] = []
  while (text.length > MAX_CHARS) {
    const ws = /\s\S*$/.exec(text.slice(0, MAX_CHARS)) // the last whitespace in the window
    const cut = ws?.index || MAX_CHARS // no whitespace at all: hard cut
    pieces.push(text.slice(0, cut))
    text = text.slice(cut).trim()
  }
  pieces.push(text)
  return pieces
}

/** Speaks streamed text sentence by sentence: ElevenLabs via /api/tts, browser voice as fallback. */
export class Speaker {
  private buffer = ''
  private queue: Promise<void> = Promise.resolve()
  private pending = 0
  private playing = false
  private controller = new AbortController()

  constructor(private opts: Opts) {}

  push(text: string) {
    this.buffer = stripListMarkers(this.buffer + text)
    const { sentences, rest } = takeSentences(this.buffer)
    this.buffer = rest
    for (const s of sentences) this.say(s)
  }

  flush() {
    const tail = this.buffer.trim()
    this.buffer = ''
    this.say(tail)
  }

  stop() {
    // abort() also silences the clip that is playing: playBlob's abort listener pauses it.
    this.controller.abort()
    this.controller = new AbortController()
    this.buffer = ''
    this.pending = 0
    this.queue = Promise.resolve()
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel()
    if (this.playing) {
      this.playing = false
      this.opts.onEnd()
    }
  }

  /** One finished chunk: make it speakable, fit it to the speech route, queue the pieces that have words in them. */
  private say(chunk: string) {
    for (const piece of split(stripInline(chunk))) {
      const text = piece.trim()
      if (/[\p{L}\p{N}]/u.test(text)) this.enqueue(text)
    }
  }

  private enqueue(sentence: string) {
    const signal = this.controller.signal
    this.pending += 1
    // Fetch starts now (prefetch); playback waits for its turn in the chain.
    // A non-200, a network error and a body cut off mid-read (the route times out after 20 s, even after a 200)
    // all end in null, which falls back to the browser voice.
    const audio = fetch('/api/tts', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: sentence }),
      signal,
    })
      .then((r) => (r.ok ? r.blob() : null))
      .catch(() => null)
    this.queue = this.queue.then(async () => {
      if (signal.aborted) return
      const blob = await audio
      if (signal.aborted) return
      if (!this.playing) {
        this.playing = true
        this.opts.onStart()
      }
      if (blob) await this.playBlob(blob, signal)
      else await this.speakFallback(sentence, signal)
      if (signal.aborted) return // stop() has already reset the counters; this clip is not part of them
      this.pending -= 1
      if (this.pending <= 0 && this.playing) {
        this.playing = false
        this.pending = 0
        this.opts.onEnd()
      }
    })
  }

  private playBlob(blob: Blob, signal: AbortSignal) {
    return new Promise<void>((resolve) => {
      const url = URL.createObjectURL(blob) // made at play time, so a clip that never plays leaves nothing to revoke
      const el = new Audio(url)
      const done = () => {
        el.pause()
        URL.revokeObjectURL(url)
        resolve()
      }
      el.onended = done
      el.onerror = done
      signal.addEventListener('abort', done, { once: true })
      el.play().catch(done)
    })
  }

  private speakFallback(text: string, signal: AbortSignal) {
    return new Promise<void>((resolve) => {
      if (typeof speechSynthesis === 'undefined') return resolve()
      const u = new SpeechSynthesisUtterance(text)
      u.onend = () => resolve()
      u.onerror = () => resolve()
      signal.addEventListener('abort', () => resolve(), { once: true })
      speechSynthesis.speak(u)
    })
  }
}
