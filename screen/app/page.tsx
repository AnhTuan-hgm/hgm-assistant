'use client'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Speaker } from '@/lib/speaker'
import { Recognizer } from '@/lib/recognizer'

type Status = 'idle' | 'listening' | 'thinking' | 'speaking'
type Turn = { role: 'you' | 'assistant'; text: string }

const LABEL: Record<Status, string> = {
  idle: 'Hold space and talk',
  listening: 'Listening',
  thinking: 'Thinking',
  speaking: 'Speaking',
}

const CONNECTING = 'Still connecting. Try again in a moment.'

// Whether the browser has speech recognition never changes while the page is open, so there is nothing to subscribe to.
const noSubscribe = () => () => {}

// A reply ending, an error or a failed send must not knock the orb off "listening": the user is mid-press.
const keepListening = (next: Status) => (s: Status) => (s === 'listening' ? s : next)

export default function Page() {
  const [status, setStatus] = useState<Status>('idle')
  const [turns, setTurns] = useState<Turn[]>([])
  const [draft, setDraft] = useState('')
  const [interim, setInterim] = useState('')
  const [banner, setBanner] = useState('')
  const [session, setSession] = useState('')
  // The server and the first client render say yes; React corrects it right after hydration if the browser has no recognizer.
  const voiceOk = useSyncExternalStore(noSubscribe, Recognizer.supported, () => true)
  const speaker = useRef<Speaker | null>(null)
  const recognizer = useRef<Recognizer | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const turnOpen = useRef(false) // a turn has been sent and its turn_end has not come yet
  const muted = useRef(false) // barge-in: the rest of the interrupted reply is shown but not spoken

  // Session and event stream.
  useEffect(() => {
    let es: EventSource | null = null
    let cancelled = false
    speaker.current = new Speaker({
      onStart: () => setStatus(keepListening('speaking')),
      // Between spoken chunks the brain may still be at work (tools): that is "thinking", not idle.
      onEnd: () => setStatus(keepListening(turnOpen.current ? 'thinking' : 'idle')),
    })
    fetch('/api/session', { method: 'POST' })
      .then((r) => {
        if (!r.ok) throw new Error(`session ${r.status}`)
        return r.json()
      })
      .then(({ session: id }: { session: string }) => {
        if (cancelled) return
        es = new EventSource(`/api/events?session=${id}`)
        // The brain joins the stream only when the GET handler runs, so sending waits until the stream is open.
        es.onopen = () => {
          setSession(id)
          setBanner('') // a reconnect that worked should not keep saying "Reload the page"
        }
        es.onmessage = (m) => {
          const ev = JSON.parse(m.data) as { type: string; text?: string; result?: string; message?: string }
          if (ev.type === 'delta' && ev.text) {
            setTurns((t) => {
              const last = t[t.length - 1]
              if (last?.role === 'assistant') return [...t.slice(0, -1), { role: 'assistant', text: last.text + ev.text }]
              return [...t, { role: 'assistant', text: ev.text! }]
            })
            if (!muted.current) speaker.current?.push(ev.text)
          } else if (ev.type === 'turn_end') {
            turnOpen.current = false
            muted.current = false
            speaker.current?.flush()
            // A turn with nothing speakable never fires onStart or onEnd, so nothing else would clear "thinking".
            if (!speaker.current?.busy) setStatus(keepListening('idle'))
          } else if (ev.type === 'error') {
            turnOpen.current = false
            muted.current = false
            setBanner(ev.message ?? 'Something went wrong')
            setStatus(keepListening('idle'))
          }
        }
        es.onerror = () => setBanner('Lost the event stream. Reload the page.')
      })
      .catch(() => {
        if (!cancelled) setBanner('Could not start a session. Reload the page.')
      })
    return () => {
      cancelled = true
      es?.close()
      speaker.current?.stop()
    }
  }, [])

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight })
  }, [turns, interim])

  const send = useCallback(
    async (text: string) => {
      const clean = text.trim()
      if (!clean || !session) return
      speaker.current?.stop()
      setBanner('')
      const mine: Turn = { role: 'you', text: clean }
      setTurns((t) => [...t, mine])
      setStatus('thinking')
      turnOpen.current = true
      try {
        const r = await fetch('/api/say', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ session, text: clean }),
        })
        if (r.ok) {
          muted.current = false // the brain took it: a new turn, spoken again
          return
        }
        turnOpen.current = false
        if (r.status === 409) {
          // The brain is still on the last turn. Take the line back by identity, not as "the last entry": text of
          // that turn may have streamed in after our line while the request was out. Then hand the words back.
          setTurns((t) => t.filter((x) => x !== mine))
          setDraft(clean)
          setBanner('Still answering the last one. Try again in a moment.')
        } else {
          setBanner('Could not send that. Reload the page.')
        }
      } catch {
        turnOpen.current = false
        setBanner('Could not reach the server. Reload the page.')
      }
      setStatus(keepListening('idle'))
    },
    [session],
  )

  const startListening = useCallback(() => {
    if (!voiceOk || status === 'listening') return
    if (!session) {
      setBanner(CONNECTING)
      return
    }
    setBanner('')
    // Talking over a reply: silence what is queued or playing and keep the rest of that reply off the speaker.
    if (speaker.current?.busy) {
      speaker.current.stop()
      muted.current = true
    }
    // Where the orb settles when the press ends without a send: reply already coming out, brain at work, or idle.
    const rest = (): Status => (speaker.current?.busy ? 'speaking' : turnOpen.current ? 'thinking' : 'idle')
    setInterim('')
    setStatus('listening')
    recognizer.current = new Recognizer({
      onInterim: setInterim,
      onFinal: (text) => {
        setInterim('')
        if (text) send(text)
        else setStatus(rest())
      },
      onError: (m) => {
        setBanner(m === 'not-allowed' ? 'Microphone blocked. Allow it in Chrome and reload.' : `Speech error: ${m}`)
        setStatus(rest())
      },
    })
    recognizer.current.start()
  }, [voiceOk, status, session, send])

  const stopListening = useCallback(() => {
    recognizer.current?.stop()
  }, [])

  // Hold space to talk, release to send. Ignored while typing in the text box.
  useEffect(() => {
    const typing = (e: KeyboardEvent) => (e.target as HTMLElement | null)?.tagName === 'INPUT'
    const down = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || typing(e)) return
      e.preventDefault() // also for auto-repeat, or the held key scrolls the page
      if (!e.repeat) startListening()
    }
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !typing(e)) {
        e.preventDefault()
        stopListening()
      }
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', stopListening) // a keyup lost to a focus change must not leave the mic open
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', stopListening)
    }
  }, [startListening, stopListening])

  const newChat = () => {
    speaker.current?.stop()
    window.location.reload()
  }

  return (
    <main className="flex h-dvh flex-col bg-[#0b0f14] text-[#e6edf3]">
      {/* Always in the page, so a screen reader announces the text when it appears. */}
      <div aria-live="polite" className={banner ? 'bg-[#2a1f00] px-4 py-2 text-sm text-[#ffd602]' : undefined}>
        {banner}
      </div>
      <header className="flex items-center justify-between px-6 py-4">
        <span className="text-sm text-[#8b98a5]">HGM screen</span>
        <button onClick={newChat} className="rounded-md border border-[#2b3540] px-3 py-1 text-sm text-[#8b98a5] hover:border-[#0066de] hover:text-[#e6edf3]">
          New chat
        </button>
      </header>

      <section className="flex flex-col items-center gap-3 py-6">
        <div
          data-state={status}
          className="hgm-orb h-28 w-28 rounded-full"
          style={{
            background:
              status === 'listening'
                ? 'radial-gradient(circle at 35% 35%, #ff8a65, #c62828 70%)'
                : status === 'speaking'
                  ? 'radial-gradient(circle at 35% 35%, #4da3ff, #0066de 70%)'
                  : status === 'thinking'
                    ? 'radial-gradient(circle at 35% 35%, #cfd8dc, #546e7a 70%)'
                    : 'radial-gradient(circle at 35% 35%, #2b3540, #151b22 70%)',
          }}
        />
        <p aria-live="polite" className="text-sm text-[#8b98a5]">
          {voiceOk ? LABEL[status] : 'Voice input needs Chrome. Type below.'}
        </p>
      </section>

      <div ref={listRef} className="mx-auto w-full max-w-2xl flex-1 overflow-y-auto px-6">
        {turns.map((t, i) => (
          <p key={i} className={`my-3 whitespace-pre-wrap leading-relaxed ${t.role === 'you' ? 'text-[#8b98a5]' : 'text-[#e6edf3]'}`}>
            <span className="mr-2 text-xs uppercase tracking-wide text-[#78879a]">{t.role === 'you' ? 'You' : 'HGM'}</span>
            {t.text}
          </p>
        ))}
        {interim && <p className="my-3 italic text-[#8b98a5]">{interim}</p>}
      </div>

      <form
        className="mx-auto flex w-full max-w-2xl items-center gap-3 px-6 py-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (!draft.trim()) return
          if (!session) {
            setBanner(CONNECTING) // keep the words: the stream is not open yet
            return
          }
          send(draft)
          setDraft('')
          inputRef.current?.blur() // so Space talks again without a click
        }}
      >
        <button
          type="button"
          onPointerDown={startListening}
          onPointerUp={stopListening}
          onPointerLeave={stopListening}
          disabled={!voiceOk}
          className="h-12 w-12 shrink-0 rounded-full bg-[#1a222b] text-lg hover:bg-[#243040] disabled:opacity-40"
          aria-label="Hold to talk"
        >
          🎙
        </button>
        <input
          ref={inputRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          aria-label="Message"
          placeholder="Or type here and press enter"
          className="h-12 flex-1 rounded-md border border-[#2b3540] bg-[#10161d] px-4 outline-none focus:border-[#0066de]"
        />
      </form>
    </main>
  )
}
