'use client'

import { useCallback, useEffect, useRef, useState, type ClipboardEvent, type DragEvent, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, CornerDownRight, CornerUpLeft, DotsHorizontal, Edit05, Plus, Trash01, User01, Users01 } from '@untitledui/icons'
import { Button as AriaButton, Menu, MenuItem, MenuTrigger, Popover, Separator } from 'react-aria-components'
import { Mark, type Agent } from '@/components/agent-orbit'
import { cardLook } from '@/components/agent-page'
import { uploadOne } from '@/components/attachments'
import { ConfirmDialog, Frame, RenameDialog, button, quiet } from '@/components/dialogs'
import { dotsButton, item, itemIcon, popover } from '@/components/menu-styles'
import { AGENTS } from '@/lib/agents.mjs'
import { cx } from '@/lib/cx'
import { address, cleanHtml, escape, safeHref, textHtml } from '@/lib/page-html.mjs'
import { send } from '@/lib/use-library'

type Notebook = { id: string; name: string; for: string; builtIn?: boolean }
type Section = { id: string; notebook: string; name: string }
/** `by`: the agent who wrote it with a page block (lib/notebooks.mjs agentPage), until his first edit makes it his. */
type Page = { id: string; section: string; title: string; level: number; at: string; by?: string }
type Tree = { notebooks: Notebook[]; sections: Section[]; pages: Page[] }
type Kind = 'notebook' | 'section' | 'page'
/** One row of a list: its name as stored (a page's title may be empty) and as shown. */
type Item = { kind: Kind; id: string; name: string; label: string }
type Ask = { do: 'rename' | 'delete'; it: Item } | { do: 'add-notebook' | 'add-section' }
type Action = { id: string; label: string; icon: typeof Edit05 }

const byId = Object.fromEntries(AGENTS.map((a) => [a.id, a])) as Record<string, Agent>
// Where he was in each notebook (its section) and each section (its page), while the screen stays open.
const kept: Record<string, string> = {}
const UP: Action = { id: 'up', label: 'Move up', icon: ArrowUp }
const DOWN: Action = { id: 'down', label: 'Move down', icon: ArrowDown }
const SUB: Action = { id: 'sub', label: 'Make sub-page', icon: CornerDownRight }
const PROMOTE: Action = { id: 'promote', label: 'Promote sub-page', icon: CornerUpLeft }
const RENAME: Action = { id: 'rename', label: 'Rename…', icon: Edit05 }
const IMAGES = /^image\/(?:png|jpeg|gif|webp)$/
const SAVED = { '': '', saving: 'Saving…', saved: 'Saved', failed: 'Not saved. Is the screen running?' }
const field = 'h-11 w-full rounded-lg bg-primary px-3.5 text-md text-primary shadow-xs ring-1 ring-primary ring-inset outline-hidden focus:ring-2 focus:ring-brand'
// A page's body as it reads: headings, lists, quotes, code, links and images (lib/page-html.mjs keeps no other tag).
const BODY =
  'text-md leading-relaxed text-primary [&_a]:cursor-pointer [&_a]:text-brand-secondary [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:border-secondary [&_blockquote]:pl-3 [&_code]:rounded [&_code]:bg-secondary [&_code]:px-1 [&_code]:text-sm [&_h1]:mt-4 [&_h1]:text-2xl [&_h1]:font-semibold [&_h2]:mt-3 [&_h2]:text-xl [&_h2]:font-semibold [&_h3]:mt-2 [&_h3]:text-lg [&_h3]:font-semibold [&_hr]:my-4 [&_hr]:border-secondary [&_img]:my-2 [&_img]:max-w-full [&_img]:rounded-lg [&_ol]:list-decimal [&_ol]:pl-6 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-secondary [&_pre]:p-3 [&_ul]:list-disc [&_ul]:pl-6'

const reads = (b: Notebook) =>
  b.for === 'all' ? 'Every agent reads this notebook.' : b.for === 'me' ? 'Only yours: no agent reads it.' : `${byId[b.for]?.name ?? 'Its agent'} reads this notebook.`
