import { LinkExternal01 } from '@untitledui/icons'
import { embedUrl } from '@/lib/calendar.mjs'

export const dynamic = 'force-dynamic' // the owner's address comes from the environment, per request

/**
 * AnhTuan's own schedule inside the screen (2026-10-16 Loom: view it with a click, not open a link; his Loom of
 * 2026-11-10, 9:39 AM: "I just want to see my schedule only for today. I don't want anything else"): his calendar alone,
 * from today (lib/calendar.mjs), no team calendars and no switch. Google's full Calendar app refuses to be framed
 * (X-Frame-Options SAMEORIGIN, checked 2026-10-16); its embed view does not, and it shows a private calendar to a
 * browser signed in to that Google account, but it has no single-day view, so the button opens today's Day view in
 * Google Calendar itself. View only: changes happen in Google Calendar, or by asking the screen. The same page is his
 * to-do's side panel (`?mode=schedule` there, kept for that link). The AI team's week is on the AI page.
 */
export default function CalendarPage() {
  const owner = process.env.SCREEN_OWNER_EMAIL ?? ''
  return (
    <main className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center gap-3 px-6 pt-6 pb-4 md:px-10">
        <h1 className="orbit-hide text-display-xs font-semibold text-primary">Your schedule</h1>
        <a
          href="https://calendar.google.com/calendar/r/day"
          target="_blank"
          rel="noreferrer"
          className="ml-auto flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-secondary ring-1 ring-primary outline-focus-ring ring-inset hover:bg-primary_hover hover:text-primary focus-visible:outline-2"
        >
          <LinkExternal01 aria-hidden="true" className="size-4" />
          Open today in Google Calendar
        </a>
      </header>
      {owner ? (
        <iframe title="Your schedule" src={embedUrl(owner)} className="mx-4 mb-4 min-h-0 flex-1 rounded-xl border-0 bg-white md:mx-8 md:mb-8" />
      ) : (
        <p className="px-6 text-sm text-tertiary md:px-10">Set SCREEN_OWNER_EMAIL in screen/.env.local to show the calendar.</p>
      )}
    </main>
  )
}
