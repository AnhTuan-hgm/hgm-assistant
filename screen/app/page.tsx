'use client'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import Image from 'next/image'
import { AlertCircle, AlertTriangle, Check, CheckCircle, Copy01, Edit05, InfoCircle, Microphone01, Paperclip, PauseCircle, PlayCircle, RefreshCw01 } from '@untitledui/icons'
import { Tray, TurnMedia, uploadOne, useUploads } from '@/components/attachments'
import { DraftCard, type Proposal as ChatProposal } from '@/components/draft-card'
import { FixCard, Progress, type FixProposal, type Usual } from '@/components/fix-card'
import { PushCard, type PushProposal } from '@/components/push-card'
import { StepCard, type StepProposal } from '@/components/step-card'
import { CommandCard, type CommandProposal } from '@/components/command-card'
import { Tips } from '@/components/tips'
import { cx } from '@/lib/cx'
import { retryFace } from '@/lib/face.mjs'
import { inlineParts } from '@/lib/inline.mjs'
import { AGENTS, REFRESH_ASK, chatTint, faceOf, speakerOf, workLine } from '@/lib/agents.mjs'
import { newestLine, planOf } from '@/lib/proposal.mjs'
import { Speaker } from '@/lib/speaker'
import { Recognizer } from '@/lib/recognizer'
import { QUEUE_DRAG, fromRow, inTab, toRow, type QueueItem, type QueuedRef, type ShareWindow } from '@/lib/frame'
import { announce, send as sendJson } from '@/lib/use-library'

type Status = 'idle' | 'listening' | 'thinking' | 'speaking'
type Proposal = ChatProposal | FixProposal | PushProposal | StepProposal | CommandProposal
/**
 * A fix job or work turn under way (lib/brain.mjs `run`): since when, how long such jobs usually take (lib/estimate.mjs),
 * and a fix job's title, its ask as his to-do names it (lib/proposal.mjs fixTitle).
 */
type Run = { since: string; usual: Usual | null; title?: string }
// `steps`: how much of a code change job's text is its working notes, before the summary (lib/brain.mjs, turn_end).
// `run`: the fix job or work turn this bubble is, while it runs; `job`: how it ended, `title` what it was (Job).
// `replies`: the short answers it asks him for, one-tap buttons under it while it is the last turn (lib/proposal.mjs).
// `edited`: when he last edited his line (EditBox; lib/brain.mjs edit).
type Turn = {
  role: 'you' | 'assistant'
  text: string
  replies?: string[]
  proposal?: Proposal
  media?: string[]
  at?: string
  edited?: string
  steps?: number
  later?: boolean
  run?: Run
  job?: 'done' | 'stopped'
  title?: string
}

/** When a turn was said, beside it (AnhTuan's Loom, 2026-10-28: "the time of when Leo or everybody reply"); the day too when not today. */
const said = (iso: string) => {
  const d = new Date(iso)
  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  return d.toDateString() === new Date().toDateString() ? time : `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${time}`
}

const LABEL: Record<Status, string> = {
  idle: 'Tap the photo or hold space',
  listening: 'Listening',
  thinking: 'Thinking',
  speaking: 'Speaking',
}

const CONNECTING = 'Still connecting. Try again in a moment.'

// In the TEAM orbit's frame the photo and its label are hidden, so the conversation says what the voice is doing
// (AnhTuan's Loom, 2026-10-23: "can we have something so it gives me feedback").
const ORBIT_LABEL: Partial<Record<Status, string>> = {
  listening: 'Listening… tap the mic again, or let go, to send',
  thinking: 'Thinking…',
  speaking: 'Speaking…',
}

// Outside the tab row, a reply that lands while this Chrome tab is hidden marks the tab's title until he comes back.
const DONE = '🟢 '

/** Their face beside a reply (`faceOf`), so each one speaks in their own face as well as voice. */
function WithFace({ who, children }: { who: (typeof AGENTS)[number] | null; children: ReactNode }) {
  if (!who) return <>{children}</>
  return (
    <div className="flex items-end gap-2">
      <img src={`/agents/${who.id}.webp`} alt="" onError={retryFace} className="mb-0.5 size-7 shrink-0 rounded-full object-cover" />
      {children}
    </div>
  )
}

/**
 * His newest message as a box with its words, for Edit beside its time (AnhTuan's Loom to Olivia, 2026-12-01: his
 * "Padding quá to" could not be changed while its video was watched). Enter saves and Shift+Enter starts a new line, as in
 * the message box; Esc cancels.
 */
function EditBox({ text, onSave, onCancel }: { text: string; onSave: (words: string) => Promise<void>; onCancel: () => void }) {
  const [words, setWords] = useState(text)
  const [saving, setSaving] = useState(false)
  const ref = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const el = ref.current
    el?.focus()
    el?.setSelectionRange(el.value.length, el.value.length) // the caret at the end, where a correction usually goes
  }, [])
  const save = async () => {
    if (!words.trim() || saving) return
    setSaving(true)
    await onSave(words)
    setSaving(false)
  }
  const button = 'h-8 cursor-pointer rounded-lg px-3 text-sm font-semibold outline-focus-ring focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-default disabled:opacity-40'
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void save()
      }}
      className="flex w-full max-w-[85%] flex-col gap-2 rounded-2xl rounded-br-md bg-primary p-2 shadow-xs ring-1 ring-secondary focus-within:ring-2 focus-within:ring-brand"
    >
      <textarea
        ref={ref}
        rows={1}
        value={words}
        onChange={(e) => setWords(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault()
            return onCancel()
          }
          if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
          e.preventDefault()
          void save()
        }}
        aria-label="Edit your message"
        className="field-sizing-content max-h-52 min-w-0 resize-none bg-transparent px-1.5 py-1 text-md text-primary outline-hidden orbit:text-sm"
      />
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className={cx(button, 'text-secondary ring-1 ring-primary ring-inset hover:bg-primary_hover hover:text-primary')}>
          Cancel
        </button>
        <button type="submit" disabled={!words.trim() || saving} className={cx(button, 'bg-brand-solid text-primary_on-brand hover:bg-brand-solid_hover')}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </form>
  )
}

// The ring around the avatar says what the screen is doing.
const RING: Record<Status, string> = {
  idle: 'ring-1 ring-primary',
  listening: 'ring-4 ring-error',
  thinking: 'ring-4 ring-primary',
  speaking: 'ring-4 ring-brand',
}

// Whether the browser has speech recognition never changes while the page is open, so there is nothing to subscribe to.
const noSubscribe = () => () => {}

// A reply ending, an error or a failed send must not knock the orb off "listening": the user is mid-press.
const keepListening = (next: Status) => (s: Status) => (s === 'listening' ? s : next)

// Open or close the turn, and tell the tab row, which shows a working dot on a tab while its turn is open.
function setOpen(turnOpen: { current: boolean }, open: boolean) {
  turnOpen.current = open
  toRow({ type: 'hgm-busy', busy: open })
}

// A reply's **bold**, ==highlight==, `code` and links, so he can scan it; the speaker strips the same marks before speaking.
function Rich({ text }: { text: string }) {
  return inlineParts(text).map((p, i) =>
    p.kind === 'bold' ? (
      <strong key={i} className="font-semibold text-primary">
        {p.text}
      </strong>
    ) : p.kind === 'mark' ? (
      <mark key={i} className="rounded bg-[#f5b83d]/30 px-1 font-medium text-primary">
        {p.text}
      </mark>
    ) : p.kind === 'code' ? (
      <code key={i} className="rounded bg-tertiary px-1 text-sm">
        {p.text}
      </code>
    ) : p.kind === 'link' ? (
      <a key={i} href={p.href} target="_blank" rel="noreferrer" className="break-all text-brand-secondary underline underline-offset-2 hover:text-brand-secondary_hover">
        {p.text}
      </a>
    ) : (
      p.text
    ),
  )
}