/** "page", "3 pages", or nothing for none. */
const count = (n: number, word: string) => (n === 1 ? word : n ? `${n} ${word}s` : '')
/** Whether a page has another at its level above (dir -1) or below (1) before its own page ends: where it can move. */
function sibling(pages: Page[], i: number, dir: number) {
  for (let k = i + dir; k >= 0 && k < pages.length; k += dir) {
    if (pages[k].level < pages[i].level) return false
    if (pages[k].level === pages[i].level) return true
  }
  return false
}

/** Who follows a notebook, at the head of its row: the agent's face, everyone, or him. */
function Lead({ book }: { book: Notebook }) {
  if (byId[book.for]) return <Mark agent={byId[book.for]} className="size-5 shrink-0" />
  const Icon = book.for === 'all' ? Users01 : User01
  return <Icon aria-hidden="true" className="size-5 shrink-0 text-fg-quaternary" />
}

/**
 * His notebooks on every agent's Documents tab, as OneNote shows them (AnhTuan's Loom of 2026-12-02, his OneNote from
 * 0:19): the notebooks down the left (Team, which every agent follows; Me, his only; one per agent; then his own, each
 * for everyone, one agent or only him), the open notebook's sections, that section's pages (a sub-page indented under its
 * page), then the page. Each section, page and notebook of his has rename, delete (asked first) and move up or down in
 * its ⋯ menu, a page also Make sub-page or Promote. It opens on this agent's own notebook. Four columns from 64rem of
 * tab, the three lists over the page from 36rem, one under another below that. The tree and bodies: lib/notebooks.mjs.
 * A page an agent wrote shows their face; his Refresh on their screen reads the tree again (`fresh`), and an open page
 * they wrote again shows its new body.
 */
