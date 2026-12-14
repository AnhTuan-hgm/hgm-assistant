'use client'

import type { PropsWithChildren } from 'react'
import { X as CloseIcon, Menu02 } from '@untitledui/icons'
import { Button as AriaButton, Dialog as AriaDialog, DialogTrigger as AriaDialogTrigger, Modal as AriaModal, ModalOverlay as AriaModalOverlay } from 'react-aria-components'
import { cx } from '@/lib/cx'
import { flipLang, useT } from '@/lib/i18n'
import { Wordmark } from '@/components/wordmark'

// Untitled UI MobileNavigationHeader (business_website app-navigation/base-components/mobile-header.tsx), with the
// HiddenGem lockup in place of the Untitled logo. Below lg it shows a header whose menu button slides the sidebar in.
export const MobileNavigationHeader = ({ children }: PropsWithChildren) => {
  const { lang, t } = useT()
  return (
    <AriaDialogTrigger>
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-secondary bg-primary p-3 pl-4 lg:hidden">
        <Wordmark />
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label={lang === 'vi' ? 'Switch interface to English' : 'Chuyển giao diện sang tiếng Việt'}
            onClick={flipLang}
            className="flex h-11 min-w-11 cursor-pointer items-center justify-center rounded-lg border border-secondary px-2 text-xs font-semibold text-secondary outline-focus-ring hover:bg-primary_hover hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            {lang === 'vi' ? 'EN' : 'VN'}
          </button>
          <AriaButton
            aria-label={t('Show chats', 'Hiện danh sách chat')}
            className="group flex items-center justify-center rounded-lg bg-primary p-2 text-fg-secondary outline-focus-ring hover:bg-primary_hover hover:text-fg-secondary_hover focus-visible:outline-2 focus-visible:outline-offset-2"
          >
            <Menu02 className="size-6 transition duration-200 ease-in-out group-aria-expanded:opacity-0" />
            <CloseIcon className="absolute size-6 opacity-0 transition duration-200 ease-in-out group-aria-expanded:opacity-100" />
          </AriaButton>
        </div>
      </header>

      <AriaModalOverlay
        isDismissable
        className={({ isEntering, isExiting }) =>
          cx(
            'fixed inset-0 z-50 cursor-pointer bg-overlay/70 pr-16 backdrop-blur-md lg:hidden',
            isEntering && 'duration-300 ease-in-out animate-in fade-in',
            isExiting && 'duration-200 ease-in-out animate-out fade-out',
          )
        }
      >
        {({ state }) => (
          <>
            <AriaButton
              aria-label={t('Close chats', 'Đóng danh sách chat')}
              onPress={() => state.close()}
              className="fixed top-2.5 right-3 flex cursor-pointer items-center justify-center rounded-lg p-2 text-fg-white/70 outline-focus-ring hover:bg-white/10 hover:text-fg-white focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <CloseIcon className="size-6" />
            </AriaButton>
            <AriaModal className="w-full max-w-74 cursor-auto will-change-transform">
              <AriaDialog aria-label={t('Chats', 'Đoạn chat')} className="h-dvh outline-hidden focus:outline-hidden">
                {children}
              </AriaDialog>
            </AriaModal>
          </>
        )}
      </AriaModalOverlay>
    </AriaDialogTrigger>
  )
}
