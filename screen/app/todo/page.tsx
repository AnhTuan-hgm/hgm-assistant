'use client'

import { useEffect, useState } from 'react'
import { CheckDone01 } from '@untitledui/icons'
import { groupLabel, isAgents } from '@/components/group-icon'
import { ago, useLibrary } from '@/lib/use-library'

type Item = { key: string; agent: string; name: string; chat: string; at: string; text: string }

/**
 * His to-do from the AI team, one column (AnhTuan's Loom, 2026-10-28: "I should have my own to-do list"): what each
 * agent's last reply needs from him, cards waiting for his Run or Send, and Emma's messages for him (lib/todo.mjs).
 * A line opens that agent's chat; Emma's open the AI team page, where her to-do has them.
 */
export default function TodoPage() {
  const [items, setItems] = useState<Item[] | null>(null)
  const [error, setError] = useState('')
  const { groups } = useLibrary()
  const ai = groups.find((g) => isAgents(groupLabel(g.name)))
  useEffect(() => {
    const load = () =>
      fetch('/api/todo')
        .then((r) => r.json().then((j) => (r.ok ? (setItems(j.items), setError('')) : setError(j.error ?? 'Could not load the to-do.'))))
        .catch(() => setError('Could not reach the server.'))
    load()
    const t = setInterval(load, 30_000)
    return () => clearInterval(t)
  }, [])
  return (
    <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
      <header className="flex items-center gap-3 px-6 pt-8 pb-4 md:px-10">
        <CheckDone01 aria-hidden="true" className="size-6 text-fg-quaternary" />
        <h1 className="text-display-xs font-semibold text-primary">My to-do</h1>
        {items && <span className="text-md text-tertiary">{items.length}</span>}
      </header>
      <div className="max-w-3xl px-3 pb-10 md:px-7">
        {error && <p className="px-3 text-sm text-error-primary">{error}</p>}
        {!items && !error && <p className="px-3 text-sm text-tertiary">Loading…</p>}
        {items?.length === 0 && <p className="px-3 text-sm text-tertiary">Nobody on the AI team is waiting on you.</p>}
        <ul className="flex flex-col gap-0.5">
          {items?.map((i) => (
            <li key={i.key}>
              <a
                href={i.chat ? `/?chat=${i.chat}` : ai ? `/groups/${ai.id}` : '/'}
                data-own-tab
                className="flex items-baseline gap-3 rounded-lg px-3 py-2.5 outline-focus-ring hover:bg-primary_hover focus-visible:outline-2"
              >
                <span className="w-14 shrink-0 text-sm font-semibold text-primary">{i.name}</span>
                <span className="min-w-0 flex-1 text-sm text-secondary">{i.text}</span>
                {i.at && <span className="shrink-0 text-xs text-tertiary">{ago(i.at)}</span>}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </main>
  )
}
