'use client'

/* eslint-disable @next/next/no-img-element -- people's photos come from Google; next/image would fetch them again through
   its optimizer */
import { useState, type DragEvent, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, DotsHorizontal, Edit05, Eye, EyeOff, Folder, Trash01, Users01 } from '@untitledui/icons'
import { Button as AriaButton, Menu, MenuItem, MenuTrigger, Popover, Separator, SubmenuTrigger } from 'react-aria-components'
import { ConfirmDialog, RenameDialog } from '@/components/dialogs'
import { FOLDER_HEX } from '@/components/group-icon'
import { dotsButton, item, itemIcon, popover } from '@/components/menu-styles'
import { cx } from '@/lib/cx'
import { splitIcon } from '@/lib/emoji.mjs'
import { agoText, readLang, useT } from '@/lib/i18n'
import { send } from '@/lib/use-library'

export type Space = { name: string; kind: 'space' | 'dm' | 'group'; label: string; avatars?: string[]; uri: string | null; last: string }
export type Section = { id: string; name: string; spaceIds: string[] }

const HIDDEN = 'hidden' // lib/sections.mjs HIDDEN (that file reads the disk, so the page cannot import it)
const OTHER = 'other' // spaces in no section; not stored
const SPACE_DRAG = 'application/x-hgm-space'
const SECTION_DRAG = 'application/x-hgm-section'
const below = (e: DragEvent) => {
  const box = e.currentTarget.getBoundingClientRect()
  return e.clientY > box.top + box.height / 2
}
const dropLine = (after: boolean) => cx('pointer-events-none absolute inset-x-2 h-0.5 rounded-full bg-fg-brand-primary', after ? '-bottom-px' : '-top-px')

/** Every change answers with all the sections; the list shows what came back. Resolves to an error, or null when saved. */
export const changeSections = (method: string, body: unknown, done: (s: Section[]) => void) =>
  send('/api/gchat/sections', method, body)
    .then((r) =>
      r.json().then((j) =>
        r.ok ? (done(j.sections), null) : readLang() === 'vi' ? 'Không lưu được. Thử lại nhé.' : 'Could not save that. Try again.',
      ),
    )
    .catch(() => (readLang() === 'vi' ? 'Không kết nối được máy chủ. Thử lại nhé.' : 'Could not reach the server. Try again.'))

const TINTS = Object.values(FOLDER_HEX)
// The same colour for a space every time, from its id.
const tint = (id: string) => TINTS[[...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 0) % TINTS.length]
const initial = (label: string) => label.match(/[\p{L}\p{N}]/u)?.[0]?.toUpperCase() ?? '#'
const photo = 'shrink-0 rounded-full object-cover'

/**
 * Each row's picture (AnhTuan, 2026-10-16: "make the icon look different"): a person's photo, or their initial; a group
 * chat's first two people overlapped; a space's leading emoji or first letter on a colour of its own. Google's API has
 * photos for people only, not the icons spaces have in Google Chat.
 */
function SpaceIcon({ space }: { space: Space }) {
  const [a, b] = space.avatars ?? []
  if (space.kind === 'dm')
    return a ? (
      <img src={a} alt="" referrerPolicy="no-referrer" className={cx(photo, 'size-6')} />
    ) : (
      <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-full bg-tertiary text-xs font-semibold text-secondary">
        {initial(space.label)}
      </span>
    )
  if (space.kind === 'group')
    return (
      <span aria-hidden="true" className="relative size-6 shrink-0">
        {a ? (
          <img src={a} alt="" referrerPolicy="no-referrer" className={cx(photo, 'absolute top-0 left-0 size-4')} />
        ) : (
          <span className="absolute top-0 left-0 size-4 rounded-full bg-tertiary" />
        )}
        {b ? (
          <img src={b} alt="" referrerPolicy="no-referrer" className={cx(photo, 'absolute right-0 bottom-0 size-4 ring-2 ring-bg-primary')} />
        ) : (
          <span className="absolute right-0 bottom-0 flex size-4 items-center justify-center rounded-full bg-tertiary ring-2 ring-bg-primary">
            <Users01 className="size-2.5 text-secondary" />
          </span>
        )}
      </span>
    )
  const { icon } = splitIcon(space.label)
  return (
    <span
      aria-hidden="true"
      style={{ backgroundColor: tint(space.name) }}
      className={cx('flex size-6 shrink-0 items-center justify-center rounded-md font-semibold text-black/70', icon ? 'text-sm' : 'text-xs')}
    >
      {icon || initial(space.label)}
    </span>
  )
}

