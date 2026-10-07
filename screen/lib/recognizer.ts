'use client'

type Opts = { onInterim: (text: string) => void; onFinal: (text: string) => void; onError: (message: string) => void }

type SR = {
  continuous: boolean
  interimResults: boolean
  lang: string
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}

function ctor(): (new () => SR) | null {
  const w = window as unknown as { webkitSpeechRecognition?: new () => SR; SpeechRecognition?: new () => SR }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

/** Push-to-talk wrapper over Chrome speech recognition. start() listens, stop() finalises and calls onFinal once. */
export class Recognizer {
  private rec: SR | null = null
  private finalText = ''
  private interim = ''
  private active = false

  static supported() {
    return typeof window !== 'undefined' && ctor() !== null
  }

  constructor(private opts: Opts) {}

  start() {
    const C = ctor()
    if (!C || this.active) return
    const rec = new C()
    rec.continuous = true
    rec.interimResults = true
    rec.lang = 'en-US'
    this.finalText = ''
    this.interim = ''
    rec.onresult = (e) => {
      let interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]
        if (r.isFinal) this.finalText += r[0].transcript + ' '
        else interim += r[0].transcript
      }
      this.interim = interim
      this.opts.onInterim((this.finalText + interim).trim())
    }
    rec.onerror = (e) => {
      if (e.error !== 'no-speech' && e.error !== 'aborted') this.opts.onError(e.error)
    }
    rec.onend = () => {
      this.active = false
      const text = (this.finalText + this.interim).trim()
      this.rec = null
      this.opts.onFinal(text)
    }
    this.rec = rec
    this.active = true
    rec.start()
  }

  stop() {
    this.rec?.stop()
  }
}
