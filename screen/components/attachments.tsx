'use client'

/* eslint-disable @next/next/no-img-element -- thumbnails come from /api/upload behind the guard; next/image would fetch
   them again through its optimizer, which the guard does not know */
import { useCallback, useEffect, useRef, useState } from 'react'
import { PlayCircle, XClose } from '@untitledui/icons'

export type Media = { id: string; kind: 'image' | 'video'; name?: string }

const TAKES = 'image/png,image/jpeg,image/gif,image/webp,video/mp4,video/quicktime,video/webm'
const REMOTE_MAX = 100 * 2 ** 20 // Cloudflare's request body cap on the tunnel's plan
const isVideo = (id: string) => /\.(mp4|mov|webm)$/.test(id)
const src = (id: string) => `/api/upload?id=${encodeURIComponent(id)}`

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
        if (!TAKES.split(',').includes(file.type)) {
          onError(`${file.name}: the screen takes PNG, JPEG, GIF and WebP images and MP4, MOV and WebM videos.`)
          continue
        }
        const local = ['localhost', '127.0.0.1'].includes(window.location.hostname)
        if (!local && file.size > REMOTE_MAX) {
          onError(`${file.name} is over 100 MB, the most hgmguidelines.com takes. Paste a link to it instead, or use the screen at localhost.`)
          continue
        }
        setUploading((n) => n + 1)
        try {
          const r = await fetch('/api/upload', { method: 'POST', headers: { 'content-type': file.type }, body: file })
          const j = (await r.json().catch(() => ({}))) as { id?: string; kind?: Media['kind']; error?: string }
          if (r.ok && j.id && j.kind) setTray((t) => [...t, { id: j.id!, kind: j.kind!, name: file.name }])
          else onError(`${file.name}: ${r.status === 413 ? 'too big to send' : (j.error ?? 'could not upload it')}.`)
        } catch {
          onError(`${file.name}: could not reach the server.`)
        } finally {
          setUploading((n) => n - 1)
        }
      }
    },
    [onError],
  )
  return { tray, trayRef, setTray, uploading, upload, accept: TAKES }
}

/** What will go with the next message, each removable, plus a placeholder per file still uploading. */
export function Tray({ tray, uploading, onRemove }: { tray: Media[]; uploading: number; onRemove: (id: string) => void }) {
  if (!tray.length && !uploading) return null
  return (
    <ul className="mb-2 flex flex-wrap gap-2">
      {tray.map((m) => (
        <li key={m.id} className="relative">
          {m.kind === 'image' ? (
            <img src={src(m.id)} alt={m.name ?? 'Attached image'} className="size-16 rounded-lg object-cover ring-1 ring-primary" />
          ) : (
            <span className="flex h-16 max-w-56 items-center gap-2 rounded-lg bg-primary_hover px-3 text-sm text-secondary ring-1 ring-primary">
              <PlayCircle aria-hidden="true" className="size-5 shrink-0" />
              <span className="truncate">{m.name ?? 'Video'}</span>
            </span>
          )}
          <button
            type="button"
            aria-label={`Remove ${m.name ?? 'attachment'}`}
            onClick={() => onRemove(m.id)}
            className="absolute -top-1.5 -right-1.5 flex size-5 cursor-pointer items-center justify-center rounded-full bg-primary text-secondary ring-1 ring-primary outline-focus-ring hover:text-primary focus-visible:outline-2"
          >
            <XClose aria-hidden="true" className="size-3" />
          </button>
        </li>
      ))}
      {Array.from({ length: uploading }, (_, i) => (
        <li key={`up-${i}`} className="flex size-16 items-center justify-center rounded-lg bg-primary_hover text-xs text-tertiary ring-1 ring-primary">
          Uploading…
        </li>
      ))}
    </ul>
  )
}

/** The images and videos a sent message carried, under its text. An image opens full size in a new tab. */
export function TurnMedia({ ids }: { ids?: string[] }) {
  if (!ids?.length) return null
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {ids.map((id) =>
        isVideo(id) ? (
          <span key={id} className="flex h-10 items-center gap-2 rounded-lg bg-primary_hover px-3 text-sm text-secondary">
            <PlayCircle aria-hidden="true" className="size-4 shrink-0" />
            Video
          </span>
        ) : (
          <a key={id} href={src(id)} target="_blank" rel="noreferrer" className="rounded-lg outline-focus-ring focus-visible:outline-2">
            <img src={src(id)} alt="Attached image" className="max-h-40 max-w-64 rounded-lg object-cover ring-1 ring-primary" />
          </a>
        ),
      )}
    </div>
  )
}
