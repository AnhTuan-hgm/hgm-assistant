'use client'

import { useEffect, useState } from 'react'
import { agoText, readLang, useT } from '@/lib/i18n'

type File = { path: string; name: string; date: string }
type Group = { client: string; files: File[] }

const button =
  'rounded-lg px-3.5 py-2 text-sm font-semibold outline-focus-ring transition duration-100 ease-linear focus-visible:outline-2 focus-visible:outline-offset-2'

/**
 * The "AI design team" folder on the AI page: the design HTML files in the hub's designs/ folder, by client, newest first.
 * A file opens below the list in a read-only view (the server sandboxes it). Empty until files are added to that folder.
 */
export function DesignFolder({ className }: { className?: string }) {
  const { lang, t } = useT()
  const [groups, setGroups] = useState<Group[] | null>(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState<File | null>(null)
  useEffect(() => {
    const vi = readLang() === 'vi'
    fetch('/api/designs')
      .then(async (r) => {
        const j = await r.json().catch(() => ({})) // a refused request answers plain text, not JSON
        if (!r.ok) throw new Error(j.error ?? (vi ? 'Không đọc được thư mục.' : 'Could not read the folder.'))
        setGroups(j.groups)
      })
      .catch((e: Error) => setError(e.message || (vi ? 'Không kết nối được máy chủ.' : 'Could not reach the server.')))
  }, [])
  const count = groups?.reduce((n, g) => n + g.files.length, 0)
  return (
    <section aria-label={t('AI design team', 'Nhóm thiết kế AI')} className={className}>
      <h2 className="text-sm font-semibold text-primary">
        {t('AI design team', 'Nhóm thiết kế AI')} <span className="font-normal text-tertiary">· {count ?? '…'}</span>
      </h2>
      <p className="mt-1 text-xs text-tertiary">
        {t('Design HTML files from the hub\'s designs folder, by client, newest first. Read only.', 'Các tệp thiết kế HTML trong thư mục designs của hub, theo khách hàng, mới nhất trước. Chỉ đọc.')}
      </p>
      {error && <p className="mt-2 text-sm text-error-primary">{error}</p>}
      {!groups && !error && <p className="mt-2 text-sm text-tertiary">{t('Reading the folder…', 'Đang đọc thư mục…')}</p>}
      {groups && groups.length === 0 && (
        <p className="mt-2 text-sm text-tertiary">{t('No design files yet. Files added to the hub\'s designs folder show here.', 'Chưa có tệp thiết kế nào. Tệp thêm vào thư mục designs sẽ hiện ở đây.')}</p>
      )}
      {groups?.map((g) => (
        <div key={g.client} className="mt-3">
          <h3 className="text-xs font-semibold text-secondary">{g.client}</h3>
          <ul className="mt-1 flex flex-col gap-1.5">
            {g.files.map((f) => (
              <li key={f.path}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur() // holding Space to talk must not press it again
                    setOpen(f)
                  }}
                  aria-pressed={open?.path === f.path}
                  className={`${button} flex w-full items-center gap-3 text-left text-primary ring-1 ring-secondary ring-inset hover:bg-primary_hover ${open?.path === f.path ? 'bg-secondary' : ''}`}
                >
                  <span className="min-w-0 flex-1 truncate">{f.name}</span>
                  <span className="shrink-0 text-xs font-normal text-tertiary">{agoText(f.date, lang)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {open && (
        <div className="mt-4">
          <div className="flex items-center gap-2">
            <p className="min-w-0 flex-1 truncate text-sm font-semibold text-primary">{open.path}</p>
            <button
              type="button"
              onClick={() => setOpen(null)}
              className="shrink-0 cursor-pointer rounded-lg px-2 py-1 text-xs font-semibold text-secondary ring-1 ring-primary outline-focus-ring ring-inset hover:bg-primary_hover hover:text-primary focus-visible:outline-2"
            >
              {t('Close', 'Đóng')}
            </button>
          </div>
          <iframe
            key={open.path}
            title={`${open.name}, ${t('read only', 'chỉ đọc')}`}
            src={`/api/designs?file=${encodeURIComponent(open.path)}`}
            sandbox=""
            className="mt-2 h-[70vh] w-full rounded-lg bg-white ring-1 ring-secondary"
          />
        </div>
      )}
    </section>
  )
}
