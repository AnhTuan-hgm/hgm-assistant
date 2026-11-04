import { LinkExternal01 } from '@untitledui/icons'

export const dynamic = 'force-dynamic' // the owner's address comes from the environment, per request

/**
 * AnhTuan's Google Calendar inside the screen (2026-10-16 Loom: view it with a click, not open a link). Google's full
 * Calendar app refuses to be framed (X-Frame-Options SAMEORIGIN, checked 2026-10-16); its embed view does not, and it
 * shows a private calendar to a browser signed in to that Google account. View only: changes happen in Google
 * Calendar, or by asking the screen, which can create events.
 */
// Team calendars, the hiddengem.media emails in registry/people.md (2026-11-04). The embed lists each one with a
// checkbox so he switches a person on or off; Google shows only what that person shared with his account.
const TEAM = ['dustin', 'gillian', 'leshan', 'makenna', 'pooja', 'charlotte', 'kyle', 'brandon', 'alicia'].map((n) => `${n}@hiddengem.media`)

export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ mode?: string }> }) {
  const owner = process.env.SCREEN_OWNER_EMAIL ?? ''
  // `?mode=schedule`: Google's Schedule view, the days ahead as a list, for his to-do's side panel (app/todo), where a
  // week has no room (AnhTuan's Loom, 2026-10-28: "I like schedule view").
  const { mode } = await searchParams
  const embed = new URL('https://calendar.google.com/calendar/embed')
  const params = new URLSearchParams({
    ctz: 'America/Toronto',
    mode: mode === 'schedule' ? 'AGENDA' : 'WEEK',
    showTitle: '0',
    showPrint: '0',
    showCalendars: '1',
    showTz: '0',
  })
  params.append('src', owner)
  for (const email of TEAM) if (email !== owner) params.append('src', email)
  embed.search = params.toString()
  return (
    <main className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex items-center gap-3 px-6 pt-6 pb-4 md:px-10">
        <h1 className="orbit-hide text-display-xs font-semibold text-primary">Calendar</h1>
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
      {owner ? (
        <iframe title="Google Calendar" src={embed.toString()} className="mx-4 mb-4 min-h-0 flex-1 rounded-xl border-0 bg-white md:mx-8 md:mb-8" />
      ) : (
        <p className="px-6 text-sm text-tertiary md:px-10">Set SCREEN_OWNER_EMAIL in screen/.env.local to show the calendar.</p>
      )}
    </main>
  )
}