export function Notebooks({ agent, fresh = 0 }: { agent: Agent; fresh?: number }) {
  const [tree, setTree] = useState<Tree | null>(null)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(agent.id)
  const [at, setAt] = useState(() => ({ ...kept }))
  const [ask, setAsk] = useState<Ask | null>(null)
  const [added, setAdded] = useState('') // a page just added: its title takes the focus
  const titles = useRef(new Map<string, { timer: ReturnType<typeof setTimeout>; title: string }>()) // typed, not saved yet

  useEffect(() => {
    Object.assign(kept, at)
  }, [at])
  useEffect(() => {
    fetch('/api/notebooks')
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j) => setTree(j.tree))
      .catch(() => setError('Could not load the notebooks. Is the screen running?'))
  }, [fresh])

  if (!tree)
    return (
      <p role={error ? 'alert' : undefined} className={cx(cardLook, 'text-sm', error ? 'text-error-primary' : 'text-tertiary')}>
        {error || 'Loading notebooks…'}
      </p>
    )

  const book = tree.notebooks.find((b) => b.id === open) ?? tree.notebooks[0]
  const own = tree.notebooks.filter((b) => !b.builtIn)
  const sections = tree.sections.filter((s) => s.notebook === book.id)
  const section = sections.find((s) => s.id === at[book.id]) ?? sections[0]
  const pages = section ? tree.pages.filter((p) => p.section === section.id) : []
  const page = pages.find((p) => p.id === at[section?.id ?? '']) ?? pages[0]

  const pick = (key: string, id: string) => setAt((a) => ({ ...a, [key]: id }))
  const saveTitle = (id: string, title: string) => send('/api/notebooks', 'POST', { op: 'rename', kind: 'page', id, name: title })
  /**
   * One change on the server, which answers the whole tree again; an add's new id, or why it was not saved. A title he is
   * still typing is saved first, so the tree that comes back has it.
   */
  const act = async (body: object): Promise<{ id?: string; error?: string }> => {
    await Promise.all(
      [...titles.current].map(([id, t]) => {
        clearTimeout(t.timer)
        titles.current.delete(id)
        return saveTitle(id, t.title).catch(() => null)
      }),
    )
    const r = await send('/api/notebooks', 'POST', body).catch(() => null)
    const j = await r?.json().catch(() => null)
    if (!r?.ok || !j?.tree) return { error: j?.error ?? 'Not saved. Is the screen running?' }
    setTree(j.tree)
    setError('')
    return { id: j.id ?? undefined }
  }
  const quick = async (body: object) => setError((await act(body)).error ?? '')
  // A title saves half a second after he stops typing; the list shows it at once.
  const retitle = (id: string, title: string) => {
    setTree((t) => t && { ...t, pages: t.pages.map((p) => (p.id === id ? { ...p, title } : p)) })
    clearTimeout(titles.current.get(id)?.timer)
    const timer = setTimeout(() => {
      titles.current.delete(id)
      saveTitle(id, title).catch(() => setError('The title was not saved. Try again.'))
    }, 500)
    titles.current.set(id, { timer, title })
  }
  const addPage = async () => {
    if (!section) return
    const { id, error: why } = await act({ op: 'add-page', section: section.id })
    if (why) return setError(why)
    if (!id) return
    pick(section.id, id)
    setAdded(id)
  }
  const choose = (it: Item) => (action: string) => {
    if (action === 'rename' || action === 'delete') return setAsk({ do: action, it })
    if (action === 'up' || action === 'down') return void quick({ op: 'move', kind: it.kind, id: it.id, dir: action === 'up' ? -1 : 1 })
    void quick({ op: 'level', id: it.id, level: action === 'sub' ? 1 : 0 })
  }
  const goneWith = (it: Item) => {
    if (it.kind === 'page') {
      const i = pages.findIndex((p) => p.id === it.id)
      return pages[i]?.level === 0 && pages[i + 1]?.level ? ' Its sub-pages stay, as pages.' : ''
    }
    const secs = it.kind === 'section' ? [it.id] : tree.sections.filter((s) => s.notebook === it.id).map((s) => s.id)
    const n = tree.pages.filter((p) => secs.includes(p.section)).length
    const parts = [it.kind === 'notebook' && count(secs.length, 'section'), count(n, 'page')].filter(Boolean)
    return parts.length ? ` So ${parts.length === 1 && !/^\d/.test(String(parts[0])) ? 'does' : 'do'} its ${parts.join(' and ')}.` : ''
  }

  return (
    <section
      aria-label="Notebooks"
      className={cx(cardLook, 'grid overflow-hidden p-0 @xl:grid-cols-3 @5xl:h-[calc(100dvh-10rem)] @5xl:min-h-120 @5xl:grid-cols-[10rem_11rem_12rem_minmax(0,1fr)]')}
    >
      <Column label="Notebooks" add="Add notebook" onAdd={() => setAsk({ do: 'add-notebook' })}>
        {tree.notebooks.map((b) => {
          const k = own.indexOf(b) // his own move among his own
          return (
            <Row
              key={b.id}
              here={b.id === book.id}
              label={b.name}
              lead={<Lead book={b} />}
              onPick={() => setOpen(b.id)}
              actions={b.builtIn ? undefined : [RENAME, ...(k > 0 ? [UP] : []), ...(k < own.length - 1 ? [DOWN] : [])]}
              onAction={choose({ kind: 'notebook', id: b.id, name: b.name, label: b.name })}
            />
          )
        })}
      </Column>
      <Column label="Sections" add="Add section" onAdd={() => setAsk({ do: 'add-section' })} empty={!sections.length && 'No sections yet.'}>
        {sections.map((s, i) => (
          <Row
            key={s.id}
            here={s.id === section?.id}
            label={s.name}
            onPick={() => pick(book.id, s.id)}
            actions={[RENAME, ...(i > 0 ? [UP] : []), ...(i < sections.length - 1 ? [DOWN] : [])]}
            onAction={choose({ kind: 'section', id: s.id, name: s.name, label: s.name })}
          />
        ))}
      </Column>
      <Column
        label="Pages"
        add="Add page"
        onAdd={section ? () => void addPage() : undefined}
        empty={!pages.length && (section ? 'No pages yet.' : 'Add a section first.')}
        className="@xl:@max-5xl:border-r-0"
      >
        {pages.map((p, i) => {
          const label = p.title.trim() || 'Untitled page'
          const writer = p.by ? byId[p.by] : undefined
          return (
            <Row
              key={p.id}
              here={p.id === page?.id}
              sub={p.level > 0}
              label={label}
              lead={writer && <Mark agent={writer} className="size-4 shrink-0" />}
              onPick={() => pick(p.section, p.id)}
              actions={[RENAME, ...(sibling(pages, i, -1) ? [UP] : []), ...(sibling(pages, i, 1) ? [DOWN] : []), ...(p.level ? [PROMOTE] : i > 0 ? [SUB] : [])]}
              onAction={choose({ kind: 'page', id: p.id, name: p.title, label })}
            />
          )
        })}
      </Column>
      <div className="flex min-h-0 min-w-0 flex-col @xl:col-span-3 @xl:border-t @xl:border-secondary @5xl:col-span-1 @5xl:border-t-0">
        {error && (
          <p role="alert" className="mx-6 mt-4 text-sm text-error-primary">
            {error}
          </p>
        )}
        {page ? (
          // keyed by when it was written too, so a page its agent wrote again shows the new body
          <PageView key={`${page.id}:${page.at}`} page={page} reads={reads(book)} fresh={page.id === added} onTitle={(title) => retitle(page.id, title)} />
        ) : (
          <p className="px-6 py-5 text-sm text-tertiary">
            {reads(book)} {section ? 'Add a page to start writing.' : 'Add a section, then a page.'}
          </p>
        )}
      </div>

      {ask?.do === 'add-notebook' && (
        <AddNotebook
          agent={agent}
          onClose={() => setAsk(null)}
          onAdd={async (name, who) => {
            const { id, error: why } = await act({ op: 'add-notebook', name, for: who })
            if (why) return why
            setAsk(null)
            if (id) setOpen(id)
            return null
          }}
        />
      )}
      {ask?.do === 'add-section' && (
        <RenameDialog
          title={`New section in ${book.name}`}
          initial=""
          maxLength={80}
          onClose={() => setAsk(null)}
          onSave={async (name) => {
            const { id, error: why } = await act({ op: 'add-section', notebook: book.id, name })
            if (why) return why
            setAsk(null)
            if (id) pick(book.id, id)
            return null
          }}
        />
      )}
      {ask?.do === 'rename' && (
        <RenameDialog
          title={`Rename ${ask.it.kind}`}
          initial={ask.it.name}
          maxLength={ask.it.kind === 'page' ? 200 : 80}
          onClose={() => setAsk(null)}
          onSave={async (name) => {
            const { error: why } = await act({ op: 'rename', kind: ask.it.kind, id: ask.it.id, name })
            if (!why) setAsk(null)
            return why ?? null
          }}
        />
      )}
      {ask?.do === 'delete' && (
        <ConfirmDialog
          title={`Delete ${ask.it.kind}?`}
          body={
            <>
              “{ask.it.label}” will be deleted.{goneWith(ask.it)} This can’t be undone.
            </>
          }
          onClose={() => setAsk(null)}
          onConfirm={async () => {
            const { error: why } = await act({ op: 'remove', kind: ask.it.kind, id: ask.it.id })
            if (why) return why
            setAsk(null)
            if (ask.it.id === book.id) setOpen(agent.id)
            return null
          }}
        />
      )}
    </section>
  )
}

