'use client'

/* eslint-disable @next/next/no-img-element -- thumbnails come from /api/upload behind the guard; next/image would fetch
   them again through its optimizer, which the guard does not know */
import { useCallback, useEffect, useRef, useState } from 'react'
import { File04, PlayCircle, XClose } from '@untitledui/icons'
import { readLang, useT } from '@/lib/i18n'

export type Media = { id: string; kind: 'image' | 'video' | 'doc'; name?: string }

// By extension, as the server decides (lib/media.mjs); checked here only to refuse a wrong file before it uploads.
const KINDS: Record<string, Media['kind']> = {
  png: 'image',
  jpg: 'image',
  jpeg: 'image',
  gif: 'image',
  webp: 'image',
  mp4: 'video',
  mov: 'video',
  webm: 'video',
  pdf: 'doc',
  txt: 'doc',
  md: 'doc',
  csv: 'doc',
  tsv: 'doc',
  json: 'doc',
  doc: 'doc',
  docx: 'doc',
  rtf: 'doc',
  odt: 'doc',
  xlsx: 'doc',
  pptx: 'doc',
}
const TAKES = Object.keys(KINDS)
  .map((ext) => `.${ext}`)
  .join(',')
const LABEL: Record<string, string> = {
  pdf: 'PDF',
  txt: 'Text',
  md: 'Markdown',
  csv: 'CSV',
  tsv: 'TSV',
  json: 'JSON',
  doc: 'Word',
  docx: 'Word',
  rtf: 'RTF',
  odt: 'Document',
  xlsx: 'Excel',
  pptx: 'PowerPoint',
}
const extOf = (name: string) => name.split('.').pop()?.toLowerCase() ?? ''
const REMOTE_MAX = 100 * 2 ** 20 // Cloudflare's request body cap on the tunnel's plan
const src = (id: string) => `/api/upload?id=${encodeURIComponent(id)}`

/** One file to the server; its Media, or why it did not go, in a few plain words. */
export async function uploadOne(file: File): Promise<Media | string> {
  const vi = readLang() === 'vi'
  try {
    const r = await fetch('/api/upload', {
      method: 'POST',
      headers: { 'content-type': file.type || 'application/octet-stream', 'x-file-name': encodeURIComponent(file.name) },
      body: file,
    })
    const j = (await r.json().catch(() => ({}))) as { id?: string; kind?: Media['kind']; error?: string }
    if (r.ok && j.id && j.kind) return { id: j.id, kind: j.kind, name: file.name }
    return r.status === 413 ? (vi ? 'quá lớn để gửi' : 'too big to send') : (j.error ?? (vi ? 'không tải lên được' : 'could not upload it'))
  } catch {
    return vi ? 'không kết nối được máy chủ' : 'could not reach the server'
  }
}

/**
 * Files AnhTuan drops, pastes or picks, uploaded at once so they are ready when he sends. `tray` is what goes with the
 * next message. Problems go to `onError` as one plain sentence. Removing a file from the tray leaves it on disk.
 */
// ponytail: uploads are never deleted; a sweep of ~/.hgm-screen/uploads by age once it grows.
export function useUploads(onError: (message: string) => void) {
  const [tray, setTray] = useState<Media[]>([])
  const [uploading, setUploading] = useState(0)
  const trayRef = useRef<Media[]>([]) // read by the page's send(), which must not go stale between renders
  useEffect(() => {
    trayRef.current = tray
  }, [tray])
  const upload = useCallback(
    async (files: File[]) => {
      for (const file of files) {
        const vi = readLang() === 'vi'
        if (!KINDS[extOf(file.name)]) {
          onError(
            vi
              ? `${file.name}: màn hình chỉ nhận ảnh, video, PDF, tệp văn bản và Word, Excel, PowerPoint.`
              : `${file.name}: the screen takes images, videos, PDFs, text files and Word, Excel and PowerPoint files.`,
          )
          continue
        }
        const local = ['localhost', '127.0.0.1'].includes(window.location.hostname)
        if (!local && file.size > REMOTE_MAX) {
          onError(
            vi
              ? `${file.name} vượt quá 100 MB (giới hạn qua hgmguidelines.com). Hãy dán liên kết hoặc mở màn hình ở localhost.`
              : `${file.name} is over 100 MB, the most hgmguidelines.com takes. Paste a link to it instead, or use the screen at localhost.`,
          )
          continue
        }
        setUploading((n) => n + 1)
        const m = await uploadOne(file)
        setUploading((n) => n - 1)
        if (typeof m === 'string') onError(`${file.name}: ${m}.`)
        else setTray((t) => [...t, m])
      }
    },
    [onError],
  )
  return { tray, trayRef, setTray, uploading, upload, accept: TAKES }
}