/** One space or person; the ⋯ menu is the parent's, laid over the time. */
export function SpaceRow({
  space,
  current,
  onChoose,
  menu,
  nested = false,
}: {
  space: Space
  current: boolean
  onChoose: () => void
  menu?: ReactNode
  /** Under a section: its icon lines up with the section's name. */
  nested?: boolean
}) {
  const { lang } = useT()
  return (
    <div className="group/row relative">
      <button
        type="button"
        aria-current={current ? 'page' : undefined}
        onClick={onChoose}
        className={cx(
          'flex h-9 w-full cursor-pointer items-center gap-3 rounded-md pr-3 text-left outline-focus-ring hover:bg-primary_hover focus-visible:outline-2',
          nested ? 'pl-7.5' : 'pl-3',
          current && 'bg-secondary hover:bg-secondary_hover',
        )}
      >
        <SpaceIcon space={space} />
        <span className="min-w-0 flex-1 truncate text-sm text-secondary">{space.label}</span>
        {space.last && (
          <span
            className={cx(
              'shrink-0 text-xs text-quaternary',
              menu && 'group-focus-within/row:invisible group-hover/row:invisible group-has-[[aria-expanded=true]]/row:invisible',
            )}
          >
            {agoText(space.last, lang)}
          </span>
        )}
      </button>
      {menu}
    </div>
  )
}

/**
 * The Chat list in sections, like AnhTuan's own Google Chat (2026-10-16): his named sections in his order, then Other
 * (spaces in no section, newest first), then Hidden, closed. A space is dragged onto a row to land above or below it, or
 * onto a section's name to go to its top; a section is dragged by its name. The ⋯ menus do the same by keyboard.
 */