/** A list (notebooks, sections or pages) under its label, with its Add at the foot as OneNote has it. */
function Column({ label, add, onAdd, empty, className, children }: { label: string; add: string; onAdd?: () => void; empty?: string | false; className?: string; children: ReactNode }) {
  return (
    <div className={cx('flex min-h-0 min-w-0 flex-col border-b border-secondary @xl:border-r @xl:border-b-0', className)}>
      <h3 className="px-4 pt-3 pb-1 text-xs font-semibold text-tertiary">{label}</h3>
      <ul aria-label={label} className="max-h-60 min-h-0 overflow-y-auto overscroll-contain px-2 @5xl:max-h-none @5xl:flex-1">
        {children}
      </ul>
      {empty && <p className="px-4 py-1 text-sm text-tertiary">{empty}</p>}
      <button
        type="button"
        onClick={onAdd}
        disabled={!onAdd}
        className="m-2 mt-auto flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-brand-secondary outline-focus-ring hover:bg-primary_hover focus-visible:outline-2 disabled:cursor-default disabled:opacity-50"
      >
        <Plus aria-hidden="true" className="size-4" />
        {add}
      </button>
    </div>
  )
}

/** A row to open, with its ⋯ menu (what `actions` it has, then Delete…) when it has one. */
function Row({
  here,
  label,
  lead,
  sub,
  onPick,
  actions,
  onAction,
}: {
  here: boolean
  label: string
  lead?: ReactNode
  sub?: boolean
  onPick: () => void
  actions?: Action[]
  onAction: (action: string) => void
}) {
  return (
    <li className={cx('group flex items-center rounded-lg', here ? 'bg-secondary' : 'hover:bg-primary_hover', sub && 'ml-4')}>
      <button
        type="button"
        aria-current={here || undefined}
        title={label} // the whole name, when the column cuts it short
        onClick={onPick}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg py-1.5 pl-2 text-left outline-focus-ring focus-visible:outline-2 focus-visible:-outline-offset-2"
      >
        {lead}
        <span className={cx('truncate text-sm', here ? 'font-semibold text-primary' : 'text-secondary')}>{label}</span>
      </button>
      {actions && (
        <MenuTrigger>
          <AriaButton
            aria-label={`Options for ${label}`}
            className={cx(dotsButton, 'mr-0.5 shrink-0', !here && 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100')}
          >
            <DotsHorizontal aria-hidden="true" className="size-4" />
          </AriaButton>
          <Popover placement="bottom end" className={popover}>
            <Menu className="outline-hidden" onAction={(key) => onAction(String(key))}>
              {actions.map(({ id, label: name, icon: Icon }) => (
                <MenuItem key={id} id={id} className={item}>
                  <Icon aria-hidden="true" className={itemIcon} />
                  {name}
                </MenuItem>
              ))}
              <Separator className="my-1 h-px bg-border-secondary" />
              <MenuItem id="delete" className={cx(item, 'text-error-primary')}>
                <Trash01 aria-hidden="true" className="size-4 shrink-0 text-fg-error-primary" />
                Delete…
              </MenuItem>
            </Menu>
          </Popover>
        </MenuTrigger>
      )}
    </li>
  )
}

/** A notebook of his: its name, and who follows it (everyone, only him, or one agent; this agent's at first). */
function AddNotebook({ agent, onAdd, onClose }: { agent: Agent; onAdd: (name: string, who: string) => Promise<string | null>; onClose: () => void }) {
  const [name, setName] = useState('')
  const [who, setWho] = useState(agent.id)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <Frame title="New notebook" onClose={onClose}>
      <form
        className="mt-4 flex flex-col gap-4"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!name.trim() || busy) return
          setBusy(true)
          setError((await onAdd(name.trim(), who)) ?? '')
          setBusy(false)
        }}
      >
        <label className="flex flex-col gap-1.5 text-sm font-medium text-secondary">
          Name
          <input autoFocus value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className={field} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-secondary">
          Who reads it
          <select value={who} onChange={(e) => setWho(e.target.value)} className={field}>
            <option value="all">Every agent</option>
            <option value="me">Only you</option>
            {AGENTS.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} only
              </option>
            ))}
          </select>
        </label>
        {error && (
          <p role="alert" className="text-sm text-error-primary">
            {error}
          </p>
        )}
        <div className="mt-2 flex gap-3">
          <AriaButton onPress={onClose} className={quiet}>
            Cancel
          </AriaButton>
          <AriaButton type="submit" isDisabled={!name.trim() || busy} className={cx(button, 'bg-brand-solid text-primary_on-brand hover:bg-brand-solid_hover')}>
            Add
          </AriaButton>
        </div>
      </form>
    </Frame>
  )
}

