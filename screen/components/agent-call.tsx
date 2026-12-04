'use client'

import { useEffect, useRef, useState } from 'react'
import { Microphone01, MicrophoneOff01, Phone } from '@untitledui/icons'
import { Mark, type Agent } from '@/components/agent-orbit'
import { cx } from '@/lib/cx'
import { readLang, useT } from '@/lib/i18n'
import { CALL_AGENTS } from '@/lib/settings.mjs'
import { announce } from '@/lib/use-library'
import { Speaker } from '@/lib/speaker'

const MIME = 'audio/webm;codecs=opus'
const LANG_KEY = 'hgm-call-lang'
// When he counts as speaking. Tune these on his own mic and room: a real room is never the one on paper.
const TICK_MS = 50
const LOUD = 0.02 // mic level (RMS, 0 to 1) that counts as his voice
const LOUD_OVER_VOICE = 0.06 // higher while the agent speaks, so their own voice from the speakers does not cut them off
const SPEECH_MS = 150 // this long loud is speech, not a click
const PAUSE_MS = 700 // this long quiet after speech and his turn is over
const DROP_MS = 8000 // a recording with no speech in it is thrown away and begun again

type Status = 'connecting' | 'listening' | 'thinking' | 'speaking' | 'failed'
const LABEL: Record<Status, { en: string; vi: string }> = {
  connecting: { en: 'Connecting…', vi: 'Đang kết nối…' },
  listening: { en: 'Listening', vi: 'Đang nghe' },
  thinking: { en: 'Thinking…', vi: 'Đang nghĩ…' },
  speaking: { en: 'Speaking', vi: 'Đang nói' },
  failed: { en: 'Call unavailable', vi: 'Không gọi được' },
}
type CallLang = 'en' | 'vi'

/**
 * Call an agent by voice (lib/call.mjs; AnhTuan, 2026-12-04). The mic stays open: once he stops speaking for PAUSE_MS
 * the clip goes to /api/stt, its text to /api/call, and the reply is spoken sentence by sentence as it streams
 * (lib/speaker.ts). Speaking over the agent stops them. Nothing said here taps a card.
 */
