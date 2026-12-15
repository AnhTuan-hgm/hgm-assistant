'use client'

import { useT } from '@/lib/i18n'
import { ClipboardCheck } from '@untitledui/icons'
import { DaySummary } from '@/components/day-summary'
import { DailyUpdate } from '@/components/daily-update'
import { SophiaChat } from '@/components/sophia-chat'

/**
 * His work summary for yesterday and today, under My to-do in the sidebar (components/day-summary.tsx). His daily update
 * is on Sophia's Daily update tab on the AI page from 1024 px (AnhTuan in Olivia's chat, 2026-12-01: "this should be in
 * Sophia tab now"); a narrower screen has no agent screens, so it stays here there, or a phone could not send it.
 */
export default function SummaryPage() {
  const { t: ui } = useT()
  return (
    <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
      <header className="flex items-center gap-3 px-6 pt-8 pb-4 md:px-10">
        <ClipboardCheck aria-hidden="true" className="size-6 text-fg-quaternary" />
        <h1 className="text-display-xs font-semibold text-primary">{ui("Summary")}</h1>
        <span className="text-md text-tertiary">{ui("Yesterday and today")}</span>
      </header>
      {/* The table and Sophia's chat beside it, sticky while he scrolls (AnhTuan's Loom, 2026-10-28; 2026-11-10) */}
      <div className="flex flex-col gap-6 px-3 pb-10 md:px-7 xl:flex-row xl:items-start">
        <div className="min-w-0 flex-1">
          <DaySummary page />
        </div>
        <aside className="w-full px-3 lg:hidden">
          <DailyUpdate />
        </aside>
        <aside className="w-full px-3 xl:sticky xl:top-6 xl:w-[26rem] xl:shrink-0 xl:px-0">
          <SophiaChat />
        </aside>
      </div>
    </main>
  )
}
