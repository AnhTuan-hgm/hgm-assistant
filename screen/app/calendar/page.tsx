import { LinkExternal01 } from '@untitledui/icons'
import { TeamCalendar } from '@/components/team-calendar'
import { embedUrl } from '@/lib/calendar.mjs'

export const dynamic = 'force-dynamic' // the owner's address comes from the environment, per request

/**
 * AnhTuan's Google Calendar inside the screen (2026-10-16 Loom: view it with a click, not open a link). Google's full
 * Calendar app refuses to be framed (X-Frame-Options SAMEORIGIN, checked 2026-10-16); its embed view does not, and it
 * shows a private calendar to a browser signed in to that Google account. View only: changes happen in Google
 * Calendar, or by asking the screen, which can create events. The Calendar tab shows his week with the team calendars;
 * `?mode=schedule`, his to-do's side panel, his own Schedule view (lib/calendar.mjs).
 */
export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ mode?: string; view?: string }> }) {
  const owner = process.env.SCREEN_OWNER_EMAIL ?? ''
  const { mode, view } = await searchParams
  // The AI team's week first (AnhTuan's Loom, 2026-11-09: "the calendar, a calendar for the team"), his Google Calendar
  // one tap away; his to-do's side panel (`mode`) is always Google's.
  const team = !mode && view !== 'google'
  const tab = (on: boolean) =>
    `rounded-md px-3 py-1.5 text-sm font-semibold outline-focus-ring focus-visible:outline-2 ${on ? 'bg-primary text-primary shadow-xs ring-1 ring-primary ring-inset' : 'text-tertiary hover:text-secondary'}`
  return (
    <main className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center gap-3 px-6 pt-6 pb-4 md:px-10">
        <h1 className="orbit-hide text-display-xs font-semibold text-primary">Calendar</h1>
        {!mode && (
          <nav aria-label="Whose calendar" className="flex gap-1 rounded-lg bg-secondary_alt p-1 ring-1 ring-secondary ring-inset">
            <a href="/calendar" aria-current={team ? 'page' : undefined} className={tab(team)}>
              Team
            </a>
            <a href="/calendar?view=google" aria-current={team ? undefined : 'page'} className={tab(!team)}>
              Google Calendar
            </a>
          </nav>
        )}
        <a
          href="https://calendar.google.com/calendar/r"
          target="_blank"
          rel="noreferrer"
          className="ml-auto flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-secondary ring-1 ring-primary outline-focus-ring ring-inset hover:bg-primary_hover hover:text-primary focus-visible:outline-2"
        >
          <LinkExternal01 aria-hidden="true" className="size-4" />
          Open in Google Calendar
        </a>
      </header>
      {team ? (
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-8 md:px-10">
          <TeamCalendar />
        </div>
      ) : owner ? (
        <iframe title="Google Calendar" src={embedUrl(owner, mode)} className="mx-4 mb-4 min-h-0 flex-1 rounded-xl border-0 bg-white md:mx-8 md:mb-8" />
      ) : (
        <p className="px-6 text-sm text-tertiary md:px-10">Set SCREEN_OWNER_EMAIL in screen/.env.local to show the calendar.</p>
      )}
    </main>
  )
}
