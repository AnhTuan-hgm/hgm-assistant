'use client'
import { takeSentences } from './sentences.mjs'
import { splitFences, splitLong, stripInline, stripListMarkers } from './strip.mjs'

// onSentence: the agent whose voice the sentence now playing is in ('' for the screen's own), for the AI page's pulse.
type Opts = { context?: AudioContext; onStart: () => void; onEnd: () => void; onPause?: (paused: boolean) => void; onSentence?: (agent: string) => void }

/** Cap on /api/tts requests in flight at once; the later sentences of a long reply wait for a slot, in order. */
const MAX_IN_FLIGHT = 2

/** Speaks streamed text sentence by sentence: ElevenLabs, Voicebox or the Mac voice via /api/tts, browser voice as fallback. */
export class Speaker {
  private buffer = ''
  private queue: Promise<void> = Promise.resolve()
  private pending = 0
  private playing = false
  private controller = new AbortController()
  private inFlight = 0
  private waiting: Array<() => void> = [] // fetches that have not started yet, oldest first
  private utterance: SpeechSynthesisUtterance | null = null
  private clip: HTMLAudioElement | null = null // the clip playing now, so pause() can hold it
  private paused = false
  private resumers: Array<() => void> = [] // the chain, waiting at the next sentence until resume()

  /** The AI team agent whose voice the next sentences use (lib/agents.mjs voiceFor); '' for the screen's own. */
  agent = ''

  constructor(private opts: Opts) {}

  /** True while a sentence is queued, loading or playing. */
  get busy() { return this.pending > 0 || this.playing }

  /**
   * Hold the reply where it is: the clip playing now stops mid-word and no later sentence starts until resume(). Text
   * that streams in meanwhile still queues and loads.
   */
  pause() {
    if (this.paused || !this.busy) return
    this.paused = true
    this.clip?.pause()
    if (this.utterance) speechSynthesis.pause() // only while the browser voice speaks: a paused synth holds later ones too
    this.opts.onPause?.(true)
  }

  resume() {
    if (!this.paused) return
    this.paused = false
    this.clip?.play().catch(() => {})
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.resume()
    for (const go of this.resumers.splice(0)) go()
    this.opts.onPause?.(false)
  }

  push(text: string) {
    const { ready, held } = splitFences(stripListMarkers(this.buffer + text))
    const { sentences, rest } = takeSentences(ready)
    this.buffer = rest + held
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
    this.inFlight = 0
    this.waiting = [] // chunks still waiting for a slot are dropped, not started
    this.queue = Promise.resolve()
    if (typeof speechSynthesis !== 'undefined') {
      if (this.paused) speechSynthesis.resume() // or the next browser voice reply would wait on a pause nobody lifts
      speechSynthesis.cancel()
    }
    for (const go of this.resumers.splice(0)) go() // released into an aborted signal: they return without playing
    if (this.paused) {
      this.paused = false
      this.opts.onPause?.(false)
    }
    if (this.playing) {
      this.playing = false
      this.opts.onEnd()
    }
  }

  /** One finished chunk: make it speakable, fit it to the speech route, queue the pieces that have words in them. */
  private say(chunk: string) {
    for (const piece of splitLong(stripInline(chunk))) {
      if (/[\p{L}\p{N}]/u.test(piece)) this.enqueue(piece)
    }
  }