export function SpaceSections({
  spaces,
  sections,
  onSections,
  current,
  onChoose,
}: {
  spaces: Space[]
  sections: Section[]
  onSections: (s: Section[]) => void
  current: string | null
  onChoose: (space: string) => void
}) {
  const { lang, t } = useT()
  const [closed, setClosed] = useState(() => new Set([HIDDEN]))
  const [line, setLine] = useState<{ id: string; after: boolean } | null>(null) // where a dragged space or section lands
  const [over, setOver] = useState<string | null>(null) // the section a dragged space would join at the top
  const [dialog, setDialog] = useState<{ kind: 'rename' | 'delete'; section: Section } | null>(null)
  const [error, setError] = useState('')

  const change = (method: string, body: unknown) => changeSections(method, body, onSections).then((e) => (setError(e ?? ''), e))
  const byName = new Map(spaces.map((s) => [s.name, s]))
  const placed = new Set(sections.flatMap((s) => s.spaceIds))
  const pick = (ids: string[]) => ids.flatMap((id) => byName.get(id) ?? [])
  const named = sections.filter((s) => s.id !== HIDDEN)
  const lists = [
    ...named.map((s) => ({ id: s.id, name: s.name, items: pick(s.spaceIds) })),
    { id: OTHER, name: t('Other', 'Khác'), items: spaces.filter((s) => !placed.has(s.name)) },
    { id: HIDDEN, name: t('Hidden', 'Đã ẩn'), items: pick(sections.find((s) => s.id === HIDDEN)?.spaceIds ?? []) },
  ].filter((l) => l.items.length > 0 || (l.id !== OTHER && l.id !== HIDDEN))
  const ordered = (id: string) => id !== OTHER && id !== HIDDEN // Other is newest first; Hidden's order does not matter
  const place = (space: string, section: string, target?: string, after = false) =>
    change('PUT', { space, section: section === OTHER ? null : section, target, after })
  const toggle = (id: string) =>
    setClosed((c) => {
      const n = new Set(c)
      if (!n.delete(id)) n.add(id)
      return n
    })

  return (
    <>
      {error && <p className="px-2 py-2 text-sm text-error-primary">{error}</p>}
      <ul className="flex flex-col gap-3">
        {lists.map((l) => {
          const isNamed = ordered(l.id)
          const at = named.findIndex((s) => s.id === l.id)
          const isClosed = closed.has(l.id)
          return (
            <li
              key={l.id}
              // A space dropped anywhere on the section (its name, its rows' gaps) lands at its top; a row above takes it first.
              onDragOver={(e) => {
                if (!e.dataTransfer.types.includes(SPACE_DRAG)) return
                e.preventDefault()
                if (over !== l.id) setOver(l.id)
              }}
              onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setOver(null)}
              onDrop={(e) => {
                setOver(null)
                const space = e.dataTransfer.getData(SPACE_DRAG)
                if (!space || e.defaultPrevented) return
                e.preventDefault()
                place(space, l.id)
              }}
              className={cx('rounded-md', over === l.id && 'ring-2 ring-brand ring-inset')}
            >
              <div
                draggable={isNamed}
                onDragStart={(e) => {
                  e.dataTransfer.setData(SECTION_DRAG, l.id)
                  e.dataTransfer.effectAllowed = 'move'
                }}
                onDragEnd={() => setLine(null)}
                onDragOver={(e) => {
                  if (!isNamed || !e.dataTransfer.types.includes(SECTION_DRAG)) return
                  e.preventDefault()
                  const after = below(e)
                  if (line?.id !== l.id || line.after !== after) setLine({ id: l.id, after })
                }}
                onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setLine(null)}
                onDrop={(e) => {
                  const moving = e.dataTransfer.getData(SECTION_DRAG)
                  setLine(null)
                  if (!moving) return
                  e.preventDefault()
                  if (moving !== l.id) change('PATCH', { id: moving, target: l.id, after: below(e) })
                }}
                className="group/section relative flex h-8 items-center"
              >
                <button
                  type="button"
                  aria-expanded={!isClosed}
                  onClick={() => toggle(l.id)}
                  className="flex h-full min-w-0 flex-1 cursor-pointer items-center gap-1.5 rounded-md px-2 text-left outline-focus-ring hover:bg-primary_hover focus-visible:outline-2"
                >
                  {isClosed ? (
                    <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-tertiary" />
                  ) : (
                    <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-tertiary" />
                  )}
                  {/* Yellow, to read at a glance (AnhTuan, 2026-10-16). */}
                  <span className="truncate text-xs font-bold tracking-wide text-warning-primary uppercase">{l.name}</span>
                  {isClosed && <span className="text-xs text-quaternary">{l.items.length}</span>}
                </button>
                {isNamed && (
                  <SectionMenu
                    section={named[at]}
                    onRename={() => setDialog({ kind: 'rename', section: named[at] })}
                    onDelete={() => setDialog({ kind: 'delete', section: named[at] })}
                    onMoveUp={at > 0 ? () => change('PATCH', { id: l.id, target: named[at - 1].id }) : undefined}
                    onMoveDown={at < named.length - 1 ? () => change('PATCH', { id: l.id, target: named[at + 1].id, after: true }) : undefined}
                  />
                )}
                {line?.id === l.id && <span aria-hidden="true" className={dropLine(line.after)} />}
              </div>
              {!isClosed && (
                <ul>
                  {l.items.length === 0 && <li className="py-1.5 pr-3 pl-7.5 text-xs text-quaternary">{t('Drag a space or person here', 'Kéo một nhóm hoặc người vào đây')}</li>}
                  {l.items.map((s, i) => (
                    <li
                      key={s.name}
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData(SPACE_DRAG, s.name)
                        e.dataTransfer.effectAllowed = 'move'
                      }}
                      onDragEnd={() => setLine(null)}
                      onDragOver={(e) => {
                        if (!e.dataTransfer.types.includes(SPACE_DRAG)) return
                        e.preventDefault()
                        e.stopPropagation()
                        const outline = isNamed ? null : l.id // a line says where in a named section; Other and Hidden take it anywhere
                        if (over !== outline) setOver(outline)
                        const after = below(e)
                        if (isNamed && (line?.id !== s.name || line.after !== after)) setLine({ id: s.name, after })
                      }}
                      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setLine(null)}
                      onDrop={(e) => {
                        const space = e.dataTransfer.getData(SPACE_DRAG)
                        setLine(null)
                        if (!space) return
                        e.preventDefault() // the section's own drop (top of the list) only clears its outline
                        place(space, l.id, isNamed ? s.name : undefined, below(e))
                      }}
                      className="relative"
                    >
                      <SpaceRow
                        nested
                        space={s}
                        current={s.name === current}
                        onChoose={() => onChoose(s.name)}
                        menu={
                          <SpaceMenu
                            space={s}
                            in={l.id}
                            sections={named}
                            onPlace={(section) => place(s.name, section)}
                            onMoveUp={isNamed && i > 0 ? () => place(s.name, l.id, l.items[i - 1].name) : undefined}
                            onMoveDown={isNamed && i < l.items.length - 1 ? () => place(s.name, l.id, l.items[i + 1].name, true) : undefined}
                          />
                        }
                      />
                      {line?.id === s.name && <span aria-hidden="true" className={dropLine(line.after)} />}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          )
        })}
      </ul>

      {dialog?.kind === 'rename' && (
        <RenameDialog
          title={t('Rename section', 'Đổi tên mục')}
          initial={dialog.section.name}
          maxLength={40}
          onClose={() => setDialog(null)}
          onSave={async (name) => {
            const e = await change('PATCH', { id: dialog.section.id, name })
            if (!e) setDialog(null)
            return e
          }}
        />
      )}
      {dialog?.kind === 'delete' && (
        <ConfirmDialog
          title={t('Delete section?', 'Xóa mục?')}
          body={
            lang === 'vi' ? (
              <>“{dialog.section.name}” sẽ bị xóa; các nhóm và người bên trong sẽ chuyển sang mục Khác. Không có gì thay đổi trên Google Chat.</>
            ) : (
              <>“{dialog.section.name}” goes away; its spaces and people move to Other. Nothing changes in Google Chat.</>
            )
          }
          onClose={() => setDialog(null)}
          onConfirm={async () => {
            const e = await change('DELETE', { id: dialog.section.id })
            if (!e) setDialog(null)
            return e
          }}
        />
      )}
    </>
  )
}

