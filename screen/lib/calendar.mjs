import { TEAM_CALENDARS, TZ } from './settings.mjs'

/**
 * The Google Calendar embed app/calendar shows for `owner`. `mode` 'schedule' is Google's Schedule view, the days ahead
 * as a list, for his to-do's side panel (app/todo), where a week has no room (AnhTuan's Loom, 2026-10-28: "I like
 * schedule view"); it shows his own calendar only (AnhTuan's Loom, 2026-11-05). The Calendar tab's week adds the team
 * calendars (TEAM_CALENDARS, screen/settings.json, 2026-11-04), each with a checkbox so he switches a person on or off;
 * Google shows only what that person shared with his account.
 */
export function embedUrl(owner, mode) {
  const params = new URLSearchParams({
    ctz: TZ,
    mode: mode === 'schedule' ? 'AGENDA' : 'WEEK',
    showTitle: '0',
    showPrint: '0',
    showCalendars: '1',
    showTz: '0',
  })
  params.append('src', owner)
  if (mode !== 'schedule') for (const email of TEAM_CALENDARS) if (email !== owner) params.append('src', email)
  return `https://calendar.google.com/calendar/embed?${params}`
}
