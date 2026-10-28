import { ClipboardCheck } from '@untitledui/icons'
import { DaySummary } from '@/components/day-summary'

/** His work summary for yesterday and today, under My to-do in the sidebar (components/day-summary.tsx). */
export default function SummaryPage() {
  return (
    <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto">
      <header className="flex items-center gap-3 px-6 pt-8 pb-4 md:px-10">
        <ClipboardCheck aria-hidden="true" className="size-6 text-fg-quaternary" />
        <h1 className="text-display-xs font-semibold text-primary">Summary</h1>
        <span className="text-md text-tertiary">Yesterday and today</span>
      </header>
      <div className="max-w-4xl px-3 pb-10 md:px-7">
        <DaySummary page />
      </div>
    </main>
  )
}
