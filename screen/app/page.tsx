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

// Whether the browser has speech recognition never changes while the page is open, so there is nothing to subscribe to.
const noSubscribe = () => () => {}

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

  // Session and event stream.
  useEffect(() => {
    let es: EventSource | null = null
    let cancelled = false
    speaker.current = new Speaker({ onStart: () => setStatus('speaking'), onEnd: () => setStatus('idle') })
    fetch('/api/session', { method: 'POST' })
      .then((r) => r.json())
      .then(({ session: id }: { session: string }) => {
        if (cancelled) return
        es = new EventSource(`/api/events?session=${id}`)
        // The brain joins the stream only when the GET handler runs, so sending waits until the stream is open.
        es.onopen = () => setSession(id)
        es.onmessage = (m) => {
          const ev = JSON.parse(m.data) as { type: string; text?: string; result?: string; message?: string }
          if (ev.type === 'delta' && ev.text) {
            setTurns((t) => {
              const last = t[t.length - 1]
              if (last?.role === 'assistant') return [...t.slice(0, -1), { role: 'assistant', text: last.text + ev.text }]
              return [...t, { role: 'assistant', text: ev.text! }]
            })
            speaker.current?.push(ev.text)
          } else if (ev.type === 'turn_end') {
            speaker.current?.flush()
            // A turn with nothing speakable never fires onStart or onEnd, so nothing else would clear "thinking".
            if (!speaker.current?.busy) setStatus('idle')
          } else if (ev.type === 'error') {
            setBanner(ev.message ?? 'Something went wrong')
            setStatus('idle')
          }
        }
        es.onerror = () => setBanner('Lost the event stream. Reload the page.')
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
      setTurns((t) => [...t, { role: 'you', text: clean }])
      setStatus('thinking')
      const r = await fetch('/api/say', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ session, text: clean }),
      })
      if (r.status === 409) {
        setBanner('Still answering the last one. Try again in a moment.')
        setStatus('idle')
      } else if (!r.ok) {
        setBanner('Could not send that. Reload the page.')
        setStatus('idle')
      }
    },
    [session],
  )

  const startListening = useCallback(() => {
    if (!voiceOk || status === 'listening') return
    speaker.current?.stop()
    setInterim('')
    setStatus('listening')
    recognizer.current = new Recognizer({
      onInterim: setInterim,
      onFinal: (text) => {
        setInterim('')
        if (text) send(text)
        else setStatus('idle')
      },
      onError: (m) => {
        setBanner(m === 'not-allowed' ? 'Microphone blocked. Allow it in Chrome and reload.' : `Speech error: ${m}`)
        setStatus('idle')
      },
    })
    recognizer.current.start()
  }, [voiceOk, status, send])

  const stopListening = useCallback(() => {
    recognizer.current?.stop()
  }, [])

  // Hold space to talk, release to send. Ignored while typing in the text box.
  useEffect(() => {
    const typing = (e: KeyboardEvent) => (e.target as HTMLElement | null)?.tagName === 'INPUT'
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat && !typing(e)) {
        e.preventDefault()
        startListening()
      }
    }
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !typing(e)) {
        e.preventDefault()
        stopListening()
      }
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [startListening, stopListening])

  const newChat = () => {
    speaker.current?.stop()
    window.location.reload()
  }

  return (
    <main className="flex h-dvh flex-col bg-[#0b0f14] text-[#e6edf3]">
      {banner && <div className="bg-[#2a1f00] px-4 py-2 text-sm text-[#ffd602]">{banner}</div>}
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
        <p className="text-sm text-[#8b98a5]">{voiceOk ? LABEL[status] : 'Voice input needs Chrome. Type below.'}</p>
      </section>

      <div ref={listRef} className="mx-auto w-full max-w-2xl flex-1 overflow-y-auto px-6">
        {turns.map((t, i) => (
          <p key={i} className={`my-3 leading-relaxed ${t.role === 'you' ? 'text-[#8b98a5]' : 'text-[#e6edf3]'}`}>
            <span className="mr-2 text-xs uppercase tracking-wide text-[#55636f]">{t.role === 'you' ? 'You' : 'HGM'}</span>
            {t.text}
          </p>
        ))}
        {interim && <p className="my-3 italic text-[#8b98a5]">{interim}</p>}
      </div>

      <form
        className="mx-auto flex w-full max-w-2xl items-center gap-3 px-6 py-4"
        onSubmit={(e) => {
          e.preventDefault()
          send(draft)
          setDraft('')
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
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Or type here and press enter"
          className="h-12 flex-1 rounded-md border border-[#2b3540] bg-[#10161d] px-4 outline-none focus:border-[#0066de]"
        />
      </form>
    </main>
  )
}