  private enqueue(sentence: string) {
    const signal = this.controller.signal
    const agent = this.agent // the voice is the one speaking when the sentence came, not when its fetch starts
    this.pending += 1
    // The fetch starts as soon as one of the MAX_IN_FLIGHT slots is free (prefetch: the next sentences load while
    // this one plays); playback waits for its turn in the chain. A non-200, a network error and a body cut off
    // mid-read (the route times out after 20 s, even after a 200) all end in null, after one console.warn: the
    // browser voice speaks it. A stop() abort is not a failure and stays silent. A 204 is the team paused (app/api/tts):
    // false, nothing said and nothing shown as speaking.
    const audio = new Promise<Blob | null | false>((resolve) => {
      const start = () => {
        this.inFlight += 1
        fetch('/api/tts', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ text: sentence, ...(agent && { agent }) }),
          signal,
        })
          .then<Blob | false>((r) => {
            if (!r.ok) throw new Error(`status ${r.status}`)
            return r.status === 204 ? false : r.blob()
          })
          .catch((e: Error) => {
            if (!signal.aborted) console.warn('[speaker] /api/tts failed, using the browser voice:', e.message)
            return null
          })
          .then((blob) => {
            if (!signal.aborted) {
              // a live fetch hands its slot to the oldest waiting chunk; after stop() the counters were reset
              this.inFlight -= 1
              this.waiting.shift()?.()
            }
            resolve(blob)
          })
      }
      if (this.inFlight < MAX_IN_FLIGHT) start()
      else this.waiting.push(start)
    })
    // A throwing callback or browser voice must not strand the chain: the finally keeps pending honest, the catch
    // keeps the next sentence playing.
    this.queue = this.queue
      .then(async () => {
        if (signal.aborted) return
        const blob = await audio
        if (signal.aborted) return
        if (this.paused) await new Promise<void>((go) => this.resumers.push(go))
        if (signal.aborted) return
        try {
          if (blob === false) return
          if (!this.playing) {
            this.playing = true
            this.opts.onStart()
          }
          this.opts.onSentence?.(agent)
          if (blob) await this.playBlob(blob, signal)
          else await this.speakFallback(sentence, signal)
        } finally {
          if (!signal.aborted) {
            // after stop() the counters were reset; this clip is not part of them. onEnd also when nothing played (all
            // skipped while paused), or a turn_end that came while they loaded would leave the page on "thinking".
            this.pending -= 1
            if (this.pending <= 0) {
              this.playing = false
              this.pending = 0
              this.opts.onEnd()
            }
          }
        }
      })
      .catch(console.error)
  }

  private playBlob(blob: Blob, signal: AbortSignal) {
    if (this.opts.context) return this.playBuffer(blob, signal, this.opts.context)
    return new Promise<void>((resolve) => {
      const url = URL.createObjectURL(blob) // made at play time, so a clip that never plays leaves nothing to revoke
      const el = new Audio(url)
      this.clip = el
      const done = () => {
        signal.removeEventListener('abort', done)
        if (this.clip === el) this.clip = null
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

  /** Calls unlock this context in the Call tap; fresh HTMLAudio elements may be blocked on iPhone Safari. */
  private async playBuffer(blob: Blob, signal: AbortSignal, context: AudioContext) {
    const buffer = await context.decodeAudioData(await blob.arrayBuffer())
    if (signal.aborted || context.state === 'closed') return
    await context.resume()
    if (signal.aborted) return
    return new Promise<void>((resolve) => {
      const source = context.createBufferSource()
      source.buffer = buffer
      source.connect(context.destination)
      const done = () => {
        signal.removeEventListener('abort', stop)
        source.disconnect()
        resolve()
      }
      const stop = () => { try { source.stop() } catch {} done() }
      source.onended = done
      signal.addEventListener('abort', stop, { once: true })
      source.start()
    })
  }

  private speakFallback(text: string, signal: AbortSignal) {
    return new Promise<void>((resolve) => {
      if (typeof speechSynthesis === 'undefined') return resolve()
      const u = new SpeechSynthesisUtterance(text)
      this.utterance = u // held while it speaks: Chrome can garbage-collect an unreferenced one and never fire onend
      const done = () => {
        signal.removeEventListener('abort', done)
        if (this.utterance === u) this.utterance = null
        resolve()
      }
      u.onend = done
      u.onerror = done
      signal.addEventListener('abort', done, { once: true })
      speechSynthesis.speak(u)
    })
  }
}
