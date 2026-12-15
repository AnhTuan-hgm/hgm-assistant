'use client'

import { useState, type ReactNode } from 'react'
import { Button as AriaButton, Dialog, Heading, Modal, ModalOverlay } from 'react-aria-components'
import { GroupIcon, groupLabel } from '@/components/group-icon'
import { cx } from '@/lib/cx'
import { useT } from '@/lib/i18n'

// Render these only while open (parent keeps the target in state): each opening starts from fresh state.
const overlay = 'fixed inset-0 z-50 flex items-center justify-center bg-overlay/70 p-4 backdrop-blur-md'
const panel = 'w-full max-w-100 rounded-2xl bg-primary p-6 shadow-xl ring-1 ring-secondary outline-hidden'
export const button =
  'flex-1 cursor-pointer rounded-lg px-4 py-2.5 text-sm font-semibold shadow-xs outline-focus-ring focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50'
export const quiet = cx(button, 'bg-primary text-secondary ring-1 ring-primary ring-inset hover:bg-primary_hover')

/** The dialog these share; components/meeting-rooms.tsx builds its New room on it too, agent-orbit.tsx a job's details. */
export function Frame({ title, children, onClose, className }: { title: string; children: ReactNode; onClose: () => void; className?: string }) {
  return (
    <ModalOverlay isOpen isDismissable onOpenChange={(open) => !open && onClose()} className={overlay}>
      <Modal className={cx(panel, className)}>
        <Dialog className="outline-hidden">
          <Heading slot="title" className="text-lg font-semibold text-primary">
            {title}
          </Heading>
          {children}
        </Dialog>
      </Modal>
    </ModalOverlay>
  )
}

/** "Delete X?" with a red Delete. onConfirm returns an error message, or null when done (the parent closes it). */
export function ConfirmDialog({ title, body, onConfirm, onClose }: { title: string; body: ReactNode; onConfirm: () => Promise<string | null>; onClose: () => void }) {
  const { t } = useT()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <Frame title={title} onClose={onClose}>
      <p className="mt-1 text-sm text-tertiary">{body}</p>
      {error && (
        <p role="alert" className="mt-2 text-sm text-error-primary">
          {error}
        </p>
      )}
      <div className="mt-6 flex gap-3">
        <AriaButton onPress={onClose} className={quiet}>
          {t('Cancel', 'Hủy')}
        </AriaButton>
        <AriaButton
          isDisabled={busy}
          onPress={async () => {
            setBusy(true)
            setError((await onConfirm()) ?? '')
            setBusy(false)
          }}
          className={cx(button, 'bg-error-solid text-white hover:bg-error-solid_hover')}
        >
          {t('Delete', 'Xóa')}
        </AriaButton>
      </div>
    </Frame>
  )
}

/**
 * Rename a chat or group. The name starts selected; Enter saves; the macOS emoji picker (Ctrl Cmd Space) works in it.
 * For a group it previews the icon: a leading emoji becomes the group's icon. onSave returns an error or null.
 */
export function RenameDialog({
  title,
  initial,
  maxLength,
  withIcon = false,
  color,
  onSave,
  onClose,
}: {
  title: string
  initial: string
  maxLength: number
  withIcon?: boolean
  /** The group's folder colour, for the icon preview. */
  color?: string
  onSave: (name: string) => Promise<string | null>
  onClose: () => void
}) {
  const { t } = useT()
  const [value, setValue] = useState(initial)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const clean = value.trim()
  return (
    <Frame title={title} onClose={onClose}>
      <form
        className="mt-4"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!clean || busy) return
          if (clean === initial.trim()) return onClose()
          setBusy(true)
          setError((await onSave(clean)) ?? '')
          setBusy(false)
        }}
      >
        <input
          autoFocus
          value={value}
          maxLength={maxLength}
          onChange={(e) => setValue(e.target.value)}
          onFocus={(e) => e.currentTarget.select()}
          aria-label={t('Name', 'Tên')}
          className="h-11 w-full rounded-lg bg-primary px-3.5 text-md text-primary shadow-xs ring-1 ring-primary ring-inset outline-hidden focus:ring-2 focus:ring-brand"
        />
        {withIcon && (
          <div className="mt-3 flex items-center gap-2 text-sm text-secondary">
            <GroupIcon name={value} color={color} />
            <span className="truncate">{groupLabel(value)}</span>
            <span className="ml-auto shrink-0 text-xs text-tertiary">{t('Start with an emoji to make it the icon', 'Bắt đầu bằng emoji để làm biểu tượng')}</span>
          </div>
        )}
        {error && (
          <p role="alert" className="mt-2 text-sm text-error-primary">
            {error}
          </p>
        )}
        <div className="mt-6 flex gap-3">
          <AriaButton onPress={onClose} className={quiet}>
            {t('Cancel', 'Hủy')}
          </AriaButton>
          <AriaButton type="submit" isDisabled={!clean || busy} className={cx(button, 'bg-brand-solid text-primary_on-brand hover:bg-brand-solid_hover')}>
            {t('Save', 'Lưu')}
          </AriaButton>
        </div>
      </form>
    </Frame>
  )
}
