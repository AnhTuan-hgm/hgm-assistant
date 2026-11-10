import { TZ } from './settings.mjs'

/**
 * The Google Calendar embed app/calendar shows for `owner`: his own calendar only, in Google's Schedule view from today
 * (AnhTuan's Loom of 2026-11-10, 9:39 AM: "I just want to see my schedule only for today ... I don't want to see any other
 * people's calendar"). The embed has no single-day view (Schedule, Week and Month only, checked 2026-11-10), so today
 * comes first and the days after follow. The team calendars (TEAM_CALENDARS) are no longer added; the AI team's week is
 * on the AI page (components/team-calendar.tsx).
 */
export function embedUrl(owner) {
  const params = new URLSearchParams({ ctz: TZ, mode: 'AGENDA', showTitle: '0', showPrint: '0', showCalendars: '0', showTz: '0' })
  params.append('src', owner)
  return `https://calendar.google.com/calendar/embed?${params}`
}
