'use client'

import { useEffect, useState } from 'react'
import { Mark } from '@/components/agent-orbit'
import { Face, type Person } from '@/components/team-orbit'
import { AGENTS } from '@/lib/agents.mjs'
import type { OpenDm } from '@/lib/open-dm'

/**
 * The Web team people across the top of every tab (AnhTuan's Loom of 2026-11-10: "any page I click should always show
 * this"): Emma, who keeps his DMs with them, then each person with a red count while they wait on him. A tap hands the
 * DM to the AI team page through onOpen (components/tabs-shell.tsx). The AI page's own strip shows only the AI team.
 */
export function WebTeamStrip({ onOpen }: { onOpen: (d: OpenDm) => void }) {
  const [people, setPeople] = useState<Person[]>([])
  useEffect(() => {
    const read = () =>
      fetch('/api/gchat/team')
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          if (j?.people) setPeople(j.people)
        })
        .catch(() => {})
    read()
    const t = setInterval(read, 60_000)
    return () => clearInterval(t)
  }, [])

  const emma = AGENTS.find((a: { id: string }) => a.id === 'emma')
  if (people.length === 0) return null
  return (
    <nav
      aria-label="Web team"
      className="flex h-14 shrink-0 flex-row items-center gap-2 overflow-x-auto overscroll-contain border-b border-secondary bg-primary px-4"
    >
      {emma && (
        <button
          type="button"
          onClick={() => onOpen({ agent: 'emma' })}
          title="Emma keeps these DMs: who waits on you, and your reply drafts"
          aria-label="Emma, who keeps your DMs with the web team"
          className="cursor-pointer rounded-full outline-focus-ring focus-visible:outline-2"
        >
          <Mark agent={emma} className="size-8" />
        </button>
      )}
      <span aria-hidden="true" className="h-6 w-px shrink-0 bg-[var(--color-border-secondary)]" />
      {people.map((p) => (
        <button
          key={p.space}
          type="button"
          onClick={() => onOpen({ space: p.space })}
          aria-label={`${p.name}${p.waiting.length ? `, ${p.waiting.length} waiting on you` : ''}`}
          title={`${p.name}${p.waiting.length ? `: ${p.waiting.length} waiting on you` : ''}`}
          className="relative shrink-0 cursor-pointer rounded-full ring-2 ring-transparent outline-focus-ring focus-visible:outline-2"
        >
          <Face src={p.avatar} name={p.name} className="size-10 text-sm" />
          {p.waiting.length > 0 && (
            <span
              aria-hidden="true"
              className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-error-solid px-1 text-[10px] font-semibold text-white ring-2 ring-[color:var(--color-bg-primary)]"
            >
              {p.waiting.length}
            </span>
          )}
        </button>
      ))}
    </nav>
  )
}
