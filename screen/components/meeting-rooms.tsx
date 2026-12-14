'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Hash01, Monitor01, Plus, Trash01, Users01, XClose } from '@untitledui/icons'
import { Mark, type Agent } from '@/components/agent-orbit'
import { ConfirmDialog, Frame, button, quiet } from '@/components/dialogs'
import { AGENTS, WHOLE_TEAM } from '@/lib/agents.mjs'
import { cx } from '@/lib/cx'
import type { Lang, ShareWindow } from '@/lib/frame'
import { agentRole, agoText, localeOf, readLang, useT } from '@/lib/i18n'
import { TZ } from '@/lib/settings.mjs'
import { send } from '@/lib/use-library'

/** A meeting room (lib/rooms.mjs); its id is its chat's. */
export type Room = { id: string; name: string; chair: string; members: string[]; decisions: { text: string; at: string }[] }

const agentOf = (id: string) => AGENTS.find((a) => a.id === id)
/** Everyone in the room, the chair first. */
const people = (r: Room) => [r.chair, ...r.members].map(agentOf).filter((a): a is Agent => Boolean(a))

/** The rooms: read when the AI page opens (the first read ever makes Design, Dev and Whole team) and after each change. */
export function useRooms(group: string) {
  const [rooms, setRooms] = useState<Room[] | null>(null)
  const load = useCallback(() => {
    fetch(`/api/agents/rooms?group=${encodeURIComponent(group)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => setRooms(j?.rooms ?? []))
      .catch(() => setRooms([]))
  }, [group])
  useEffect(load, [load])
  /** One change; answers an error to show, or null once it is saved, after `then` has the rooms as they now stand. */
  const change = async (method: string, body: unknown, then?: (rooms: Room[]) => void) => {
    const r = await send('/api/agents/rooms', method, body).catch(() => null)
    const j = await r?.json().catch(() => null)
    if (!r?.ok || !j) {
      const vi = readLang() === 'vi'
      return j?.error ? (vi ? `Không lưu được: ${j.error}.` : `Could not save that: ${j.error}.`) : vi ? 'Không lưu được. Thử lại nhé.' : 'Could not save that. Try again.'
    }
    setRooms(j.rooms)
    then?.(j.rooms)
    return null
  }
  return { rooms, load, change }
}

const TOOL = 'flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-secondary ring-1 ring-primary outline-focus-ring ring-inset hover:bg-primary_hover hover:text-primary focus-visible:outline-2 disabled:cursor-default disabled:opacity-50'

const TILE = 'flex shrink-0 cursor-pointer flex-col gap-1.5 rounded-xl px-3 py-2.5 text-left ring-1 outline-focus-ring ring-inset focus-visible:outline-2'

/**
 * The rooms left of the org chart (AnhTuan's Loom and Figma sketch, 2026-10-30), a tile each with its name and faces, the
 * chair first, then + New room. A phone has no room beside the chart, nor the big chart a narrow column (the @container
 * in agent-orbit.tsx): there the tiles run across above it. `small`: beside the small chart, with an agent or room open.
 * The Team channel comes first, Sophia's, with no delete (lib/channel.mjs); `channel`: it is the one open.
 */
export function RoomTiles({ rooms, current, channel, wide, small, onOpen, onChannel, onCreate }: { rooms: Room[]; current: string; channel: boolean; wide: boolean; small: boolean; onOpen: (r: Room) => void; onChannel: () => void; onCreate: (body: { name: string; chair: string; members: string[] }) => Promise<string | null> }) {
  const { t } = useT()
  const [making, setMaking] = useState(false)
  // a tile's width when they run across; in the column they fill it
  const across = !small && 'w-36 @min-[48rem]:w-auto'
  const sophia = agentOf('sophia')
  return (
    // its top level with the chart's (agent-orbit.tsx py-4 / py-6)
    <nav
      aria-label={t('Meeting rooms', 'Phòng họp')}
      className={cx(
        'flex shrink-0 gap-2',
        !wide ? 'w-full overflow-x-auto pt-2 pb-1' : small ? 'w-full flex-col' : 'flex-wrap pt-6 @min-[48rem]:w-44 @min-[48rem]:flex-col',
      )}
    >
      <button
        type="button"
        onClick={onChannel}
        aria-current={channel ? 'true' : undefined}
        aria-label={t(
          'Team channel, kept by Sophia: what the team finished and what you sent, ran or pushed live',
          'Kênh nhóm, do Sophia ghi chép: những gì cả đội đã xong và những gì anh đã gửi, chạy hoặc đưa lên bản chính',
        )}
        className={cx(TILE, across, channel ? 'bg-primary_hover ring-brand' : 'ring-secondary hover:bg-primary_hover')}
      >
        <span className="flex items-center gap-1 truncate text-sm font-semibold text-primary">
          <Hash01 aria-hidden="true" className="size-4 shrink-0 text-fg-quaternary" />
          {t('Team channel', 'Kênh nhóm')}
        </span>
        <span aria-hidden="true" className="flex items-center gap-1.5">
          {sophia && <Mark agent={sophia} className="size-6" />}
          <span className="truncate text-xs text-tertiary">{t('Sophia keeps it', 'Sophia ghi chép')}</span>
        </span>
      </button>
      {rooms.map((r) => {
        const faces = people(r)
        return (
          <button
            key={r.id}
            type="button"
            onClick={() => onOpen(r)}
            aria-current={current === r.id ? 'true' : undefined}
            aria-label={t(`${r.name} room: ${faces.map((a) => a.name).join(', ')}`, `Phòng ${r.name}: ${faces.map((a) => a.name).join(', ')}`)}
            className={cx(TILE, across, current === r.id ? 'bg-primary_hover ring-brand' : 'ring-secondary hover:bg-primary_hover')}
          >
            <span className="truncate text-sm font-semibold text-primary">{r.name}</span>
            <span aria-hidden="true" className="flex items-center -space-x-1.5">
              {faces.slice(0, small ? 4 : 5).map((a) => (
                <Mark key={a.id} agent={a} className="size-6 ring-2 ring-[color:var(--color-bg-primary)]" />
              ))}
              {faces.length > (small ? 4 : 5) && <span className="pl-2.5 text-xs text-tertiary">+{faces.length - (small ? 4 : 5)}</span>}
            </span>
          </button>
        )
      })}
      <button type="button" onClick={() => setMaking(true)} className={cx(TOOL, 'justify-center', across, !small && 'h-auto self-stretch @min-[48rem]:h-8 @min-[48rem]:self-auto')}>
        <Plus aria-hidden="true" className="size-4" />
        {t('New room', 'Phòng mới')}
      </button>
      {making && <NewRoom onCreate={onCreate} onClose={() => setMaking(false)} />}
    </nav>
  )
}

/** + New room: its name, its chair and who else is in it. */
function NewRoom({ onCreate, onClose }: { onCreate: (body: { name: string; chair: string; members: string[] }) => Promise<string | null>; onClose: () => void }) {
  const { lang, t } = useT()
  const [name, setName] = useState('')
  const [chair, setChair] = useState(AGENTS[0].id)
  const [members, setMembers] = useState<string[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const field = 'h-11 w-full rounded-lg bg-primary px-3.5 text-md text-primary shadow-xs ring-1 ring-primary ring-inset outline-hidden focus:ring-2 focus:ring-brand'
  return (
    <Frame title={t('New room', 'Phòng mới')} onClose={onClose}>
      <form
        className="mt-4 flex flex-col gap-4"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!name.trim() || busy) return
          setBusy(true)
          const err = await onCreate({ name, chair, members: members.filter((m) => m !== chair) })
          setBusy(false)
          if (err) setError(err)
          else onClose()
        }}
      >
        <label className="flex flex-col gap-1.5 text-sm font-medium text-secondary">
          {t('Name', 'Tên phòng')}
          <input autoFocus value={name} maxLength={40} onChange={(e) => setName(e.target.value)} className={field} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-secondary">
          {t('Chair', 'Chủ tọa')}
          <select value={chair} onChange={(e) => setChair(e.target.value)} className={field}>
            {AGENTS.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} · {agentRole(a.id, a.role, lang)}
              </option>
            ))}
          </select>
        </label>
        <fieldset>
          <legend className="text-sm font-medium text-secondary">{t('Members', 'Thành viên')}</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-0.5">
            {AGENTS.filter((a) => a.id !== chair).map((a) => (
              <label key={a.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-primary hover:bg-primary_hover">
                <input
                  type="checkbox"
                  checked={members.includes(a.id)}
                  onChange={(e) => setMembers((m) => (e.target.checked ? [...m, a.id] : m.filter((x) => x !== a.id)))}
                  className="size-4 accent-[var(--color-fg-brand-primary)]"
                />
                <Mark agent={a} className="size-6" />
                {a.name}
              </label>
            ))}
          </div>
        </fieldset>
        {error && (
          <p role="alert" className="text-sm text-error-primary">
            {error}
          </p>
        )}
        <div className="mt-2 flex gap-3">
          <button type="button" onClick={onClose} className={quiet}>
            {t('Cancel', 'Hủy')}
          </button>
          <button type="submit" disabled={!name.trim() || busy} className={cx(button, 'bg-brand-solid text-primary_on-brand hover:bg-brand-solid_hover')}>
            {t('Create room', 'Tạo phòng')}
          </button>
        </div>
      </form>
    </Frame>
  )
}

/**
 * The open room's header: its name and faces, the chair first and marked, × on a member to take them out and Add to bring
 * one in; Share screen, Go round, and Delete with an are-you-sure, after which its chat stays in the chair's chats.
 * Whole team has no Delete (lib/rooms.mjs deleteRoom refuses it too).
 */
export function RoomHeader({ room, busy, onChange, onGoRound, onDeleted }: { room: Room; busy: boolean; onChange: (method: string, body: unknown) => Promise<string | null>; onGoRound: () => void; onDeleted: () => void }) {
  const { lang, t } = useT()
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [sharing, setSharing] = useState<MediaStream | null>(null)
  const alive = useRef(true) // a picker answered after the room closed stops what it shared at once
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  // His screen shared with the room (AnhTuan's Loom, 2026-10-30: "How to Share Screen in Real Time"). Nothing is sent
  // while it runs: each message he sends here takes one PNG of it then (ShareWindow, app/page.tsx send). Stop, Chrome's
  // own Stop sharing, or the room closing (this header goes) ends it.
  useEffect(() => {
    if (!sharing) return
    const video = document.createElement('video')
    video.muted = true
    video.srcObject = sharing
    video.play().catch(() => {})
    const page = window as ShareWindow
    page.hgmShareFrame = async () => {
      const canvas = document.createElement('canvas')
      canvas.width = video.videoWidth
      canvas.height = video.videoHeight
      const draw = canvas.getContext('2d')
      if (!draw || !canvas.width) return null // no frame yet
      draw.drawImage(video, 0, 0)
      return new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/png'))
    }
    const track = sharing.getVideoTracks()[0]
    const ended = () => setSharing(null)
    track?.addEventListener('ended', ended)
    return () => {
      track?.removeEventListener('ended', ended)
      delete page.hgmShareFrame
      sharing.getTracks().forEach((t) => t.stop())
      video.srcObject = null
    }
  }, [sharing])
  const share = async () => {
    setError('')
    const vi = readLang() === 'vi'
    if (!navigator.mediaDevices?.getDisplayMedia) return setError(vi ? 'Trình duyệt này không chia sẻ màn hình được.' : 'This browser cannot share a screen.')
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true })
      if (alive.current) setSharing(stream)
      else stream.getTracks().forEach((t) => t.stop())
    } catch (e) {
      // NotAllowedError: he closed the picker, nothing to say
      if (alive.current && (e as Error).name !== 'NotAllowedError') {
        setError(vi ? `Không chia sẻ được màn hình: ${(e as Error).message}` : `Could not share the screen: ${(e as Error).message}`)
      }
    }
  }
  const chair = agentOf(room.chair)
  const members = (ids: string[]) => onChange('PUT', { id: room.id, members: ids }).then((e) => setError(e ?? ''))
  const out = AGENTS.filter((a) => a.id !== room.chair && !room.members.includes(a.id))
  return (
    <div className="border-b border-secondary px-4 py-3 md:px-6">
      <div className="flex items-center gap-2">
        <Users01 aria-hidden="true" className="size-5 shrink-0 text-fg-quaternary" />
        <h2 className="min-w-0 flex-1 truncate text-md font-semibold text-primary">
          {room.name} <span className="font-normal text-tertiary">· {t(`${chair?.name ?? room.chair} chairs`, `${chair?.name ?? room.chair} chủ trì`)}</span>
        </h2>
        {busy && (
          <span role="status" className="flex shrink-0 items-center gap-2 text-sm text-tertiary">
            <span aria-hidden="true" className="size-2 rounded-full bg-busy motion-safe:animate-pulse" />
            {t('Thinking…', 'Đang nghĩ…')}
          </span>
        )}
        <button type="button" disabled={busy} onClick={onGoRound} title={t('Everyone here gives one line, then the room stops', 'Mỗi người ở đây phát biểu một câu rồi phòng dừng lại')} className={TOOL}>
          {t('Go round', 'Đi một vòng')}
        </button>
        {room.name !== WHOLE_TEAM && (
          <button
            type="button"
            onClick={() => setDeleting(true)}
            aria-label={t(`Delete the ${room.name} room`, `Xóa phòng ${room.name}`)}
            title={t('Delete room', 'Xóa phòng')}
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-tertiary outline-focus-ring hover:bg-white/8 hover:text-error-primary focus-visible:outline-2"
          >
            <Trash01 aria-hidden="true" className="size-4" />
          </button>
        )}
      </div>
      {/* Share screen sits by the faces, which leave room, so the room's name keeps its line */}
      <div className="mt-2 flex items-start gap-2">
        <ul aria-label={t('In the room', 'Trong phòng')} className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          {people(room).map((a) => (
            <li key={a.id} className="group flex items-center gap-1.5 rounded-full py-0.5 pr-1 pl-0.5 ring-1 ring-secondary ring-inset">
              <Mark agent={a} className="size-6" />
              <span className="text-xs font-medium text-primary">{a.name}</span>
              {a.id === room.chair ? (
                <span className="pr-1.5 text-[11px] text-tertiary">{t('chair', 'chủ tọa')}</span>
              ) : (
                <button
                  type="button"
                  onClick={() => members(room.members.filter((m) => m !== a.id))}
                  aria-label={t(`Take ${a.name} out of the room`, `Mời ${a.name} ra khỏi phòng`)}
                  title={t(`Take ${a.name} out`, `Bỏ ${a.name} ra`)}
                  className="flex size-5 cursor-pointer items-center justify-center rounded-full text-tertiary outline-focus-ring hover:bg-white/8 hover:text-error-primary focus-visible:outline-2"
                >
                  <XClose aria-hidden="true" className="size-3.5" />
                </button>
              )}
            </li>
          ))}
          {out.length > 0 && (
            <li>
              {/* a native select: the list of who is not in it yet, picked straight in */}
              <label className="relative flex h-7 cursor-pointer items-center gap-1 rounded-full px-2 text-xs font-semibold text-secondary ring-1 ring-primary ring-inset focus-within:outline-2 focus-within:outline-focus-ring hover:bg-primary_hover hover:text-primary">
                <Plus aria-hidden="true" className="size-3.5" />
                {t('Add', 'Thêm')}
                <select
                  value=""
                  onChange={(e) => e.target.value && members([...room.members, e.target.value])}
                  aria-label={t('Add someone to the room', 'Thêm người vào phòng')}
                  className="absolute inset-0 cursor-pointer opacity-0"
                >
                  <option value="">{t('Add someone', 'Thêm thành viên')}</option>
                  {out.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} · {agentRole(a.id, a.role, lang)}
                    </option>
                  ))}
                </select>
              </label>
            </li>
          )}
        </ul>
        {sharing ? (
          <span className="flex h-7 shrink-0 items-center gap-1.5 rounded-full pr-0.5 pl-2.5 text-xs font-semibold text-error-primary ring-1 ring-error ring-inset">
            <span aria-hidden="true" className="size-2 rounded-full bg-error-solid motion-safe:animate-pulse" />
            {t('Sharing', 'Đang chia sẻ')}
            <button
              type="button"
              onClick={() => setSharing(null)}
              aria-label={t('Stop sharing your screen', 'Dừng chia sẻ màn hình')}
              className="flex h-6 cursor-pointer items-center rounded-full px-2 text-xs font-semibold text-secondary outline-focus-ring hover:bg-white/8 hover:text-primary focus-visible:outline-2"
            >
              {t('Stop', 'Dừng')}
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={share}
            title={t('Each message you send here takes a picture of the screen you share', 'Mỗi tin nhắn anh gửi ở đây sẽ chụp kèm một ảnh từ màn hình đang chia sẻ')}
            className="flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-full px-2.5 text-xs font-semibold text-secondary ring-1 ring-primary outline-focus-ring ring-inset hover:bg-primary_hover hover:text-primary focus-visible:outline-2"
          >
            <Monitor01 aria-hidden="true" className="size-3.5" />
            {t('Share screen', 'Chia sẻ màn hình')}
          </button>
        )}
      </div>
      {error && <p className="mt-1.5 text-xs text-error-primary">{error}</p>}
      {deleting && (
        <ConfirmDialog
          title={t('Delete room?', 'Xóa phòng?')}
          body={
            lang === 'vi' ? (
              <>
                “{room.name}” sẽ bị xóa. Đoạn chat vẫn được giữ trong danh sách chat của {chair?.name ?? 'chủ tọa'}.
              </>
            ) : (
              <>
                “{room.name}” goes. Its chat stays, in {chair?.name ?? 'the chair'}&apos;s chats.
              </>
            )
          }
          onClose={() => setDeleting(false)}
          onConfirm={async () => {
            const e = await onChange('DELETE', { id: room.id })
            if (!e) {
              setDeleting(false)
              onDeleted()
            }
            return e
          }}
        />
      )}
    </div>
  )
}

/** One line of the Team channel (lib/channel.mjs). */
export type ChannelLine = { id: string; at: string; agent: string; text: string; link: string; chat: string }

const when = (at: string, lang: Lang) => new Date(at).toLocaleString(localeOf(lang), { timeZone: TZ, weekday: 'short', hour: 'numeric', minute: '2-digit' })
const linkName = (url: string, lang: Lang) => {
  const pr = url.match(/github\.com\/[^/]+\/([^/]+)\/pull\/(\d+)/)
  if (pr) return `${pr[1]} #${pr[2]}`
  try {
    return new URL(url).hostname
  } catch {
    return lang === 'vi' ? 'Liên kết' : 'Link'
  }
}

/**
 * The Team channel, in the team's panel when its tile is open: one line each, newest first, with its time, agent and link
 * (AnhTuan's Loom, 2026-11-02). Read only: the team's finished work and his Send, Run and Push live fill it. Open chat
 * shows the chat the line came from. Summarize asks Sophia for the short version in her chat (AnhTuan's Loom, 2026-11-02).
 */
export function ChannelFeed({ lines, onOpenChat, onSummarize }: { lines: ChannelLine[] | null; onOpenChat: (l: ChannelLine) => void; onSummarize: () => void }) {
  const { lang, t } = useT()
  return (
    <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 md:px-6">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 className="flex items-center gap-1.5 text-md font-semibold text-primary">
          <Hash01 aria-hidden="true" className="size-5 shrink-0 text-fg-quaternary" />
          {t('Team channel', 'Kênh nhóm')} <span className="font-normal text-tertiary">· {t('Sophia keeps it', 'Sophia ghi chép')}</span>
        </h2>
        <button
          type="button"
          onClick={onSummarize}
          aria-label={t(
            'Summarize: ask Sophia in her chat for what needs you, what was done, and the noise',
            'Tóm tắt: hỏi Sophia trong đoạn chat của cô ấy về việc cần anh, việc đã xong và các tin phụ',
          )}
          className="h-8 shrink-0 cursor-pointer rounded-lg px-3 text-sm font-semibold text-secondary ring-1 ring-primary outline-focus-ring ring-inset hover:bg-primary_hover hover:text-primary focus-visible:outline-2"
        >
          {t('Summarize', 'Tóm tắt')}
        </button>
      </div>
      <p className="mt-1 text-sm text-tertiary">
        {t(
          'The last 48 hours: what the team finished, and what you sent, ran or pushed live. Every agent reads it before asking you for anything.',
          'Trong 48 giờ qua: những gì cả đội đã làm xong, và những gì anh đã gửi, chạy hoặc đưa lên bản chính. Mọi agent đều đọc kênh này trước khi hỏi anh.',
        )}
      </p>
      {lines === null && <p className="mt-4 text-sm text-tertiary">{t('Loading the channel…', 'Đang tải kênh nhóm…')}</p>}
      {lines?.length === 0 && <p className="mt-4 text-sm text-tertiary">{t('Nothing in the last 48 hours.', 'Không có gì trong 48 giờ qua.')}</p>}
      <ul className="mt-3 flex flex-col">
        {lines?.map((l) => {
          const a = agentOf(l.agent)
          return (
            <li key={l.id} className="flex items-start gap-3 rounded-lg px-2 py-2.5">
              {a ? <Mark agent={a} className="size-8 shrink-0" /> : <Users01 aria-hidden="true" className="size-8 shrink-0 p-1.5 text-fg-quaternary" />}
              <div className="min-w-0 flex-1">
                <p className="flex items-baseline gap-2">
                  <span className="text-sm font-semibold text-primary">{a?.name ?? 'AnhTuan'}</span>
                  <time dateTime={l.at} className="text-xs text-tertiary">
                    {when(l.at, lang)}
                  </time>
                </p>
                <p className="mt-0.5 text-sm break-words text-secondary">{l.text}</p>
                {(l.link || (l.chat && a)) && (
                  <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold">
                    {l.link && (
                      <a href={l.link} target="_blank" rel="noreferrer" className="text-brand-secondary underline underline-offset-2">
                        {linkName(l.link, lang)}
                      </a>
                    )}
                    {l.chat && a && (
                      <button type="button" onClick={() => onOpenChat(l)} className="cursor-pointer text-secondary underline underline-offset-2 outline-focus-ring hover:text-primary focus-visible:outline-2">
                        {t('Open chat', 'Mở chat')}
                      </button>
                    )}
                  </p>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/**
 * What the room agreed, newest first, as its chair keeps it, and the cards made there (lib/rooms.mjs addDecisions), down
 * the AI page's left column (agent-orbit.tsx).
 */
export function Decisions({ room }: { room: Room }) {
  const { lang, t } = useT()
  const list = [...room.decisions].reverse()
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-4 py-4">
      <h2 className="text-sm font-semibold text-primary">
        {t('Decisions', 'Quyết định')} <span className="font-normal text-tertiary">· {list.length}</span>
      </h2>
      {list.length === 0 && (
        <p className="mt-2 text-sm text-tertiary">
          {t(
            `Nothing agreed yet. ${agentOf(room.chair)?.name ?? 'The chair'} adds what the room agrees here, and each card made in it.`,
            `Chưa có quyết định nào. ${agentOf(room.chair)?.name ?? 'Chủ tọa'} sẽ ghi lại những gì cả phòng thống nhất và các thẻ được tạo ở đây.`,
          )}
        </p>
      )}
      <ul className="mt-1 flex flex-col">
        {list.map((d, i) => (
          <li key={`${d.at}-${i}`} className="flex items-baseline gap-3 rounded-lg px-2 py-2">
            <span className={cx('min-w-0 flex-1 text-sm', d.text.startsWith('Card: ') ? 'text-secondary' : 'text-primary')}>{d.text}</span>
            <span className="shrink-0 text-xs text-tertiary">{agoText(d.at, lang)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