export function AgentCall({ agent, group, sourceChat, onStart }: { agent: Agent; group?: string; sourceChat?: string; onStart?: () => void }) {
  const { lang: uiLang, t } = useT()
  const [on, setOn] = useState(false)
  const [status, setStatus] = useState<Status>('connecting')
  const [muted, setMuted] = useState(false)
  const [lang, setLang] = useState<CallLang>('en')
  const [heard, setHeard] = useState('')
  const [said, setSaid] = useState('')
  const [chat, setChat] = useState('')
  const [error, setError] = useState('')
  const audioRef = useRef<AudioContext | null>(null)
  const mutedRef = useRef(muted)
  const langRef = useRef(lang)
  useEffect(() => {
    mutedRef.current = muted
    langRef.current = lang
  })

  useEffect(() => {
    if (!on) return
    let live = true
    let stream: MediaStream | undefined
    const ctx = audioRef.current
    if (!ctx) return
    let rec: MediaRecorder | undefined
    let timer: ReturnType<typeof setInterval> | undefined
    let reply: AbortController | undefined
    let callId = ''
    let turnId = ''
    let asked = false // his words reached the agent, so speaking again talks over a reply and not over the transcription
    let keep = false
    let spoke = false
    let since = 0
    const speaker = new Speaker({
      context: ctx,
      onStart: () => live && setStatus('speaking'),
      onEnd: () => live && setStatus((s) => (s === 'speaking' ? 'listening' : s)),
    })
    speaker.agent = agent.id
    const post = (body: object, signal?: AbortSignal) =>
      fetch('/api/call', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ agent: agent.id, id: callId, group, chat: sourceChat, lang: langRef.current, ...body }), signal })

    const answer = async (clip: Blob) => {
      if (clip.size < 2000) return
      reply?.abort()
      speaker.stop()
      const mine = (reply = new AbortController())
      asked = false
      setStatus('thinking')
      try {
        const vi = readLang() === 'vi'
        const res = await fetch(`/api/stt?lang=${langRef.current}`, { method: 'POST', body: clip, headers: { 'content-type': clip.type }, signal: mine.signal })
        if (!res.ok) throw new Error((await res.text()) || (vi ? 'Không nghe rõ.' : 'Could not hear that.'))
        const { text } = (await res.json()) as { text: string }
        if (!text) return setStatus('listening')
        setHeard(text)
        setSaid('')
        setError('')
        asked = true
        turnId = crypto.randomUUID()
        const out = await post({ text, turnId }, mine.signal)
        if (!out.ok || !out.body) throw new Error(((await out.json().catch(() => null)) as { error?: string } | null)?.error ?? (vi ? 'Cuộc gọi bị ngắt.' : 'The call dropped.'))
        const reader = out.body.pipeThrough(new TextDecoderStream()).getReader()
        for (;;) {
          const { value, done } = await reader.read()
          if (done) break
          speaker.push(value)
          setSaid((s) => s + value)
        }
        speaker.flush()
        announce()
        if (!speaker.busy) setStatus('listening')
      } catch (e) {
        if (mine.signal.aborted || !live) return
        setError((e as Error).message)
        setStatus('listening')
      }
    }

    // One recording per turn of his; a new one begins the moment the last ends, so the start of a sentence is never lost.
    const begin = () => {
      if (!live || !stream) return
      const chunks: Blob[] = []
      const r = new MediaRecorder(stream, MediaRecorder.isTypeSupported(MIME) ? { mimeType: MIME } : undefined)
      r.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data)
      }
      r.onstop = () => {
        if (live && keep) void answer(new Blob(chunks, { type: r.mimeType }))
        begin()
      }
      keep = false
      spoke = false
      since = performance.now()
      rec = r
      r.start()
    }
    const end = (kept: boolean) => {
      if (rec?.state !== 'recording') return
      keep = kept
      rec.stop()
    }

    void (async () => {
      try {
        const started = await post({})
        if (!started.ok) throw new Error(readLang() === 'vi' ? 'Không bắt đầu được cuộc gọi.' : 'Could not start the call.')
        callId = ((await started.json()) as { id: string }).id
        if (!live) {
          void fetch(`/api/call?id=${callId}`, { method: 'DELETE', keepalive: true })
          return
        }
        setChat(callId)
        announce()
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
      } catch (e) {
        if (live) {
          setError(
            (e as DOMException).name === 'NotAllowedError'
              ? readLang() === 'vi'
                ? 'Trang này đang bị chặn quyền micro.'
                : 'The microphone is blocked for this page.'
              : (e as Error).message,
          )
          setStatus('failed')
        }
        if (callId) void fetch(`/api/call?id=${callId}`, { method: 'DELETE', keepalive: true }).catch(() => {})
        return
      }
      if (!live) return stream.getTracks().forEach((t) => t.stop())
      const meter = ctx.createAnalyser()
      meter.fftSize = 1024
      ctx.createMediaStreamSource(stream).connect(meter)
      const wave = new Float32Array(meter.fftSize)
      let loudFor = 0
      let lastLoud = 0
      setStatus('listening')
      begin()
      // ponytail: a level meter, not a speech model; a loud room reads as speech. Swap in a VAD model if it mishears turns.
      timer = setInterval(() => {
        meter.getFloatTimeDomainData(wave)
        let sum = 0
        for (const v of wave) sum += v * v
        const now = performance.now()
        const loud = !mutedRef.current && Math.sqrt(sum / wave.length) > (speaker.busy ? LOUD_OVER_VOICE : LOUD)
        loudFor = loud ? loudFor + TICK_MS : 0
        if (loud) lastLoud = now
        if (!spoke && loudFor >= SPEECH_MS) {
          spoke = true
          if (asked) {
            // he talks over the reply: the agent stops at once
            reply?.abort()
            void fetch('/api/call', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: callId, turnId }) }).catch(() => {})
            speaker.stop()
            setStatus('listening')
          }
        } else if (spoke && now - lastLoud > PAUSE_MS) end(true)
        else if (!spoke && !loudFor && now - since > DROP_MS) end(false)
      }, TICK_MS)
    })()

    return () => {
      live = false
      clearInterval(timer)
      end(false)
      stream?.getTracks().forEach((t) => t.stop())
      if (audioRef.current === ctx) audioRef.current = null
      void ctx.close()
      reply?.abort()
      speaker.stop()
      if (callId) void fetch(`/api/call?id=${callId}`, { method: 'DELETE', keepalive: true }).then(announce).catch(() => {})
    }
  }, [on, agent.id, group, sourceChat])

  if (!CALL_AGENTS.includes(agent.id)) return null
  const call = () => {
    onStart?.()
    // Resume in his tap, before any network await, so iPhone Safari can play the later TTS chunks.
    const context = new AudioContext()
    audioRef.current = context
    void context.resume().catch(() => {})
    const kept = localStorage.getItem(LANG_KEY)
    setLang(kept === 'vi' ? 'vi' : 'en')
    setStatus('connecting')
    setMuted(false)
    setHeard('')
    setSaid('')
    setError('')
    setChat('')
    setOn(true)
  }
  const pick = (l: CallLang) => {
    localStorage.setItem(LANG_KEY, l)
    setLang(l)
  }
  const pill = 'flex h-11 lg:h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-sm font-semibold outline-focus-ring focus-visible:outline-2'
  return (
    <div className="relative ml-3 shrink-0 py-2">
      <button
        type="button"
        onClick={on ? () => setOn(false) : call}
        title={on ? t(`End the call with ${agent.name}`, `Kết thúc cuộc gọi với ${agent.name}`) : t(`Call ${agent.name} and talk`, `Gọi và nói chuyện với ${agent.name}`)}
        className={cx(pill, on ? 'bg-error-solid text-white hover:bg-error-solid_hover' : 'text-secondary ring-1 ring-primary ring-inset hover:bg-primary_hover hover:text-primary')}
      >
        <Phone aria-hidden="true" className="size-4" />
        {on ? t('End call', 'Kết thúc') : t('Call', 'Gọi')}
      </button>
      {on && (
        <section aria-label={t(`Call with ${agent.name}`, `Cuộc gọi với ${agent.name}`)} className="fixed inset-x-4 bottom-4 z-50 flex max-h-[calc(100dvh-2rem)] flex-col gap-3 overflow-y-auto overscroll-contain rounded-xl border border-secondary bg-primary p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-lg lg:absolute lg:inset-x-auto lg:top-full lg:right-0 lg:bottom-auto lg:w-80 lg:max-h-[calc(100dvh-6rem)] lg:pb-4">
          <div className="flex items-center gap-3">
            <Mark agent={agent} className="size-12 shrink-0" state={status === 'speaking' ? 'speaking' : status === 'listening' && !muted ? 'listening' : undefined} />
            <div className="min-w-0">
              <p className="truncate text-md font-semibold text-primary">{agent.name}</p>
              <p role="status" className="text-sm text-tertiary">
                {muted && status === 'listening' ? t('Muted', 'Đã tắt mic') : LABEL[status][uiLang]}
              </p>
            </div>
          </div>
          <button type="button" onClick={() => setOn(false)} className={cx(pill, 'justify-center bg-error-solid text-white hover:bg-error-solid_hover lg:hidden')}>
            <Phone aria-hidden="true" className="size-4" /> {t('End call', 'Kết thúc')}
          </button>
          {chat && <a href={`/?chat=${chat}`} target="_blank" rel="noreferrer" className="text-sm font-semibold text-secondary underline">{t('Open saved Call', 'Mở cuộc gọi đã lưu')}</a>}
          {heard && (
            <p className="text-sm text-tertiary">
              <span className="font-semibold">{t('You:', 'Anh:')}</span> {heard}
            </p>
          )}
          {said && <p className="text-sm text-primary">{said}</p>}
          {error && (
            <p role="alert" className="text-sm text-error-primary">
              {error}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={muted}
              onClick={() => setMuted((m) => !m)}
              className={cx(pill, 'ring-1 ring-primary ring-inset', muted ? 'bg-secondary text-primary' : 'text-secondary hover:bg-primary_hover')}
            >
              {muted ? <MicrophoneOff01 aria-hidden="true" className="size-4" /> : <Microphone01 aria-hidden="true" className="size-4" />}
              {muted ? t('Unmute', 'Bật mic') : t('Mute', 'Tắt mic')}
            </button>
            {/* the language he speaks: Whisper is told it, since auto-detect hears him as Malay (lib/stt.ts) */}
            <div role="group" aria-label={t('Language you speak', 'Ngôn ngữ khi nói')} className="ml-auto flex rounded-lg ring-1 ring-primary ring-inset">
              {(['en', 'vi'] as const).map((l) => (
                <button key={l} type="button" aria-pressed={lang === l} onClick={() => pick(l)} className={cx(pill, 'px-2.5 uppercase', lang === l ? 'bg-secondary text-primary' : 'text-tertiary hover:text-secondary')}>
                  {l}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
