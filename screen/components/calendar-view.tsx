'use client'

import { LinkExternal01 } from '@untitledui/icons'
import { useT } from '@/lib/i18n'

export function CalendarView({ src }: { src: string }) {
  const { t } = useT()
  return (
    <main className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header className="flex flex-wrap items-center gap-3 px-6 pt-6 pb-4 md:px-10">
        <h1 className="orbit-hide text-display-xs font-semibold text-primary">{t('Your schedule')}</h1>
        <a
          href="https://calendar.google.com/calendar/r/day"
          target="_blank"
          rel="noreferrer"
          className="ml-auto flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold text-secondary ring-1 ring-primary outline-focus-ring ring-inset hover:bg-primary_hover hover:text-primary focus-visible:outline-2"
        >
          <LinkExternal01 aria-hidden="true" className="size-4" />
          {t('Open today in Google Calendar')}
        </a>
      </header>
      {src ? (
        <iframe title={t('Your schedule')} src={src} className="mx-4 mb-4 min-h-0 flex-1 rounded-xl border-0 bg-white md:mx-8 md:mb-8" />
      ) : (
        <p className="px-6 text-sm text-tertiary md:px-10">{t('Set SCREEN_OWNER_EMAIL in screen/.env.local to show the calendar.')}</p>
      )}
    </main>
  )
}