// A reply laid out like a document, so he sees the key point first and can scan the rest (AnhTuan's Loom, 2026-10-28:
// "think smart the format like Google Doc ... the key point and the second key point, so easy for me to scan"): headings,
// bullets and numbers with a hanging indent, a gap where a paragraph ends. A line that starts "Your turn:" is something
// only he can do, so it stands out (AnhTuan's Loom, 2026-10-28: "if anything you need me to take action, please
// highlight it").
const YOUR_TURN = /^\s*(?:[-*]\s+)?(?:\*\*)?your turn:(?:\*\*)?\s*/i
// A line marked for his attention, a success or useful context, in Untitled UI's alert colours (AnhTuan's Loom of
// 2026-11-09, 8:40 PM: "let me know what important need to pay attention, what success and what information"): the
// brain starts it "> [!warning]", "> [!success]", "> [!info]" or "> [!danger]" (lib/brain.mjs DOC_STYLE); the lines
// after it that start with ">" belong to it.
const CALLOUT = /^\s*>?\s*\[!(success|warning|danger|info)\]\s*/i
const CALLOUTS = {
  success: { label: 'Success', icon: CheckCircle, box: 'bg-utility-green-50 ring-utility-green-200', mark: 'text-utility-green-600' },
  warning: { label: 'Needs attention', icon: AlertTriangle, box: 'bg-utility-yellow-50 ring-utility-yellow-200', mark: 'text-utility-yellow-600' },
  danger: { label: 'Problem', icon: AlertCircle, box: 'bg-utility-red-50 ring-utility-red-200', mark: 'text-utility-red-600' },
  // the AI Team app's lavender card (its chat.jsx ACCENT tone, Sophia's violet; 2026-11-25)
  info: { label: 'Info', icon: InfoCircle, box: 'bg-brand-50 ring-brand-200 dark:bg-brand-500/10 dark:ring-brand-400/20', mark: 'text-brand-800 dark:text-brand-300' },
} as const
const FENCE = /^\s*```/
const HEADING = /^\s*(#{1,6})\s+(.+)$/
const ITEM = /^(\s*)(?:([-*•])|(\d+)[.)])\s+(.*)$/
function Reply({ text }: { text: string }) {
  const lines = text.split('\n')
  const out = []
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    // a fenced block is code he pastes somewhere; one still streaming in (not closed yet) shows as text until it closes
    const close = FENCE.test(line) ? lines.findIndex((l, j) => j > i && /^\s*```\s*$/.test(l)) : -1
    if (close > i) {
      out.push(<Code key={i} lang={line.trim().slice(3)} code={lines.slice(i + 1, close).join('\n')} />)
      i = close
      continue
    }
    const turn = YOUR_TURN.exec(line)
    const head = HEADING.exec(line)
    const item = ITEM.exec(line)
    const callout = CALLOUT.exec(line)
    if (!line.trim()) out.push(<div key={i} aria-hidden="true" className="h-2" />)
    else if (callout) {
      const c = CALLOUTS[callout[1].toLowerCase() as keyof typeof CALLOUTS]
      let end = i + 1
      while (end < lines.length && /^\s*>/.test(lines[end]) && !CALLOUT.test(lines[end])) end++
      const rest = lines.slice(i + 1, end).map((l) => l.replace(/^\s*>\s?/, ''))
      out.push(
        <div key={i} className={cx('my-1.5 flex gap-2.5 rounded-lg px-3 py-2 text-md text-primary ring-1 ring-inset', c.box)}>
          <c.icon aria-hidden="true" className={cx('mt-0.5 size-5 shrink-0', c.mark)} />
          <div className="min-w-0 flex-1">
            <span className="sr-only">{c.label}: </span>
            <Rich text={line.slice(callout[0].length)} />
            {rest.length > 0 && <Reply text={rest.join('\n')} />}
          </div>
        </div>,
      )
      i = end - 1
    }
    else if (turn) {
      // the options a Your turn line lists under it stay in its box (AnhTuan's Loom, 2026-11-03)
      const end = turnEnd(lines, i)
      out.push(
        <div key={i} className="my-1.5 rounded-lg border-l-4 border-[#f5b83d] bg-[#f5b83d]/12 px-3 py-2 text-md font-medium text-primary">
          <span className="mr-2 rounded bg-[#f5b83d] px-1.5 py-0.5 text-xs font-bold tracking-wide text-black uppercase">Your turn</span>
          <Rich text={line.slice(turn[0].length)} />
          {end > i + 1 && <Reply text={lines.slice(i + 1, end).join('\n')} />}
        </div>,
      )
      i = end - 1
    }
    else if (head)
      out.push(
        <div key={i} role="heading" aria-level={Math.min(head[1].length + 2, 6)} className={cx('mt-3 mb-1 font-semibold text-primary first:mt-0', head[1].length < 3 ? 'text-lg' : 'text-md')}>
          <Rich text={head[2]} />
        </div>,
      )
    else if (item)
      out.push(
        <div key={i} className={cx('my-0.5 flex gap-2', item[1].length >= 2 && 'ml-5')}>
          <span className={cx('shrink-0 text-right', item[3] ? 'min-w-5 font-semibold text-brand-secondary' : 'w-3 text-tertiary')}>{item[3] ? `${item[3]}.` : '•'}</span>
          <div className="min-w-0 flex-1">
            <Rich text={item[4]} />
          </div>
        </div>,
      )
    else
      out.push(
        <div key={i}>
          <Rich text={line} />
        </div>,
      )
  }
  return out
}

// A code change job's progress lines ("Checking git state now.") folded above its summary, which is what he reads
// (AnhTuan's Loom, 2026-10-28: "when I read this, it's hard for me to understand"). The name label stays outside.
function Steps({ text }: { text: string }) {
  const label = /^\*\*[^*\n]+:\*\*\s*/.exec(text)?.[0] ?? ''
  return (
    <>
      {label && <Rich text={label.trim()} />}
      <details className="mt-1 mb-2 text-sm text-tertiary">
        <summary className="cursor-pointer rounded outline-focus-ring select-none hover:text-primary focus-visible:outline-2">Working notes</summary>
        <div className="mt-1 border-l-2 border-secondary pl-3">
          <Reply text={text.slice(label.length).trim()} />
        </div>
      </details>
    </>
  )
}

const LABEL_MARK = /^\*\*[^*\n]+:\*\*\s*/ // the name a job streams under, "**Mike:** " (lib/brain.mjs)
const PR_LINK = /https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/pull\/\d+/
/** How a finished job's line opens: Done, unless it says it is not, or it stopped on an error. */
const headOf = (t: Turn) => (/^\s*(?:\*\*)?not done/i.test(t.text.replace(LABEL_MARK, '')) ? 'Not done' : t.job === 'stopped' ? 'Stopped' : 'Done')
/** Its PR: the Push live card's, else the first PR link it gives. */
const prOf = (t: Turn) => (t.proposal && 'pr' in t.proposal ? t.proposal.pr : PR_LINK.exec(t.text)?.[0]) ?? ''
/** Where a Your turn line's options end: the list items and indented lines under it, up to a blank line, heading or plain line. */
const turnEnd = (lines: string[], i: number) => {
  let end = i + 1
  while (end < lines.length && (ITEM.test(lines[end]) || /^\s+\S/.test(lines[end])) && !YOUR_TURN.test(lines[end]) && !HEADING.test(lines[end])) end++
  return end
}
/** The Your turn lines of a report, each with the options under it (the spoken line and the box both read this). */
const yourTurns = (text: string) => {
  const lines = text.split('\n')
  const keep: string[] = []
  for (let i = 0; i < lines.length; i++) {
    if (!YOUR_TURN.test(lines[i])) continue
    const end = turnEnd(lines, i)
    keep.push(...lines.slice(i, end))
    i = end - 1
  }
  return keep.join('\n')
}

/**
 * A fix job or work turn (AnhTuan's Loom, 2026-10-30): a progress bar while it runs, with its numbered plan and the newest
 * line it wrote open under it (his Loom of Luke's work turn, 2026-11-10: a bar and "Thinking…" said nothing of the work);
 * once it ends, one line, Done and its PR, then his Your turn lines. The rest of the report folds under Details, closed;
 * its cards show under it as always. A fix job's title heads its bar and sits on its Done line before the PR, one line
 * cut short (AnhTuan's Loom, 2026-10-30: the bar said only "58%" and "About 51 min").
 */