/**
 * A page: its title, then a body he types into, as OneNote's (contenteditable, no editor package). Whatever he pastes or
 * drops is rebuilt from the allowlist first (lib/page-html.mjs: bold, italic, lists, headings, links, the screen's own
 * images), and so is the stored body each time it is shown, so nothing goes onto the page as it came. Pasted or dropped
 * images go up as any upload (app/api/upload) and show inline; a web address he types becomes a link at the space or
 * Enter after it, and a click on a link opens it in a new tab. The body saves 0.6 s after he stops typing, when he
 * leaves the page, and as the window closes.
 */
function PageView({ page, reads: readers, fresh, onTitle }: { page: Page; reads: string; fresh: boolean; onTitle: (title: string) => void }) {
  const body = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [saved, setSaved] = useState<keyof typeof SAVED>('')
  const [note, setNote] = useState('')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const pending = useRef<string | null>(null) // the body as typed, not saved yet
  const inside = useRef(false) // a drag that started in this page: the browser moves it

  const flush = useCallback(
    (leaving = false) => {
      clearTimeout(timer.current)
      const html = pending.current
      if (html === null) return
      pending.current = null
      const json = JSON.stringify({ page: page.id, html: cleanHtml(html) })
      setSaved('saving')
      // keepalive outlives a closing window, for a body under its 64 KB cap
      fetch('/api/notebooks', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: json, keepalive: leaving && json.length < 60_000 })
        .then((r) => setSaved(r.ok ? 'saved' : 'failed'))
        .catch(() => setSaved('failed'))
    },
    [page.id],
  )

  useEffect(() => {
    let gone = false
    fetch(`/api/notebooks?page=${encodeURIComponent(page.id)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((j) => {
        if (gone || !body.current) return
        body.current.innerHTML = cleanHtml(j.html)
        setState('ready')
      })
      .catch(() => !gone && setState('failed'))
    const leave = () => flush(true)
    window.addEventListener('pagehide', leave)
    return () => {
      gone = true
      window.removeEventListener('pagehide', leave)
      flush()
    }
  }, [page.id, flush])

  const changed = () => {
    if (!body.current) return
    pending.current = body.current.innerHTML
    setSaved('')
    clearTimeout(timer.current)
    timer.current = setTimeout(flush, 600)
  }
  /** The caret's place in the body, kept for an image that is still going up. */
  const caret = () => {
    const s = window.getSelection()
    return s?.rangeCount && body.current?.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null
  }
  /** Clean HTML into the body at `range`, else at the caret, as one step he can undo. */
  const put = (html: string, range?: Range | null) => {
    if (!body.current || !html) return
    body.current.focus()
    if (range) {
      const s = window.getSelection()
      s?.removeAllRanges()
      s?.addRange(range)
    }
    document.execCommand('insertHTML', false, html)
  }
  const addImages = async (files: File[], range: Range | null) => {
    const images = files.filter((f) => IMAGES.test(f.type))
    setNote(images.length < files.length ? 'Only PNG, JPEG, GIF and WebP images go into a page. Add other files to the list below.' : '')
    let at = range
    for (const f of images) {
      const up = await uploadOne(f)
      if (typeof up === 'string') {
        setNote(`${f.name}: ${up}.`)
        continue
      }
      put(cleanHtml(`<img src="/api/upload?id=${encodeURIComponent(up.id)}" alt="${escape(f.name)}">`), at)
      at = null // the next goes after it, where the caret now is
    }
  }
  const paste = (e: ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault()
    const d = e.clipboardData
    const text = d.getData('text/plain')
    if (d.files.length && !text.trim()) return void addImages([...d.files], caret())
    const html = d.getData('text/html')
    put(html ? cleanHtml(html) : textHtml(text))
  }
  const drop = (e: DragEvent<HTMLDivElement>) => {
    if (inside.current) return
    e.preventDefault()
    const range = document.caretRangeFromPoint?.(e.clientX, e.clientY) ?? null
    const d = e.dataTransfer
    if (d.files.length) return void addImages([...d.files], range)
    const html = d.getData('text/html')
    put(html ? cleanHtml(html) : textHtml(d.getData('text/plain')), range)
  }
  // A web address he typed becomes a link as he types the space or Enter after it.
  const linkTyped = (e: KeyboardEvent<HTMLDivElement>) => {
    if ((e.key !== ' ' && e.key !== 'Enter') || e.nativeEvent.isComposing) return // never mid-word in a Vietnamese input method
    const s = window.getSelection()
    const node = s?.isCollapsed ? s.anchorNode : null
    if (!s || !node || node.nodeType !== Node.TEXT_NODE || node.parentElement?.closest('a, pre, code')) return
    const before = (node as Text).data.slice(0, s.anchorOffset)
    const m = /(?:^|[^\w/])((?:https?:\/\/|www\.)[^\s<>"]+)$/i.exec(before)
    const found = m && address(m[1])
    if (!m || !found) return
    const start = before.length - m[1].length
    const range = document.createRange()
    range.setStart(node, start)
    range.setEnd(node, start + found.url.length)
    const a = document.createElement('a')
    a.setAttribute('href', found.href)
    range.surroundContents(a)
    // the caret back where it was: after the link and any stop he typed after it
    const rest = a.nextSibling
    if (rest?.nodeType === Node.TEXT_NODE) range.setStart(rest, m[1].length - found.url.length)
    else range.setStartAfter(a)
    range.collapse(true)
    s.removeAllRanges()
    s.addRange(range)
    changed()
  }
  const openLink = (e: MouseEvent<HTMLDivElement>) => {
    const href = safeHref((e.target as Element).closest?.('a')?.getAttribute('href'))
    if (!href) return
    e.preventDefault()
    window.open(href, '_blank', 'noopener,noreferrer')
  }

  return (
    <div className="flex min-h-96 min-w-0 flex-1 flex-col overflow-y-auto overscroll-contain px-6 pt-5 pb-8 @5xl:min-h-0">
      <input
        autoFocus={fresh}
        value={page.title}
        maxLength={200}
        onChange={(e) => onTitle(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Enter') return
          e.preventDefault()
          body.current?.focus()
        }}
        placeholder="Untitled page"
        aria-label="Page title"
        className="w-full border-b border-secondary bg-transparent pb-1 text-2xl font-semibold tracking-tight text-primary outline-hidden placeholder:text-placeholder focus:border-brand"
      />
      <p className="mt-1.5 flex flex-wrap gap-x-2 text-xs text-tertiary">
        <span>{new Date(page.at).toLocaleString('en-US', { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span>
        <span aria-hidden="true">·</span>
        <span>{readers}</span>
        {page.by && (
          <>
            <span aria-hidden="true">·</span>
            <span>Written by {byId[page.by]?.name ?? page.by}, yours once you edit it</span>
          </>
        )}
        <span role="status" className={cx('ml-auto', saved === 'failed' && 'text-error-primary')}>
          {SAVED[saved]}
        </span>
      </p>
      {(note || state === 'failed') && (
        <p role="alert" className="mt-2 text-sm text-error-primary">
          {state === 'failed' ? 'Could not open this page. Is the screen running?' : note}
        </p>
      )}
      <div
        ref={body}
        contentEditable={state === 'ready'}
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label={`${page.title.trim() || 'Untitled page'}, page`}
        data-placeholder="Type here, paste text or a link, or drop an image."
        onInput={changed}
        onPaste={paste}
        onDrop={drop}
        onDragOver={(e) => e.dataTransfer.types.includes('Files') && e.preventDefault()}
        onDragStart={() => (inside.current = true)}
        onDragEnd={() => (inside.current = false)}
        onKeyDown={linkTyped}
        onClick={openLink}
        className={cx(BODY, 'mt-4 min-h-48 flex-1 outline-hidden empty:before:text-placeholder empty:before:content-[attr(data-placeholder)]')}
      />
    </div>
  )
}