/** What will go with the next message, each removable, plus a placeholder per file still uploading. */
export function Tray({ tray, uploading, onRemove }: { tray: Media[]; uploading: number; onRemove: (id: string) => void }) {
  const { t: ui } = useT()
  const { t } = useT()
  if (!tray.length && !uploading) return null
  return (
    <ul className="mb-2 flex flex-wrap gap-2">
      {tray.map((m) => (
        <li key={m.id} className="relative">
          {m.kind === 'image' ? (
            <img src={src(m.id)} alt={m.name ?? t('Attached image', 'Ảnh đính kèm')} className="size-16 rounded-lg object-cover ring-1 ring-primary" />
          ) : (
            <span className="flex h-16 max-w-56 items-center gap-2 rounded-lg bg-primary_hover px-3 text-sm text-secondary ring-1 ring-primary">
              {m.kind === 'video' ? <PlayCircle aria-hidden="true" className="size-5 shrink-0" /> : <File04 aria-hidden="true" className="size-5 shrink-0" />}
              <span className="truncate">{m.name ?? (m.kind === 'video' ? ui("Video") : t('Document', 'Tài liệu'))}</span>
            </span>
          )}
          <button
            type="button"
            aria-label={t(`Remove ${m.name ?? 'attachment'}`, `Gỡ ${m.name ?? 'tệp đính kèm'}`)}
            onClick={() => onRemove(m.id)}
            className="absolute -top-1.5 -right-1.5 flex size-5 cursor-pointer items-center justify-center rounded-full bg-primary text-secondary ring-1 ring-primary outline-focus-ring hover:text-primary focus-visible:outline-2"
          >
            <XClose aria-hidden="true" className="size-3" />
          </button>
        </li>
      ))}
      {Array.from({ length: uploading }, (_, i) => (
        <li key={`up-${i}`} className="flex size-16 items-center justify-center rounded-lg bg-primary_hover text-xs text-tertiary ring-1 ring-primary">
          {t('Uploading…', 'Đang tải…')}
        </li>
      ))}
    </ul>
  )
}

/** The images, videos and documents a sent message carried, under its text. An image opens full size in a new tab. */
export function TurnMedia({ ids }: { ids?: string[] }) {
  const { t: ui } = useT()
  const { t } = useT()
  if (!ids?.length) return null
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {ids.map((id) =>
        KINDS[extOf(id)] === 'video' ? (
          <span key={id} className="flex h-10 items-center gap-2 rounded-lg bg-primary_hover px-3 text-sm text-secondary">
            <PlayCircle aria-hidden="true" className="size-4 shrink-0" />
            {ui("Video")}
          </span>
        ) : KINDS[extOf(id)] === 'doc' ? (
          // A PDF or text file opens in a new tab; Word, Excel and PowerPoint download (app/api/upload).
          <a
            key={id}
            href={src(id)}
            target="_blank"
            rel="noreferrer"
            className="flex h-10 items-center gap-2 rounded-lg bg-primary_hover px-3 text-sm text-secondary outline-focus-ring hover:text-primary focus-visible:outline-2"
          >
            <File04 aria-hidden="true" className="size-4 shrink-0" />
            {LABEL[extOf(id)] ?? t('Document', 'Tài liệu')}
          </a>
        ) : (
          <a key={id} href={src(id)} target="_blank" rel="noreferrer" className="rounded-lg outline-focus-ring focus-visible:outline-2">
            <img src={src(id)} alt={t('Attached image', 'Ảnh đính kèm')} className="max-h-40 max-w-64 rounded-lg object-cover ring-1 ring-primary" />
          </a>
        ),
      )}
    </div>
  )
}
