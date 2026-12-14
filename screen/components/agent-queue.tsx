'use client'

import { useEffect, useRef, useState } from 'react'
import { File04, Paperclip, Send01, XClose } from '@untitledui/icons'
import { Panel } from '@/components/agent-page'
import { Tray, useUploads } from '@/components/attachments'
import { store, useStored } from '@/components/chat-sidebar'
import { agentOf } from '@/lib/agents.mjs'
import { cx } from '@/lib/cx'
import { QUEUE_DRAG, type Lang, type QueueItem, type QueuedRef, type ToRow } from '@/lib/frame'
import { localeOf, queueWhyText, readLang, useT } from '@/lib/i18n'

// When he last opened each agent's To-do tab, agent id to ISO time, in this browser: what they added after it is New.
const SEEN_KEY = 'hgm-todo-seen'
const seenMap = (raw: string): Record<string, string> => {
  try {
    const map = JSON.parse(raw)
    return map && typeof map === 'object' ? map : {}
  } catch {
    return {}
  }
}
const readSeen = (): Record<string, string> => {
  try {
    return seenMap(localStorage.getItem(SEEN_KEY) ?? '{}')
  } catch {
    return {} // no localStorage: the server's render, or a browser that refuses it
  }
}
const isLow = (x: QueueItem) => x.priority === 'low'
// The pill on each item, Untitled UI's badge colours; his tap flips it
const PRIORITY = {
  high: 'bg-utility-red-50 text-utility-red-700 ring-utility-red-200',
  low: 'bg-utility-neutral-50 text-utility-neutral-700 ring-utility-neutral-200',
}
// When an item was added: the time today, else its day too
const added = (iso: string, lang: Lang) => {
  const d = new Date(iso)
  const loc = localeOf(lang)
  const time = d.toLocaleTimeString(loc, { hour: 'numeric', minute: '2-digit' })
  return d.toDateString() === new Date().toDateString() ? time : `${d.toLocaleDateString(loc, { month: 'short', day: 'numeric' })}, ${time}`
}

/**
 * An agent's To-do list on the AI page, his queue for them until AnhTuan's Loom "Thêm To-Do List cho Lucas", 2026-12-04
 * (his Loom, 2026-10-29: "a queue box under Leo's chat"; in their page's right column under the Job description from his
 * screenshot of 2026-11-11, its own card there since his Loom of 2026-11-26, agent-page.tsx Panel; beside their chat on
 * their Conversation tab since AnhTuan in Olivia's chat, 2026-12-01: "Conversation with job queue", under it below
 * 1280 px; whole, `whole`, on their own To-do tab since 2026-12-04): a message, Loom link or file dropped in while they
 * are busy, numbered, dragged (or Alt+arrow) into order, crossed out, and what the agent added themself from his chat or
 * call (lib/queue.mjs addTodos), marked New until he opens the tab. Each is High or Low, a tap on its pill flips it, and
 * the list runs High before Low, in his order within each; a drag or Alt+arrow moves one within its own. Each says who
 * added it and when. The server sends the top one as a turn in the chat open when it was added (`chat`) once they are
 * free (lib/queue.mjs). `count` is the agent's queue length from the 15 s status read, so a taken item drops off here too;
 * `why`, from the same read, is why the top one waits (queueHolds). An item dragged onto the chat's message box, or its
 * arrow (`onSend`), sends it now as his message there (AnhTuan's Loom, 2026-10-30); the chat page does that
 * (app/page.tsx sendQueued) and answers what is left (hgm-queue), which each change here sends too, so the tab and the
 * Conversation tab show the same list. A file dropped here is the queue's. A sent item stays, in progress and unnumbered,
 * until its work ends; one whose work failed is back at the top with the line saying when and why, marked once it came
 * back twice and waits for him (lib/queue.mjs). While one is in progress the box reads the queue again every 15 s, as its
 * end changes no count. His Refresh on their screen (agent-page.tsx AgentRefresh) reads it again too (`fresh`), keeping
 * what he is typing.
 */