function Job({ turn }: { turn: Turn }) {
  const title = turn.run?.title ?? turn.title
  const body = turn.text.replace(LABEL_MARK, '').trim()
  const details = body && (
    <details className="mt-1 text-sm text-tertiary">
      <summary className="cursor-pointer rounded outline-focus-ring select-none hover:text-primary focus-visible:outline-2">Details</summary>
      <div className="mt-1 border-l-2 border-secondary pl-3">
        <Reply text={body} />
      </div>
    </details>
  )
  if (turn.run) {
    const plan = planOf(body)
    const now = newestLine(body, plan)
    return (
      <>
        {title && (
          <p title={title} className="truncate pt-1 font-semibold text-primary">
            {title}
          </p>
        )}
        <Progress run={turn.run} />
        {plan.length > 0 && (
          <ol className="mt-1 list-decimal space-y-0.5 pl-5 text-sm text-secondary marker:text-tertiary">
            {plan.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        )}
        {now && (
          <p className="mt-1.5 text-sm text-secondary">
            <span className="font-semibold text-tertiary">Now: </span>
            <Rich text={now} />
          </p>
        )}
        {details}
      </>
    )
  }
  const pr = prOf(turn)
  const asks = yourTurns(body)
  return (
    <>
      <p className="flex gap-1.5 font-semibold text-primary">
        <span className="shrink-0">{headOf(turn)}</span>
        {title && (
          <>
            <span className="shrink-0">·</span>
            <span title={title} className="truncate">
              {title}
            </span>
          </>
        )}
        {pr && (
          <>
            <span className="shrink-0">·</span>
            <a href={pr} target="_blank" rel="noreferrer" className="shrink-0 text-brand-secondary underline underline-offset-2 hover:text-brand-secondary_hover">
              PR #{pr.split('/').pop()}
            </a>
          </>
        )}
      </p>
      {asks && <Reply text={asks} />}
      {details}
    </>
  )
}

// What a reply says without its working notes: what Play reads. For a finished job, its visible lines; a running one has none.
const summaryOf = (t: Turn) =>
  t.run ? '' : t.job ? [`${headOf(t)}.`, yourTurns(t.text)].filter(Boolean).join('\n') : t.steps ? t.text.slice(t.steps) : t.text

// Code, SQL or a command in a box with its own Copy, so the ``` lines never come along when he pastes it (AnhTuan's
// Loom, 2026-10-28: "put a copy button or something like that, that I can copy and paste").
function Code({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <span className="my-1.5 block rounded-lg bg-tertiary">
      <span className="flex items-center justify-between py-1 pr-1 pl-3 text-xs text-tertiary">
        {lang || 'code'}
        <button
          type="button"
          onClick={() =>
            navigator.clipboard.writeText(code).then(() => {
              setCopied(true)
              setTimeout(() => setCopied(false), 1500)
            })
          }
          className="flex cursor-pointer items-center gap-1 rounded-md px-2 py-1 font-semibold text-secondary outline-focus-ring hover:bg-white/8 hover:text-primary focus-visible:outline-2"
        >
          {copied ? <Check aria-hidden="true" className="size-3.5" /> : <Copy01 aria-hidden="true" className="size-3.5" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </span>
      <code className="block px-3 pb-2.5 font-mono text-sm break-words whitespace-pre-wrap">{code}</code>
    </span>
  )
}

export default function Page() {
  const [status, setStatus] = useState<Status>('idle')
  const [paused, setPaused] = useState(false) // the spoken reply is on hold (Pause button)
  const [voiceAgent, setVoiceAgent] = useState('') // the AI team agent whose voice is speaking (Speaker onSentence)
  const [turns, setTurns] = useState<Turn[]>([])
  const last = turns.findLast((t) => t.role === 'assistant' && t.text)
  const lastReply = last ? summaryOf(last) : '' // what Play reads again when idle
  const play = useRef(() => {}) // the Play button's action, for the TEAM orbit's own Play button (hgm-play)
  const listen = useRef((on: boolean) => void on) // the AI page's double-click on an agent (hgm-listen)
  const queueSend = useRef<(q: QueuedRef) => Promise<void>>(async () => {}) // the AI page's Send now on a queue item (hgm-queue-send)
  const [playing, setPlaying] = useState<number | null>(null) // the reply a per-reply Play started; null is the live one
  const lastIndex = turns.findLastIndex((t) => t.role === 'assistant' && t.text)
  const [draft, setDraft] = useState('')
  const newest = turns.findLastIndex((t) => t.role === 'you') // his newest message, the one Edit is on
  const [editing, setEditing] = useState('') // the `at` of his line open in its EditBox; '' when none is
  const [interim, setInterim] = useState('')
  const [banner, setBanner] = useState('')
  const [session, setSession] = useState('')
  const [note, setNote] = useState('') // "Watching the video…" while the server works on an attachment before the brain answers
  const [dropping, setDropping] = useState(false) // files are being dragged over the page
  const fileRef = useRef<HTMLInputElement>(null)
  const { tray, trayRef, setTray, uploading, upload, accept } = useUploads(setBanner)
  // The server and the first client render say yes; React corrects it right after hydration if the browser has no recognizer.
  const voiceOk = useSyncExternalStore(noSubscribe, Recognizer.supported, () => true)
  const speaker = useRef<Speaker | null>(null)
  const recognizer = useRef<Recognizer | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const turnOpen = useRef(false) // a turn has been sent and its turn_end has not come yet
  const muted = useRef(false) // barge-in: the rest of the interrupted reply is shown but not spoken
  const nextBubble = useRef(false) // a turn_end with more: claude's answer to a line sent mid-reply starts its own bubble
  const running = useRef<Run | null>(null) // a fix job or work turn under way here: its bubble is a bar, and unspoken (Job)
  const chatAgent = useRef('') // this chat's AI team agent, whose voice its replies speak in (lib/agents.mjs voiceFor)
  // whose photo the empty chat shows: the agent's, '' for his own, null until the session says (AnhTuan's Loom, 2026-10-30:
  // Sophia's empty chat showed his photo)
  const [face, setFace] = useState<string | null>(null)
  // An agent's chats, their Work chats too, in a light tint of their face; a meeting room (a chat of its chair's) and a
  // chat with no agent keep the surface (AnhTuan's Loom, 2026-11-26; lib/agents.mjs chatTint, app/globals.css .chat-tint).
  const [inRoom, setInRoom] = useState(false)
  const tint = face && !inRoom ? chatTint(face) : null
  const pinned = useRef(true) // the transcript is scrolled to within 80 px of its end, so new text follows
  const rowFront = useRef(true) // in the tab row (/tabs), only the tab in front speaks; a hidden one still finishes its reply
  const owner = useRef(true) // this page holds the voice; see below
  const claim = useRef(() => {})

  // One voice across every screen page, tabs of the tab row, Chrome tabs and windows alike: the page he used last
  // speaks, and the others stop. Hiding a page keeps its voice, so going to Gmail does not cut the reply off.
  useEffect(() => {
    const me = crypto.randomUUID()
    const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('hgm-voice')
    if (channel)
      channel.onmessage = (e) => {
        if (e.data === me) return
        // the tab row's Pause team (components/tabs-shell.tsx): hold the reply where it is, as Pause does; Play goes on
        if (e.data === 'hold') return speaker.current?.pause()
        owner.current = false
        speaker.current?.stop()
      }
    claim.current = () => {
      owner.current = true
      channel?.postMessage(me)
    }
    const seen = () => {
      if (!document.hidden && document.title.startsWith(DONE)) document.title = document.title.slice(DONE.length)
      if (!document.hidden && rowFront.current) claim.current()
    }
    seen()
    document.addEventListener('visibilitychange', seen)
    const offRow = fromRow((m) => {
      if (m.type === 'hgm-play') return play.current()
      if (m.type === 'hgm-listen') return listen.current(m.on)
      if (m.type === 'hgm-queue-send') return void queueSend.current(m)
      if (m.type !== 'hgm-active') return // the bell's hgm-hear is the AI page's (components/agent-orbit.tsx)
      const active = m.active
      const was = rowFront.current
      rowFront.current = active
      if (!active) speaker.current?.stop()
      else if (!was) seen()
    })
    return () => {
      offRow()
      document.removeEventListener('visibilitychange', seen)
      channel?.close()
    }
  }, [])

  // Session and event stream, the stream only while this page's tab is in front (hgm-active, lib/frame.ts): every open
  // chat page held one, and Chrome keeps six connections to http://localhost:2222, so with six chat tabs loaded the AI
  // page's faces and reads waited for good (AnhTuan's screenshot, 2026-12-01: "no avatar display"). Behind, the stream
  // closes; in front again, the page opens its chat's session again with its turns, as a brain closes a minute after its
  // last stream (lib/brain.mjs IDLE_MS): a reply that ended meanwhile shows, and one still coming carries on (its hello).
  useEffect(() => {
    let es: EventSource | null = null
    let cancelled = false
    speaker.current = new Speaker({
      onStart: () => setStatus(keepListening('speaking')),
      // Between spoken chunks the brain may still be at work (tools): that is "thinking", not idle.
      onEnd: () => {
        setPlaying(null)
        setStatus(keepListening(turnOpen.current ? 'thinking' : 'idle'))
      },
      onPause: setPaused,
      onSentence: setVoiceAgent,
    })
    // `?chat=<id>` reopens a chat; no id starts a new one, with `?agent=<id>` one of the AI team (lib/agents.mjs), and with
    // `?group=<id>` one the server puts in that group when it is first saved, even if this page is gone by then.
    const open = (chat: string | null, agent: string | null = null, group: string | null = null) =>
      fetch('/api/session', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(chat ? { chat } : { ...(agent && { agent }), ...(group && { group }) }),
      })
    const params = new URLSearchParams(window.location.search)
    const agentParam = params.get('agent')
    let chat = params.get('chat') ?? '' // this page's chat: its address's, then its session's
    // `?group=<id>` (a group's New chat): the new chat joins that group once its first reply is saved.
    let joinGroup = chat ? null : params.get('group')
    let joined = false // the first hello came: later ones are reconnects of this page's own stream
    let away = false // the tab is behind (hgm-active): no stream then
    let opening = false // a session is on its way
    let poll: ReturnType<typeof setInterval> | undefined
    // The stream dropped; its banner goes once a reconnect works, its own or the next one in front, any other banner stays.
    let lost = false
    const stream = (id: string) => {
      joined = false // the turns were just set: a turn under way shows again from its hello
      es = new EventSource(`/api/events?session=${id}`)
      // The brain joins the stream only when the GET handler runs, so sending waits until the stream is open.
      es.onopen = () => {
        setSession(id)
        if (lost) setBanner('') // a reconnect that worked should not keep saying "Reload the page"
        lost = false
      }
      es.onmessage = (m) => {
        const ev = JSON.parse(m.data) as {
          type: string
          text?: string
          result?: string
          message?: string
          proposal?: Proposal
          busy?: boolean
          reply?: string
          more?: boolean
          steps?: number
          run?: Run | null
          job?: 'done' | 'stopped'
          title?: string
          replies?: string[]
          fix?: FixProposal
        }
        const job = ev.job
        // a code change job that ended: its card as the server has it now, done, and why nothing went live when he
        // pre-approved it and no PR came (lib/brain.mjs handle), so Push live when done goes
        const fix = ev.fix
        if (fix) setTurns((t) => t.map((x) => (x.proposal?.id === fix.id ? { ...x, proposal: fix } : x)))
        // the reply that asks him for a short answer gets its buttons (lib/brain.mjs, turn_end), a teammate's to come or not
        const replies = ev.type === 'turn_end' ? ev.replies : undefined
        if (replies?.length) setTurns((t) => t.map((x, j) => (j === t.findLastIndex((y) => y.role === 'assistant') ? { ...x, replies } : x)))
        if (job) {
          // A fix job or work turn ended (turn_end or error): its bubble becomes one Done line, and Done is all that is
          // said of it (AnhTuan's Loom, 2026-10-30); a work turn nobody asked for stays unsaid (lib/quiet.mjs).
          running.current = null
          setTurns((t) => {
            const i = t.findLastIndex((y) => y.role === 'assistant')
            return t.map((x, j) => (j === i || x.run ? { ...x, run: undefined, ...(j === i && { job, title: ev.title }) } : x))
          })
          if (job === 'done' && !muted.current && rowFront.current && owner.current) speaker.current?.push('Done.')
        }
        if (ev.type === 'hello') {
          // This chat is mid-turn: another tab asked, the daily loop is running in it, or this page was reloaded or came
          // back in front. Show the reply so far and wait for its end. The rest of a reply joined halfway is shown, not
          // spoken from mid-sentence.
          const first = !joined
          joined = true
          if (ev.busy) {
            setOpen(turnOpen, true)
            const reply = ev.reply
            const run = ev.run ?? undefined // a job under way: its bar (Job)
            if (first && (reply || run)) {
              muted.current = true
              running.current = run ?? null
              setTurns((t) => [...t, { role: 'assistant', text: reply ?? '', at: new Date().toISOString(), run }])
            }
            setStatus(keepListening(speaker.current?.busy ? 'speaking' : 'thinking'))
          } else {
            // The turn ended while the stream was down or the tab behind (whose check may have closed it already):
            // nothing is coming, so do not stay on "thinking".
            if (turnOpen.current) setOpen(turnOpen, false)
            if (!speaker.current?.busy) setStatus(keepListening('idle'))
          }
        } else if (ev.type === 'job_start') {
          // a code change job he ran: its own bubble, a progress bar until it ends, under its developer's name and voice
          const run = ev.run ?? undefined
          running.current = run ?? null
          nextBubble.current = false // its text goes into this bubble
          setTurns((t) => [...t, { role: 'assistant', text: '', at: new Date().toISOString(), run }])
        } else if (ev.type === 'later_start') {
          // his first line that waited for the reply to end goes now (lib/brain.mjs ask)
          setTurns((t) => {
            const i = t.findIndex((x) => x.later)
            return i < 0 ? t : t.map((x, j) => (j === i ? { ...x, later: false } : x))
          })
        } else if (ev.type === 'status' && ev.text) {
          setNote(ev.text)
        } else if (ev.type === 'delta' && ev.text) {
          setNote('')
          const own = nextBubble.current
          nextBubble.current = false
          // A bubble of its own is in its speaker's voice: a teammate answering a handoff opens with "**Emma:**"
          // (lib/brain.mjs), anything else is this chat's agent (AnhTuan's Loom, 2026-10-28: a voice per agent). In a
          // meeting room the first answer to his line can be a member's (an @Name, Go round): its name counts too.
          const who = speakerOf(ev.text)?.id
          if (speaker.current && (own || who)) speaker.current.agent = who ?? chatAgent.current
          const run = running.current ?? undefined
          setTurns((t) => {
            const last = t[t.length - 1]
            if (last?.role === 'assistant' && !own) return [...t.slice(0, -1), { ...last, text: last.text + ev.text }]
            // a job's text after a line of his: the bar moves down to the new bubble
            const rest = run ? t.map((x) => (x.run ? { ...x, run: undefined } : x)) : t
            return [...rest, { role: 'assistant', text: ev.text!, at: new Date().toISOString(), run }]
          })
          // a job under way says nothing until it ends, then only Done (above)
          if (!muted.current && !run && rowFront.current && owner.current) speaker.current?.push(ev.text)
        } else if (ev.type === 'proposal' && ev.proposal) {
          // A Google Chat draft or a code change: a card under this reply. Its block never came through as text, so nothing speaks it.
          const proposal = ev.proposal
          // In the TEAM orbit a Chat draft also lands in that person's reply box, for him to Send (AnhTuan's Loom, 2026-10-23).
          if ('space' in proposal) toRow({ type: 'hgm-draft', space: proposal.space, text: proposal.text })
          setTurns((t) => {
            const last = t[t.length - 1]
            if (last?.role === 'assistant') return [...t.slice(0, -1), { ...last, proposal }]
            return [...t, { role: 'assistant', text: '', proposal, at: new Date().toISOString() }]
          })
        } else if (ev.type === 'turn_start' && ev.text) {
          // The daily loop (lib/loop.mjs) sent this brain a turn on its own: a You line like a typed one, then the reply streams as usual.
          setBanner('')
          // Nobody asked for it, so the reply shows without being said, day (lib/quiet.mjs) and night; a line he sends
          // meanwhile lifts this, as for a barge-in.
          muted.current = true
          // a turn the team takes on its own (lib/work.mjs) shows as a progress bar until it ends (Job)
          const run = ev.run ?? undefined
          running.current = run ?? null
          const at = new Date().toISOString()
          setTurns((t) => [...t, { role: 'you', text: ev.text!, at }, ...(run ? [{ role: 'assistant' as const, text: '', at, run }] : [])])
          setOpen(turnOpen, true)
          setStatus(keepListening(speaker.current?.busy ? 'speaking' : 'thinking'))
        } else if (ev.type === 'turn_end' && ev.more) {
          // He sent a line mid-reply and claude answers it as a turn of its own, right after this one: still thinking.
          setNote('')
          speaker.current?.flush()
          nextBubble.current = true
        } else if (ev.type === 'turn_end') {
          setNote('')
          // a code change job's working notes fold now that its summary is in (Steps)
          const steps = ev.steps
          if (steps) setTurns((t) => t.map((x, j) => (j === t.findLastIndex((y) => y.role === 'assistant') ? { ...x, steps } : x)))
          setOpen(turnOpen, false)
          muted.current = false
          speaker.current?.flush()
          // A turn with nothing speakable never fires onStart or onEnd, so nothing else would clear "thinking".
          if (!speaker.current?.busy) setStatus(keepListening('idle'))
          // The chat is on disk now: keep its address, so a refresh reopens it, and tell the sidebar.
          window.history.replaceState(null, '', `/?chat=${chat}`)
          toRow({ type: 'hgm-reply', chat }) // the tab row keeps this chat in the tab, and marks it if hidden
          if (!inTab() && document.hidden && !document.title.startsWith(DONE)) document.title = DONE + document.title
          if (joinGroup) sendJson('/api/groups', 'PUT', { chat, group: joinGroup }).catch(() => {}).finally(announce)
          else announce()
          joinGroup = null
        } else if (ev.type === 'error' && ev.more) {
          setNote('')
          setBanner(ev.message ?? 'Something went wrong')
          nextBubble.current = true // the answer to his line sent mid-reply is still coming
        } else if (ev.type === 'error') {
          setNote('')
          nextBubble.current = false
          setOpen(turnOpen, false)
          muted.current = false
          setBanner(ev.message ?? 'Something went wrong')
          // Like turn_end: a clip that is still playing keeps the orb on speaking, and its onEnd settles it.
          if (!speaker.current?.busy) setStatus(keepListening('idle'))
        }
      }
      es.onerror = () => {
        lost = true
        setBanner('Lost the event stream. Reload the page.')
      }
    }
    const connect = () => {
      opening = true
      const wanted = chat || null
      open(wanted, agentParam, joinGroup)
        .then((r) => {
          if (r.status !== 404 || !wanted) return r
          // A chat that is gone, or a mistyped link: say so and start fresh at the plain address. A new chat nobody wrote
          // in is gone too once its tab was behind a minute: a fresh one for the same agent, with nothing to say.
          if (new URLSearchParams(window.location.search).has('chat')) {
            setBanner('That chat was not found. This is a new one.')
            window.history.replaceState(null, '', '/')
          }
          return open(null, agentParam, joinGroup)
        })
        .then((r) => {
          if (!r.ok) throw new Error(`session ${r.status}`)
          return r.json()
        })
        .then(({ session: id, chat: c, turns: saved, agent, room }: { session: string; chat: string; turns: Turn[]; agent?: string; room?: boolean }) => {
          opening = false
          if (cancelled) {
            // This run was torn down before its session came back (strict mode runs the effect twice in dev). Nobody
            // will use that session, so close its brain now instead of leaving it to the idle timer.
            fetch('/api/session', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ session: id }) }).catch(() => {})
            return
          }
          chat = c
          setTurns(saved)
          chatAgent.current = agent ?? ''
          setInRoom(Boolean(room))
          setFace(chatAgent.current)
          if (speaker.current) speaker.current.agent = chatAgent.current
          toRow({ type: 'hgm-chat', chat }) // the AI team orbit remembers which chat this agent has open
          // Back in front, these turns hold what the last stream said, and its hello says what is still coming.
          running.current = null
          nextBubble.current = false
          muted.current = false
          setNote('')
          if (!away) stream(id)
        })
        .catch(() => {
          opening = false
          if (!cancelled) setBanner('Could not start a session. Reload the page.')
        })
    }
    // Behind, the tab row still learns when this chat starts or ends a turn, as the stream told it: its working dot, and
    // a reply ready marked (components/tabs-shell.tsx).
    const check = () =>
      fetch(`/api/session?chat=${encodeURIComponent(chat)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((j: { busy: boolean } | null) => {
          if (!j || !away || j.busy === turnOpen.current) return
          setOpen(turnOpen, j.busy)
          if (!j.busy) toRow({ type: 'hgm-reply', chat })
        })
        .catch(() => {})
    const offRow = fromRow((m) => {
      if (m.type !== 'hgm-active' || m.active !== away) return
      away = !m.active
      if (away) {
        es?.close()
        es = null
        setSession('') // nothing goes to it now: its brain may be gone before he is back
        poll = setInterval(check, 15_000)
      } else {
        clearInterval(poll)
        if (!es && !opening) connect()
      }
    })
    connect()
    return () => {
      cancelled = true
      offRow()
      clearInterval(poll)
      es?.close()
      speaker.current?.stop()
    }
  }, [])

  // New text follows only while the reader is at the bottom, so scrolling up to read is not undone. A You line always
  // brings the end into view.
  useEffect(() => {
    const el = listRef.current
    if (el && (pinned.current || turns[turns.length - 1]?.role === 'you')) el.scrollTo({ top: el.scrollHeight })
  }, [turns, interim])

  // `queued`: the files of a queue item he sent from the AI page (sendQueued), in place of the tray's, and `item` which one,
  // so the server keeps it in progress (lib/queue.mjs queueSent); not sent, its words stay in the queue. True once the
  // brain took it, to answer now or once the reply in flight ends.
  const send = useCallback(
    async (text: string, queued?: string[], item?: QueuedRef) => {
      const clean = text.trim()
      let media = queued ?? trayRef.current.map((m) => m.id) // whatever is in the tray goes with this message, typed or spoken
      if ((!clean && !media.length) || !session) return false
      // Same rule as the press path: a reply being spoken is silenced and the rest of it stays off the speaker, so a
      // message the brain refuses cannot let the old reply resume mid-sentence. The 200 and turn_end/error lift this.
      if (speaker.current?.busy) muted.current = true
      speaker.current?.stop()
      if (speaker.current) speaker.current.agent = chatAgent.current // the answer to his line is this chat's agent
      setBanner('')
      // A meeting room sharing his screen (ShareWindow): one picture of it as he sends goes with each message, typed or
      // spoken (AnhTuan's Loom, 2026-10-30: "How to Share Screen in Real Time"). Nothing goes between messages.
      const shot = await (window.parent as ShareWindow).hgmShareFrame?.()
      if (shot) {
        const m = await uploadOne(new File([shot], 'shared-screen.png', { type: 'image/png' }))
        if (typeof m === 'string') setBanner(`The shared screen did not go with it: ${m}.`)
        else media = [...media, m.id]
      }
      const mine: Turn = { role: 'you', text: clean, at: new Date().toISOString(), ...(media.length ? { media } : {}) }
      setTurns((t) => [...t, mine])
      claim.current() // he is using this page: its reply is the one spoken
      setStatus('thinking')
      setOpen(turnOpen, true)
      try {
        const r = await fetch('/api/say', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ session, text: clean, media, ...(item && { queued: item }) }),
        })
        if (r.ok) {
          muted.current = false // the brain took it: a new turn, spoken again
          if (media.length) setTray((t) => t.filter((m) => !media.includes(m.id)))
          // One that cannot join the reply in flight (a video, AnhTuan's Loom 2026-10-30) waits on the server for it to
          // end, and goes then even if he has left this page: his line says so until later_start.
          const { later } = await r.json().catch(() => ({}))
          if (later) setTurns((t) => t.map((x) => (x === mine ? { ...x, later: true } : x)))
          return true
        }
        setOpen(turnOpen, false)
        setBanner('Could not send that. Reload the page.')
      } catch {
        setOpen(turnOpen, false)
        setBanner('Could not reach the server. Reload the page.')
      }
      setStatus(keepListening('idle'))
      return false
    },
    [session, setTray, trayRef],
  )

  // His newest message, edited (EditBox): not gone yet, only the new words go; gone, the agent gets his edit as his next
  // message (lib/brain.mjs edit), which, like one he sends, stops the reply being spoken and may start an answer of its own.
  const saveEdit = async (at: string, words: string) => {
    const text = words.trim()
    const r = await fetch('/api/say', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ session, text }),
    }).catch(() => null)
    const j: { went?: string; error?: string } | null = await r?.json().catch(() => null)
    if (!r?.ok) return setBanner(j?.error ? `Could not save that edit: ${j.error}.` : 'Could not save that edit. Try again.')
    setEditing('')
    if (j?.went === 'same') return
    setTurns((t) => t.map((x) => (x.role === 'you' && x.at === at ? { ...x, text, edited: new Date().toISOString() } : x)))
    if (j?.went !== 'sent') return
    speaker.current?.stop()
    claim.current()
    if (speaker.current) speaker.current.agent = chatAgent.current
    muted.current = false
    if (turnOpen.current) return // it joins the reply under way
    nextBubble.current = true // the answer is a bubble of its own, not more of the last reply
    setOpen(turnOpen, true)
    setStatus('thinking')
  }

  // `?ask=<text>` (the TEAM orbit's Ask Claude): sent once, as if he typed it, when the session is open. It leaves the
  // address, so a refresh does not ask again.
  const asked = useRef(false)
  useEffect(() => {
    const url = new URL(window.location.href)
    const ask = url.searchParams.get('ask')
    if (!session || !ask || asked.current) return
    asked.current = true
    url.searchParams.delete('ask')
    window.history.replaceState(null, '', url.pathname + url.search)
    send(ask)
  }, [session, send])

  // A queue item from the AI page (components/agent-queue.tsx), dropped on the message box or sent with its arrow
  // (AnhTuan's Loom, 2026-10-30: "Fast Task Setup and Elite Queue Request"): his message here, with its files, as if he
  // typed it, so mid-answer it goes next. Read from the server by id, so only an item still in his queue goes. Sent, it
  // stays there in progress until its work ends, by the rule for one the loop sends (lib/queue.mjs: back at the top if it
  // fails; a video mid-answer waits on the server for the answer to end); not sent, it goes to the top, which the queue
  // sends once they are free.
  const sendQueued = useCallback(
    async ({ agent, id }: QueuedRef) => {
      if (!session) return setBanner((b) => b || CONNECTING)
      const read = () =>
        fetch(`/api/agents/queue?agent=${encodeURIComponent(agent)}`)
          .then((r) => (r.ok ? r.json() : { items: [] }))
          .then((j): QueueItem[] => j.items)
          .catch((): QueueItem[] => [])
      const items = await read()
      const item = items.find((x) => x.id === id)
      if (!item || item.sent) {
        setBanner(item ? 'That one is in progress already.' : 'That one has left the queue already.')
        return toRow({ type: 'hgm-queue', agent, items })
      }
      if (await send(item.text, item.files.map((f) => f.id), { agent, id })) return toRow({ type: 'hgm-queue', agent, items: await read() })
      const r = await sendJson('/api/agents/queue', 'PUT', { agent, ids: [id] }).catch(() => null)
      const left = await r?.json().catch(() => null)
      if (left?.items) toRow({ type: 'hgm-queue', agent, items: left.items }) // the Queue box shows what is left
    },
    [session, send],
  )
  useEffect(() => {
    queueSend.current = sendQueued
  })

  const startListening = useCallback(() => {
    if (!voiceOk || status === 'listening') return
    if (!session) {
      setBanner((b) => b || CONNECTING) // never over a banner that is already showing
      return
    }
    setBanner('')
    claim.current()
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
    void recognizer.current.start()
  }, [voiceOk, status, session, send])

  // Pause and Play while a reply speaks; when idle, Play reads the last reply again (new TTS credits).
  const playPause = () => {
    if (status === 'speaking') return paused ? speaker.current?.resume() : speaker.current?.pause()
    if (status !== 'idle' || !lastReply) return
    claim.current() // replayed here, so the other screen pages stay quiet
    speaker.current?.push(lastReply)
    speaker.current?.flush()
  }
  // One reply's own Play (the orbit's chat view): pause or resume it while it speaks, else read it from the start.
  const playTurn = (i: number, text: string) => {
    if (status === 'speaking' && (playing ?? lastIndex) === i) return paused ? speaker.current?.resume() : speaker.current?.pause()
    speaker.current?.stop()
    claim.current()
    setPlaying(i)
    speaker.current?.push(text)
    speaker.current?.flush()
  }
  // The TEAM orbit hides this page's Play button and shows its own: it presses this one and follows the voice's state.
  useEffect(() => {
    play.current = playPause
  })
  // `agent`: whose voice is speaking, so the AI page pulses that face (AnhTuan's Loom, 2026-10-28: "heartbeat ... so I
  // can know it").
  useEffect(
    () => toRow({ type: 'hgm-voice', status, paused, canPlay: Boolean(lastReply), agent: voiceAgent }),
    [status, paused, lastReply, voiceAgent],
  )
  // The Mac's play/pause key (F8, an AirPods tap) pauses and resumes whoever is speaking, the same as Pause and Play here
  // (AnhTuan's Loom of Noah's chat, 2026-10-30). Chrome routes it to the frame whose clip plays, this one. Cleared when
  // nothing speaks, so the key goes back to his music.
  useEffect(() => {
    if (!('mediaSession' in navigator)) return
    const media = navigator.mediaSession
    const on = status === 'speaking'
    const who = AGENTS.find((a) => a.id === voiceAgent)
    media.metadata = on
      ? new MediaMetadata({
          title: who?.name ?? 'HGM screen',
          artist: who?.role ?? '',
          artwork: who ? [{ src: `/agents/${who.id}.webp`, sizes: '256x256', type: 'image/webp' }] : [],
        })
      : null
    media.playbackState = on ? (paused ? 'paused' : 'playing') : 'none'
    media.setActionHandler('play', on ? () => speaker.current?.resume() : null)
    media.setActionHandler('pause', on ? () => speaker.current?.pause() : null)
  }, [status, paused, voiceAgent])

  const stopListening = useCallback(() => {
    recognizer.current?.stop()
  }, [])

  // The mic button: hold to talk, or tap once to start and again to send. A tap used to record nothing, which read as
  // a dead mic in the orbit's frame, where the photo (tap to talk) is hidden.
  const tapped = useRef(false) // listening from a tap: the next press stops it
  const pressedAt = useRef(0)
  const micDown = () => {
    if (tapped.current && status === 'listening') {
      tapped.current = false
      pressedAt.current = 0
      return stopListening()
    }
    tapped.current = false // a tap whose listening already ended (an error, a send) starts afresh
    pressedAt.current = Date.now()
    startListening()
  }
  const micUp = () => {
    if (!pressedAt.current) return
    if (Date.now() - pressedAt.current < 300) tapped.current = true // a tap: keep listening
    else stopListening()
    pressedAt.current = 0
  }
  // A double-click on the agent on the AI page listens like a tap on the mic; a click on them then sends (AnhTuan's
  // Loom, 2026-10-28: "double click and be able to just speak to Sophia").
  useEffect(() => {
    listen.current = (on) => {
      if (on && status !== 'listening') {
        tapped.current = true
        pressedAt.current = 0
        startListening()
      } else if (!on && status === 'listening') {
        tapped.current = false
        stopListening()
      }
    }
  })

  // Hold space to talk, release to send. Ignored in text boxes and on any link or button but the mic, where Space
  // belongs to the focused control.
  useEffect(() => {
    const typing = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      return el?.tagName === 'INPUT' || el?.tagName === 'TEXTAREA' || !!el?.closest('a, button:not([data-mic])')
    }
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

  return (
    // Files dropped anywhere on the page join the tray. Sidebar drags carry no files, so they pass through untouched.
    // A surface, as the Sorbet chat column is: the replies sit on it in the page grey (2026-11-16). An agent's chat is in
    // their tint instead (bg-chat).
    <main
      className={cx('flex min-h-0 min-w-0 flex-1 flex-col bg-chat', tint && 'chat-tint')}
      style={tint ? ({ '--tint': tint.light, '--tint-dark': tint.dark } as CSSProperties) : undefined}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        setDropping(true)
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setDropping(false)}
      onDrop={(e) => {
        if (!e.dataTransfer.files.length) return
        e.preventDefault()
        setDropping(false)
        upload([...e.dataTransfer.files])
      }}
    >
      {/* Always in the page, so a screen reader announces the text when it appears. */}
      <div aria-live="polite" className={banner ? 'bg-warning-primary px-4 py-2.5 text-sm font-medium text-primary md:px-8' : undefined}>
        {banner}
      </div>

      {/* In an agent's chat panel only while the chat is empty, with their face (app/globals.css .orbit-hide). */}
      <section className={cx('flex flex-col items-center gap-4 pt-8 pb-4 md:pt-12', (face === null || turns.length > 0) && 'orbit-hide')}>
        <button
          type="button"
          data-state={status}
          aria-label={status === 'listening' ? 'Stop listening' : 'Tap to talk'}
          onClick={() => (status === 'listening' ? stopListening() : startListening())}
          className={cx(
            'hgm-avatar relative size-28 cursor-pointer overflow-hidden rounded-full bg-tertiary ring-offset-4 ring-offset-chat outline-focus-ring transition-shadow duration-200 focus-visible:outline-2 focus-visible:outline-offset-8',
            RING[status],
          )}
        >
          {face ? (
            <Image src={`/agents/${face}.webp`} alt="" fill sizes="112px" loading="eager" onError={retryFace} className="object-cover" />
          ) : (
            face === '' && (
              <>
                {/* Initials sit under the photo and show when public/avatar.jpg is missing (it is kept out of git). */}
                <span aria-hidden="true" className="absolute inset-0 flex items-center justify-center text-display-xs font-semibold text-tertiary">
                  AT
                </span>
                <Image src="/avatar.jpg" alt="" fill sizes="112px" loading="eager" className="object-cover" onError={(e) => (e.currentTarget.style.display = 'none')} />
              </>
            )
          )}
        </button>
        <div className="flex min-h-9 items-center gap-2">
          <p aria-live="polite" className="text-sm text-tertiary">
            {!voiceOk ? 'Voice input needs Chrome. Type below.' : status === 'speaking' && paused ? 'Paused' : LABEL[status]}
          </p>
          {/* Always there: Pause and Play while a reply speaks; when idle, Play reads the last reply again (new TTS credits). */}
          <button
            type="button"
            disabled={status !== 'speaking' && (status !== 'idle' || !lastReply)}
            onClick={playPause}
            className="flex h-9 cursor-pointer items-center gap-1.5 rounded-lg px-2.5 text-sm font-medium text-secondary outline-focus-ring hover:bg-white/8 hover:text-primary focus-visible:outline-2 disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-secondary"
          >
            {status === 'speaking' && !paused ? <PauseCircle aria-hidden="true" className="size-5" /> : <PlayCircle aria-hidden="true" className="size-5" />}
            {status === 'speaking' && !paused ? 'Pause' : 'Play'}
          </button>
        </div>
        <Tips />
      </section>

      <div
        ref={listRef}
        onScroll={(e) => {
          const el = e.currentTarget
          pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
        }}
        // break-words: a long URL, path or id in a reply or card wraps, so a narrow chat never scrolls sideways (AnhTuan's
        // Loom, 2026-11-02: dragged narrower on the AI page, the list scrolled off its messages)
        // pb-6: room for the last card's soft shadow, which the scroll edge would cut into a band (2026-11-16)
        className="mx-auto flex w-full max-w-180 flex-1 flex-col overflow-y-auto px-4 pb-6 break-words md:px-8"
      >
        {/* Few messages sit at the bottom, by the reply box, like a chat; more than fit scroll as usual. */}
        <div aria-hidden="true" className="grow" />
        {turns.map((t, i) => {
          // A turn the team takes on its own (lib/work.mjs) is no message of his: one small line on the agent's side, not his
          // bubble (AnhTuan's Loom of Luke's work turn, 2026-11-10: it looked like his own message). The whole ask on hover.
          const work = t.role === 'you' ? workLine(t.text, face ?? '') : ''
          if (work)
            return (
              // shrink-0: truncate's overflow lets a flex item squash, and the list is a column that scrolls
              <p key={i} title={t.text} className="shrink-0 truncate py-1.5 pl-9 text-xs text-tertiary">
                {work}
              </p>
            )
          return (
            // The conversation reads like a chat: his lines on the right in his own soft orange, replies on the left in the page
            // grey, each reply with its own Play (AnhTuan's Looms, 2026-10-23: "improve the interface like chat"; colours from
            // his Sorbet spec, 2026-11-16).
            // relative: the sr-only label is absolute, and without a positioned row it escaped the list and made the whole page
            // scroll past the last message (AnhTuan's Loom, 2026-10-23).
            <div key={i} className={cx('relative py-1.5', t.role === 'you' && 'flex flex-col items-end')}>
              <p className="sr-only">{t.role === 'you' ? 'You' : 'HGM'}</p>
              {i === newest && editing && editing === t.at ? (
                <EditBox text={t.text} onSave={(words) => saveEdit(editing, words)} onCancel={() => setEditing('')} />
              ) : (t.text || t.run || t.job) && (
                <WithFace who={t.role === 'assistant' ? faceOf(t.text, face) : null}>
                  <div
                    className={cx(
                      'w-fit max-w-[85%] rounded-2xl px-3.5 py-2 text-md orbit:text-sm',
                      t.role === 'you' ? 'rounded-br-md bg-mine whitespace-pre-wrap text-mine-ink' : 'rounded-bl-md bg-page text-primary',
                    )}
                  >
                    {t.role === 'you' ? (
                      t.text
                    ) : t.run || t.job ? (
                      <Job turn={t} />
                    ) : (
                      <>
                        {t.steps ? <Steps text={t.text.slice(0, t.steps)} /> : null}
                        <Reply text={summaryOf(t)} />
                      </>
                    )}
                  </div>
                </WithFace>
              )}
              {t.role === 'assistant' && t.text && !t.run && (
                <div className="mt-1 flex gap-1">
                  <button
                    type="button"
                    onClick={() => playTurn(i, summaryOf(t))}
                    className="flex h-7 cursor-pointer items-center gap-1 rounded-md px-1.5 text-xs font-medium text-tertiary outline-focus-ring hover:bg-white/8 hover:text-primary focus-visible:outline-2"
                  >
                    {status === 'speaking' && !paused && (playing ?? lastIndex) === i ? (
                      <PauseCircle aria-hidden="true" className="size-4" />
                    ) : (
                      <PlayCircle aria-hidden="true" className="size-4" />
                    )}
                    {status === 'speaking' && !paused && (playing ?? lastIndex) === i ? 'Pause' : 'Play'}
                  </button>
                  {/* The last reply can go stale: he may have answered those people himself, or Leo or Lucas finished
                      the job (AnhTuan's Loom, 2026-10-28). Refresh asks the agent to check and say what changed. */}
                  {t.at && <span className="flex h-7 items-center px-1 text-xs text-quaternary">{said(t.at)}</span>}
                  {i === lastIndex && (
                    <button
                      type="button"
                      disabled={status === 'thinking'}
                      onClick={() => send(REFRESH_ASK)}
                      title="Check whether this reply is still right"
                      className="flex h-7 cursor-pointer items-center gap-1 rounded-md px-1.5 text-xs font-medium text-tertiary outline-focus-ring hover:bg-white/8 hover:text-primary focus-visible:outline-2 disabled:cursor-default disabled:opacity-40 disabled:hover:bg-transparent disabled:hover:text-tertiary"
                    >
                      <RefreshCw01 aria-hidden="true" className="size-4" />
                      Refresh
                    </button>
                  )}
                </div>
              )}
              {/* One tap answers it: the button's words go as his message here (AnhTuan's Loom of Emma's chat, 2026-11-02:
                  "say 'accept'"). Only while nothing came after it, so an answered one leaves no stale buttons. */}
              {t.replies?.length && i === turns.length - 1 ? (
                <div className="mt-1 flex flex-wrap gap-2">
                  {t.replies.map((r) => (
                    <button
                      key={r}
                      type="button"
                      disabled={!session}
                      onClick={() => send(r)}
                      className="h-8 cursor-pointer rounded-lg px-3 text-sm font-semibold text-secondary ring-1 ring-primary outline-focus-ring ring-inset hover:bg-primary_hover hover:text-primary focus-visible:outline-2 disabled:cursor-default disabled:opacity-40"
                    >
                      {r}
                    </button>
                  ))}
                </div>
              ) : null}
              {t.role === 'you' && t.at && (
                <span className="mt-0.5 block text-xs text-quaternary">
                  {said(t.at)}
                  {t.edited && <span title={`Edited ${said(t.edited)}`}> · Edited</span>}
                  {t.later && ' · goes when this reply ends'}
                  {/* His newest message can still be put right, even while its video is watched (EditBox). */}
                  {i === newest && t.text && editing !== t.at && (
                    <button
                      type="button"
                      disabled={!session}
                      onClick={() => setEditing(t.at ?? '')}
                      className="ml-1.5 inline-flex h-6 cursor-pointer items-center gap-1 rounded-md px-1.5 align-middle font-medium text-tertiary outline-focus-ring hover:bg-white/8 hover:text-primary focus-visible:outline-2 disabled:cursor-default disabled:opacity-40"
                    >
                      <Edit05 aria-hidden="true" className="size-3.5" />
                      Edit
                    </button>
                  )}
                </span>
              )}
              {t.role === 'you' && <TurnMedia ids={t.media} />}
              {/* Refresh on a card: is it still needed and still right before he taps (AnhTuan's Loom, 2026-10-28). His Run,
                  Run & push live or Push live when done stops the reply being spoken; nothing is muted, so the job's Done
                  and later replies speak as before (AnhTuan, 2026-11-27). */}
              {t.proposal &&
                ('repo' in t.proposal ? (
                  <FixCard
                    session={session}
                    proposal={t.proposal}
                    onRefresh={status === 'thinking' ? undefined : () => send(REFRESH_ASK)}
                    onRun={() => speaker.current?.stop()}
                  />
                ) : 'pr' in t.proposal ? (
                  <PushCard session={session} proposal={t.proposal} />
                ) : 'step' in t.proposal ? (
                  <StepCard session={session} proposal={t.proposal} />
                ) : 'command' in t.proposal ? (
                  <CommandCard session={session} proposal={t.proposal} />
                ) : (
                  <DraftCard session={session} proposal={t.proposal} onRefresh={status === 'thinking' ? undefined : () => send(REFRESH_ASK)} />
                ))}
            </div>
          )
        })}
        {interim && <p className="py-3 text-md text-tertiary italic">{interim}</p>}
        {note && <p className="py-3 text-md text-tertiary italic">{note}</p>}
        {!note && !interim && ORBIT_LABEL[status] && (
          <p role="status" className="orbit-only py-3 text-md text-tertiary">
            <span
              aria-hidden="true"
              className={cx('mr-2 inline-block size-2 rounded-full motion-safe:animate-pulse', status === 'listening' ? 'bg-error-solid' : 'bg-busy')}
            />
            {ORBIT_LABEL[status]}
          </p>
        )}
      </div>

      {/* One box with the mic inside on the left, lifted off the bottom edge: the Sorbet composer, bordered, 20px corners and
          a soft shadow (2026-11-16; Figma's filled search field before). A queue item dragged here from the AI page's Queue
          box is sent at once (sendQueued). */}
      <form
        className="mx-auto w-full max-w-180 px-4 pb-6 md:px-8 md:pb-24"
        onDragOver={(e) => {
          if (!e.dataTransfer.types.includes(QUEUE_DRAG)) return
          e.preventDefault()
          setDropping(true)
        }}
        onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setDropping(false)}
        onDrop={(e) => {
          const data = e.dataTransfer.getData(QUEUE_DRAG)
          if (!data) return
          e.preventDefault()
          setDropping(false)
          sendQueued(JSON.parse(data))
        }}
        onSubmit={(e) => {
          e.preventDefault()
          if (!draft.trim() && !tray.length) return
          if (uploading) {
            setBanner('Still uploading. Send again in a moment.')
            return
          }
          if (!session) {
            setBanner((b) => b || CONNECTING) // keep the words: the stream is not open yet
            return
          }
          send(draft)
          setDraft('')
          inputRef.current?.blur() // so Space talks again without a click
        }}
      >
        <Tray tray={tray} uploading={uploading} onRemove={(id) => setTray((t) => t.filter((m) => m.id !== id))} />
        <div
          className={cx(
            'flex min-h-14 items-end gap-1 rounded-2xl bg-primary px-2 py-2 shadow-xs ring-1 ring-secondary focus-within:ring-2 focus-within:ring-brand',
            dropping && 'ring-2 ring-brand',
          )}
        >
          <button
            type="button"
            data-mic=""
            onPointerDown={micDown}
            onPointerUp={micUp}
            onPointerLeave={() => !tapped.current && micUp()}
            disabled={!voiceOk}
            aria-label={status === 'listening' ? 'Stop and send' : 'Talk: hold, or tap to start and tap again to send'}
            className={cx(
              'flex size-10 shrink-0 items-center justify-center rounded-lg text-secondary outline-focus-ring hover:bg-white/8 hover:text-primary focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-50',
              status === 'listening' && 'bg-error-primary text-fg-error-primary hover:bg-error-primary hover:text-fg-error-primary',
            )}
          >
            <Microphone01 aria-hidden="true" className="size-5" />
          </button>
          {/* Grows with what he types, up to about 8 lines, then scrolls (AnhTuan's Loom, 2026-10-28: "it's all run in
              the one line, can we have the multiple line"). Enter sends; Shift+Enter starts a new line. */}
          <textarea
            ref={inputRef}
            rows={1}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
              e.preventDefault()
              e.currentTarget.form?.requestSubmit()
            }}
            onPaste={(e) => {
              const files = [...e.clipboardData.files] // a screenshot copied with Cmd+Ctrl+Shift+4, for one
              if (!files.length) return
              e.preventDefault()
              upload(files)
            }}
            aria-label="Message"
            placeholder="Or type here and press enter"
            className="field-sizing-content max-h-52 min-w-0 flex-1 resize-none bg-transparent px-1 py-2 text-md text-primary outline-hidden placeholder:text-tertiary"
          />
          <button
            type="button"
            aria-label="Attach a file"
            onClick={() => fileRef.current?.click()}
            className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-lg text-secondary outline-focus-ring hover:bg-white/8 hover:text-primary focus-visible:outline-2"
          >
            <Paperclip aria-hidden="true" className="size-5" />
          </button>
          <input
            ref={fileRef}
            type="file"
            accept={accept}
            multiple
            hidden
            onChange={(e) => {
              upload([...(e.target.files ?? [])])
              e.target.value = '' // the same file can be picked again
            }}
          />
        </div>
      </form>
    </main>
  )
}
