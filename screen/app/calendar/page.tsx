import { CalendarView } from '@/components/calendar-view'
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
  return <CalendarView src={owner ? embedUrl(owner) : ''} />
}