export function AgentQueue({
  agent,
  name,
  chat,
  count,
  why,
  onSend,
  fresh = 0,
  whole = false,
  className,
}: {
  agent: string
  name: string
  chat: string
  count: number
  why: string
  onSend: (q: QueuedRef) => void
  fresh?: number
  whole?: boolean
  className?: string
}) {
  const { lang, t } = useT()
  const [items, setItems] = useState<QueueItem[]>([])
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [over, setOver] = useState('') // the item a dragged one is over
  const [dropping, setDropping] = useState(false) // files dragged over the box
  const dragging = useRef('')
  const fileRef = useRef<HTMLInputElement>(null)
  const { tray, setTray, uploading, upload, accept } = useUploads(setError)
  const [beat, setBeat] = useState(0)
  const working = items.some((x) => x.sent)
  // High before Low, his order within each, as the server keeps it (lib/queue.mjs ordered), so a move shows at once
  const list = [...items.filter((x) => !isLow(x)), ...items.filter(isLow)]

  // New: an item the agent added after his last visit to their To-do tab. The tab marks this visit as it opens, and keeps
  // showing what was New when he came, until he leaves it; the Conversation tab's list counts from his last visit.
  const seen = seenMap(useStored(SEEN_KEY, '{}'))[agent] ?? ''
  const [visit] = useState(() => readSeen()[agent] ?? '') // read as it mounts, before the visit below is kept
  useEffect(() => {
    if (whole) store(SEEN_KEY, JSON.stringify({ ...readSeen(), [agent]: new Date().toISOString() }))
  }, [agent, whole])
  const since = whole ? visit : seen
  const isNew = (x: QueueItem) => Boolean(x.by) && x.at > since

  useEffect(() => {
    let live = true
    fetch(`/api/agents/queue?agent=${agent}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => live && j && setItems(j.items))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [agent, count, beat, fresh])

  useEffect(() => {
    if (!working) return
    const t = setInterval(() => setBeat((b) => b + 1), 15_000)
    return () => clearInterval(t)
  }, [working])

  // numbers for the items that wait, in order; the one the agent takes next, which the reason line goes under
  const number = new Map(list.filter((x) => !x.sent).map((x, i) => [x.id, i + 1]))
  const top = list.find((x) => !x.sent && !x.held)?.id

  useEffect(() => {
    const listen = (e: MessageEvent<ToRow>) => {
      if (e.origin === window.location.origin && e.data?.type === 'hgm-queue' && e.data.agent === agent) setItems(e.data.items)
    }
    window.addEventListener('message', listen)
    return () => window.removeEventListener('message', listen)
  }, [agent])

  /**
   * One change to the list on the server; it answers the list as it now stands, which goes to the other view of it on this
   * page too (the To-do tab and the Conversation tab), as the chat page's hgm-queue does.
   */
  const save = (method: string, body: object) =>
    fetch('/api/agents/queue', { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ agent, ...body }) })
      .then(async (r) => {
        const j = await r.json().catch(() => ({}))
        if (!r.ok) throw new Error(j.error ?? (readLang() === 'vi' ? 'Không lưu được việc cần làm. Thử lại nhé.' : 'Could not save the to-do. Try again.'))
        setItems(j.items)
        setError('')
        window.postMessage({ type: 'hgm-queue', agent, items: j.items } satisfies ToRow, window.location.origin)
        return true
      })
      .catch((err: Error) => {
        setError(err.message)
        return false
      })

  const add = async () => {
    if (!text.trim() && !tray.length) return
    if (uploading) return setError(readLang() === 'vi' ? 'Đang tải tệp lên. Thử thêm lại sau giây lát.' : 'Still uploading. Add it again in a moment.')
    if (await save('POST', { text, files: tray.map((m) => ({ id: m.id, name: m.name ?? '' })), chat })) {
      setText('')
      setTray([])
    }
  }
  // within High or within Low only: across them the list would put it back (the pill moves one across)
  const move = (id: string, to: string) => {
    if (id === to) return
    const next = [...list]
    const from = next.findIndex((x) => x.id === id)
    const at = next.findIndex((x) => x.id === to)
    if (from < 0 || at < 0 || isLow(next[from]) !== isLow(next[at])) return
    next.splice(at, 0, ...next.splice(from, 1))
    setItems(next)
    save('PUT', { ids: next.map((x) => x.id) })
  }
  /** Whether the item being dragged may land on `x`: one of the same High or Low. */
  const lands = (x: QueueItem) => {
    const d = list.find((i) => i.id === dragging.current)
    return Boolean(d) && isLow(d as QueueItem) === isLow(x)
  }

  return (
    <Panel
      aria-label={t(`${name}'s to-do`, `Việc cần làm của ${name}`)}
      title={
        <>
          {t('To-do', 'Việc cần làm')} <span className="font-normal text-tertiary">· {items.length}</span>
        </>
      }
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        setDropping(true)
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setDropping(false)}
      onDrop={(e) => {
        setDropping(false)
        if (!e.dataTransfer.files.length) return
        e.preventDefault()
        upload([...e.dataTransfer.files])
      }}
      className={cx(className, dropping && 'outline-2 outline-offset-4 outline-brand')}
    >
      <p className="mt-1 text-xs text-tertiary">
        {t(
          `${name} takes the top one when free, High first, and adds what you give them in chat or on a call. Tap High or Low to flip one; drag one onto the message box, or tap its arrow, to send it now. Work that fails comes back to the top.`,
          `${name} sẽ lấy việc ở trên cùng khi rảnh (ưu tiên Cao trước) và tự thêm những việc anh giao qua chat hoặc gọi điện. Nhấn Cao/Thấp để đổi mức ưu tiên; kéo vào ô nhắn tin hoặc bấm mũi tên để gửi ngay. Việc bị lỗi sẽ quay lại lên đầu.`,
        )}
      </p>
      {list.length > 0 && (
        <ol className={cx('mt-2 flex flex-col gap-0.5', !whole && 'max-h-96 overflow-y-auto overscroll-contain')}>
          {list.map((x, i) => (
            <li
              key={x.id}
              data-queue={x.id}
              tabIndex={0}
              draggable={!x.sent}
              onDragStart={(e) => {
                dragging.current = x.id
                e.dataTransfer.setData(QUEUE_DRAG, JSON.stringify({ agent, id: x.id } satisfies QueuedRef))
                e.dataTransfer.effectAllowed = 'move'
              }}
              onDragOver={(e) => {
                if (!dragging.current || !e.dataTransfer.types.includes(QUEUE_DRAG) || !lands(x)) return
                e.preventDefault()
                if (over !== x.id) setOver(x.id)
              }}
              onDrop={(e) => {
                if (!dragging.current || !lands(x)) return
                e.preventDefault()
                e.stopPropagation()
                setOver('')
                move(dragging.current, x.id)
              }}
              onDragEnd={() => {
                dragging.current = ''
                setOver('')
              }}
              onKeyDown={(e) => {
                if (x.sent || !e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return
                e.preventDefault()
                const to = list[i + (e.key === 'ArrowUp' ? -1 : 1)]
                if (!to || isLow(to) !== isLow(x)) return
                move(x.id, to.id)
                requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-queue="${x.id}"]`)?.focus())
              }}
              aria-keyshortcuts={x.sent ? undefined : 'Alt+ArrowUp Alt+ArrowDown'}
              title={
                x.sent
                  ? t('In progress: it comes back to the top if its turn fails or its code change stops', 'Đang chạy: nếu lượt làm bị lỗi hoặc thay đổi code bị dừng, việc sẽ quay lại lên đầu')
                  : t(
                      `Drag it, or Alt+arrow, to change the order among the ${isLow(x) ? 'Low' : 'High'} ones; drag it onto the message box to send it now`,
                      `Kéo thả hoặc nhấn Alt+mũi tên để đổi thứ tự trong nhóm ${isLow(x) ? 'Thấp' : 'Cao'}; kéo vào ô nhắn tin để gửi ngay`,
                    )
              }
              className={cx(
                'group relative flex items-start gap-2 rounded-lg py-1.5 pr-16 pl-2 outline-focus-ring hover:bg-primary_hover focus-visible:outline-2',
                !x.sent && 'cursor-grab',
                over === x.id && 'ring-2 ring-brand ring-inset',
              )}
            >
              <span className="flex w-4 shrink-0 justify-end pt-px text-xs text-tertiary tabular-nums">
                {/* in progress: no number, as it no longer waits (lib/queue.mjs `sent`) */}
                {x.sent ? <span aria-hidden="true" className="mt-1 size-2 rounded-full bg-fg-brand-primary motion-safe:animate-pulse" /> : number.get(x.id)}
              </span>
              <span className="min-w-0 flex-1">
                <span className={cx('text-sm break-words text-primary', whole ? 'block whitespace-pre-wrap' : 'line-clamp-2')}>{x.text}</span>
                {/* High or Low, his tap flips it; who added it and when; New until he opens their To-do tab */}
                <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-tertiary">
                  <button
                    type="button"
                    onClick={() => save('PATCH', { id: x.id, priority: isLow(x) ? 'high' : 'low' })}
                    aria-label={t(
                      `${isLow(x) ? 'Low' : 'High'}: make it ${isLow(x) ? 'High' : 'Low'}`,
                      `${isLow(x) ? 'Thấp' : 'Cao'}: đổi thành ${isLow(x) ? 'Cao' : 'Thấp'}`,
                    )}
                    title={t(`Make it ${isLow(x) ? 'High' : 'Low'}`, `Đổi thành ${isLow(x) ? 'Cao' : 'Thấp'}`)}
                    className={cx(
                      'inline-flex h-6 cursor-pointer items-center rounded-full px-2 text-xs font-semibold ring-1 ring-inset outline-focus-ring focus-visible:outline-2',
                      PRIORITY[isLow(x) ? 'low' : 'high'],
                    )}
                  >
                    {isLow(x) ? t('Low', 'Thấp') : t('High', 'Cao')}
                  </button>
                  <span>
                    <span className="sr-only">{t('Added ', 'Thêm bởi ')}</span>
                    {t('By', 'Bởi')} {x.by ? (agentOf(x.by)?.name ?? x.by) : t('you', 'anh')} · {added(x.at, lang)}
                  </span>
                  {isNew(x) && <span className="rounded bg-brand-solid px-1.5 py-px text-[10px] font-bold tracking-wide text-primary_on-brand uppercase">{t('New', 'Mới')}</span>}
                </span>
                {x.sent && (
                  <span className="mt-0.5 block text-xs font-medium text-brand-secondary">
                    {t('In progress', 'Đang chạy')}
                    {x.sent.at && ` ${t('since', 'từ')} ${new Date(x.sent.at).toLocaleTimeString(localeOf(lang), { hour: 'numeric', minute: '2-digit' })}`}
                    {x.sent.card && t(', with its code change', ', kèm thay đổi code')}
                  </span>
                )}
                {/* when and why it came back; came back twice, the loop leaves it for him */}
                {x.back && !x.sent && (
                  <span className={cx('mt-0.5 block text-xs', x.held ? 'font-medium text-fg-warning-primary' : 'text-tertiary')}>
                    {x.back}
                    {x.held && t(' Back twice, so it waits for you.', ' Đã quay lại 2 lần, đang chờ anh xử lý.')}
                  </span>
                )}
                {/* a time he set on their page: it waits for it (lib/queue.mjs dueItem) */}
                {x.when && !x.sent && (
                  <span className="mt-0.5 block text-xs font-medium text-brand-secondary">
                    {t('Set for', 'Hẹn lúc')} {new Date(x.when).toLocaleString(localeOf(lang), { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                  </span>
                )}
                {x.files.length > 0 && (
                  <span className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-tertiary">
                    {x.files.map((f) => (
                      <span key={f.id} className="flex min-w-0 items-center gap-1">
                        <File04 aria-hidden="true" className="size-3.5 shrink-0" />
                        <span className="truncate">{f.name || t('File', 'Tệp')}</span>
                      </span>
                    ))}
                  </span>
                )}
                {/* a scheduled top item shows its own time above; the reason line would only say it again */}
                {x.id === top && why && !(x.when && why.startsWith('Set for')) && <span className="mt-0.5 block text-xs text-tertiary">{queueWhyText(why, lang)}</span>}
              </span>
              <span className="absolute top-1 right-1 flex opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100">
                {!x.sent && (
                  <button
                    type="button"
                    onClick={() => onSend({ agent, id: x.id })}
                    aria-label={t(`Send ${number.get(x.id)} now`, `Gửi mục ${number.get(x.id)} ngay`)}
                    title={t('Send now, as your message in the open chat', 'Gửi ngay như tin nhắn của anh trong đoạn chat đang mở')}
                    className="flex size-7 cursor-pointer items-center justify-center rounded-md text-tertiary outline-focus-ring hover:bg-white/8 hover:text-brand-secondary focus-visible:outline-2"
                  >
                    <Send01 aria-hidden="true" className="size-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => save('DELETE', { id: x.id })}
                  aria-label={x.sent ? t('Take the one in progress off the to-do', 'Bỏ việc đang chạy khỏi danh sách') : t(`Remove ${number.get(x.id)} from the to-do`, `Xóa mục ${number.get(x.id)} khỏi việc cần làm`)}
                  title={x.sent ? t('Take it off the to-do: it will not come back if its work fails', 'Bỏ khỏi danh sách: việc sẽ không quay lại nếu bị lỗi') : t('Remove from the to-do', 'Xóa khỏi việc cần làm')}
                  className="flex size-7 cursor-pointer items-center justify-center rounded-md text-tertiary outline-focus-ring hover:bg-white/8 hover:text-error-primary focus-visible:outline-2"
                >
                  <XClose aria-hidden="true" className="size-4" />
                </button>
              </span>
            </li>
          ))}
        </ol>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
        className="mt-2"
      >
        <Tray tray={tray} uploading={uploading} onRemove={(id) => setTray((t) => t.filter((m) => m.id !== id))} />
        <div className="flex items-end gap-1 rounded-xl bg-primary_hover px-2 py-1 focus-within:ring-2 focus-within:ring-brand">
          {/* Enter adds; Shift+Enter starts a new line, as in the chat */}
          <textarea
            rows={1}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
              e.preventDefault()
              e.currentTarget.form?.requestSubmit()
            }}
            onPaste={(e) => {
              const files = [...e.clipboardData.files]
              if (!files.length) return
              e.preventDefault()
              upload(files)
            }}
            aria-label={t(`Add to ${name}'s to-do`, `Thêm vào việc cần làm của ${name}`)}
            placeholder={t(`A message, Loom link or file for ${name}`, `Tin nhắn, link Loom hoặc tệp cho ${name}`)}
            className="field-sizing-content max-h-32 min-w-0 flex-1 resize-none bg-transparent px-1 py-2 text-sm text-primary outline-hidden placeholder:text-tertiary"
          />
          <button
            type="button"
            aria-label={t('Attach a file', 'Đính kèm tệp')}
            onClick={() => fileRef.current?.click()}
            className="flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-secondary outline-focus-ring hover:bg-white/8 hover:text-primary focus-visible:outline-2"
          >
            <Paperclip aria-hidden="true" className="size-4" />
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
          <button
            type="submit"
            disabled={!text.trim() && !tray.length}
            className="h-9 shrink-0 cursor-pointer rounded-lg px-3 text-sm font-semibold text-secondary ring-1 ring-primary outline-focus-ring ring-inset hover:bg-white/8 hover:text-primary focus-visible:outline-2 disabled:cursor-default disabled:opacity-50"
          >
            {t('Add', 'Thêm')}
          </button>
        </div>
      </form>
      {error && (
        <p role="alert" className="mt-1 text-xs text-error-primary">
          {error}
        </p>
      )}
    </Panel>
  )
}
