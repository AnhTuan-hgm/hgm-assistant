'use client'

import { useState } from 'react'
import { ArrowDown, ArrowUp, Check, ChevronRight, DotsHorizontal, Edit05, Palette, Plus, Star01, Trash01 } from '@untitledui/icons'
import { Button as AriaButton, Menu, MenuItem, MenuTrigger, Popover, Separator, SubmenuTrigger } from 'react-aria-components'
import { ConfirmDialog, RenameDialog } from '@/components/dialogs'
import { FOLDER_HEX, FolderGlyph, groupLabel } from '@/components/group-icon'
import { dotsButton, item, itemIcon, popover } from '@/components/menu-styles'
import { cx } from '@/lib/cx'
import { useT } from '@/lib/i18n'
import { announce, send, type Group } from '@/lib/use-library'

const COLOR_VI: Record<string, string> = {
  slate: 'Xám đá',
  lavender: 'Oải hương',
  violet: 'Tím',
  sage: 'Xanh xô thơm',
  pink: 'Hồng',
  yellow: 'Vàng',
  peach: 'Cam đào',
  sky: 'Xanh trời',
}

/**
 * A group's ⋯ menu: New chat, Star / Unstar, Rename…, Color, Delete group. Used in the sidebar and on the group's own
 * page. New chat is a plain link (a full load starts the session); the chat joins the group after its first reply.
 */
export function GroupMenu({
  group,
  className,
  onDeleted,
  onMoveUp,
  onMoveDown,
}: {
  group: Group
  className?: string
  onDeleted?: () => void
  /** The sidebar passes these (keyboard twin of dragging a group); each is left out at its section's edge. */
  onMoveUp?: () => void
  onMoveDown?: () => void
}) {
  const { lang, t } = useT()
  const [dialog, setDialog] = useState<'rename' | 'delete' | null>(null)
  const star = () => send('/api/groups', 'PATCH', { id: group.id, starred: !group.starred }).then(announce)
  const paint = (color: string) => send('/api/groups', 'PATCH', { id: group.id, color }).then(announce)

  return (
    <>
      <MenuTrigger>
        <AriaButton aria-label={t(`Options for ${groupLabel(group.name)}`, `Tùy chọn cho ${groupLabel(group.name)}`)} className={cx(dotsButton, className)}>
          <DotsHorizontal aria-hidden="true" className="size-4" />
        </AriaButton>
        <Popover placement="bottom end" className={popover}>
          <Menu
            className="outline-hidden"
            onAction={(key) => {
              if (key === 'star') star()
              else if (key === 'up') onMoveUp?.()
              else if (key === 'down') onMoveDown?.()
              else if (key === 'rename' || key === 'delete') setDialog(key)
            }}
          >
            <MenuItem id="new" href={`/?group=${group.id}`} className={item}>
              <Plus aria-hidden="true" className={itemIcon} />
              {t('New chat', 'Chat mới')}
            </MenuItem>
            <Separator className="my-1 h-px bg-border-secondary" />
            <MenuItem id="star" className={item}>
              <Star01 aria-hidden="true" className={itemIcon} />
              {group.starred ? t('Unstar', 'Bỏ gắn sao') : t('Star', 'Gắn sao')}
            </MenuItem>
            {onMoveUp && (
              <MenuItem id="up" className={item}>
                <ArrowUp aria-hidden="true" className={itemIcon} />
                {t('Move up', 'Di chuyển lên')}
              </MenuItem>
            )}
            {onMoveDown && (
              <MenuItem id="down" className={item}>
                <ArrowDown aria-hidden="true" className={itemIcon} />
                {t('Move down', 'Di chuyển xuống')}
              </MenuItem>
            )}
            <MenuItem id="rename" className={item}>
              <Edit05 aria-hidden="true" className={itemIcon} />
              {t('Rename…', 'Đổi tên…')}
            </MenuItem>
            <SubmenuTrigger>
              <MenuItem id="color" className={item}>
                <Palette aria-hidden="true" className={itemIcon} />
                {t('Color', 'Màu sắc')}
                <ChevronRight aria-hidden="true" className="ml-auto size-4 text-secondary" />
              </MenuItem>
              <Popover className={popover} offset={-4}>
                <Menu className="outline-hidden" aria-label={t('Folder color', 'Màu thư mục')} onAction={(key) => paint(String(key))}>
                  {Object.keys(FOLDER_HEX).map((c) => (
                    <MenuItem key={c} id={c} className={item}>
                      <FolderGlyph color={c} className="size-4" />
                      <span className={lang === 'vi' ? undefined : 'capitalize'}>{lang === 'vi' ? (COLOR_VI[c] ?? c) : c}</span>
                      {(group.color ?? 'slate') === c && <Check aria-hidden="true" className="ml-auto size-4 text-fg-brand-primary" />}
                    </MenuItem>
                  ))}
                </Menu>
              </Popover>
            </SubmenuTrigger>
            <Separator className="my-1 h-px bg-border-secondary" />
            <MenuItem id="delete" className={cx(item, 'text-error-primary')}>
              <Trash01 aria-hidden="true" className="size-4 shrink-0 text-fg-error-primary" />
              {t('Delete group', 'Xóa nhóm')}
            </MenuItem>
          </Menu>
        </Popover>
      </MenuTrigger>

      {dialog === 'rename' && (
        <RenameDialog
          title={t('Rename group', 'Đổi tên nhóm')}
          initial={group.name}
          maxLength={40}
          withIcon
          color={group.color}
          onClose={() => setDialog(null)}
          onSave={async (name) => {
            const r = await send('/api/groups', 'PATCH', { id: group.id, name }).catch(() => null)
            if (!r?.ok) return t('Could not rename it. Try again.', 'Không đổi tên được. Vui lòng thử lại.')
            setDialog(null)
            announce()
            return null
          }}
        />
      )}
      {dialog === 'delete' && (
        <ConfirmDialog
          title={t('Delete group?', 'Xóa nhóm?')}
          body={
            lang === 'vi' ? (
              <>“{group.name}” sẽ bị xóa. Các đoạn chat vẫn được giữ lại nhưng không còn trong nhóm.</>
            ) : (
              <>“{group.name}” will be deleted. Its chats stay, just without a group.</>
            )
          }
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            const r = await send('/api/groups', 'DELETE', { id: group.id }).catch(() => null)
            if (!r?.ok) return t('Could not delete it. Try again.', 'Không xóa được. Vui lòng thử lại.')
            setDialog(null)
            announce()
            onDeleted?.()
            return null
          }}
        />
      )}
    </>
  )
}