const menuDots = cx(
  dotsButton,
  'opacity-0 group-focus-within/row:opacity-100 group-hover/row:opacity-100 group-hover/section:opacity-100 focus-visible:opacity-100',
)

function SectionMenu({
  section,
  onRename,
  onDelete,
  onMoveUp,
  onMoveDown,
}: {
  section: Section
  onRename: () => void
  onDelete: () => void
  onMoveUp?: () => void
  onMoveDown?: () => void
}) {
  const { t } = useT()
  return (
    <MenuTrigger>
      <AriaButton aria-label={t(`Options for section ${section.name}`, `Tùy chọn cho mục ${section.name}`)} className={cx(menuDots, 'mr-1 shrink-0 group-focus-within/section:opacity-100')}>
        <DotsHorizontal aria-hidden="true" className="size-4" />
      </AriaButton>
      <Popover placement="bottom end" className={popover}>
        <Menu
          className="outline-hidden"
          onAction={(key) => {
            if (key === 'up') onMoveUp?.()
            else if (key === 'down') onMoveDown?.()
            else if (key === 'rename') onRename()
            else if (key === 'delete') onDelete()
          }}
        >
          {onMoveUp && (
            <MenuItem id="up" className={item}>
              <ArrowUp aria-hidden="true" className={itemIcon} />
              {t('Move up', 'Đưa lên')}
            </MenuItem>
          )}
          {onMoveDown && (
            <MenuItem id="down" className={item}>
              <ArrowDown aria-hidden="true" className={itemIcon} />
              {t('Move down', 'Đưa xuống')}
            </MenuItem>
          )}
          <MenuItem id="rename" className={item}>
            <Edit05 aria-hidden="true" className={itemIcon} />
            {t('Rename…', 'Đổi tên…')}
          </MenuItem>
          <Separator className="my-1 h-px bg-border-secondary" />
          <MenuItem id="delete" className={cx(item, 'text-error-primary')}>
            <Trash01 aria-hidden="true" className="size-4 shrink-0 text-fg-error-primary" />
            {t('Delete section', 'Xóa mục')}
          </MenuItem>
        </Menu>
      </Popover>
    </MenuTrigger>
  )
}

function SpaceMenu({
  space,
  in: list,
  sections,
  onPlace,
  onMoveUp,
  onMoveDown,
}: {
  space: Space
  in: string
  sections: Section[]
  onPlace: (section: string) => void
  onMoveUp?: () => void
  onMoveDown?: () => void
}) {
  const { t } = useT()
  const targets = [...sections.map((s) => ({ id: s.id, name: s.name })), { id: OTHER, name: t('Other', 'Khác') }].filter((tItem) => tItem.id !== list)
  return (
    <MenuTrigger>
      <AriaButton aria-label={t(`Options for ${space.label}`, `Tùy chọn cho ${space.label}`)} className={cx(menuDots, 'absolute top-1/2 right-1 -translate-y-1/2')}>
        <DotsHorizontal aria-hidden="true" className="size-4" />
      </AriaButton>
      <Popover placement="bottom end" className={popover}>
        <Menu
          className="outline-hidden"
          onAction={(key) => {
            if (key === 'up') onMoveUp?.()
            else if (key === 'down') onMoveDown?.()
            else if (key === 'hide') onPlace(list === HIDDEN ? OTHER : HIDDEN)
          }}
        >
          {onMoveUp && (
            <MenuItem id="up" className={item}>
              <ArrowUp aria-hidden="true" className={itemIcon} />
              {t('Move up', 'Đưa lên')}
            </MenuItem>
          )}
          {onMoveDown && (
            <MenuItem id="down" className={item}>
              <ArrowDown aria-hidden="true" className={itemIcon} />
              {t('Move down', 'Đưa xuống')}
            </MenuItem>
          )}
          <SubmenuTrigger>
            <MenuItem id="move" className={item}>
              <Folder aria-hidden="true" className={itemIcon} />
              {t('Move to section', 'Chuyển vào mục')}
              <ChevronRight aria-hidden="true" className="ml-auto size-4 text-secondary" />
            </MenuItem>
            <Popover className={popover} offset={-4}>
              <Menu className="outline-hidden" onAction={(key) => onPlace(String(key))}>
                {targets.map((tItem) => (
                  <MenuItem key={tItem.id} id={tItem.id} className={item}>
                    {tItem.name}
                  </MenuItem>
                ))}
              </Menu>
            </Popover>
          </SubmenuTrigger>
          <Separator className="my-1 h-px bg-border-secondary" />
          <MenuItem id="hide" className={item}>
            {list === HIDDEN ? <Eye aria-hidden="true" className={itemIcon} /> : <EyeOff aria-hidden="true" className={itemIcon} />}
            {list === HIDDEN ? t('Unhide', 'Hiện lại') : t('Hide', 'Ẩn')}
          </MenuItem>
        </Menu>
      </Popover>
    </MenuTrigger>
  )
}
