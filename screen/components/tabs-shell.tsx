'use client'

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent, type MouseEvent } from 'react'
import {
  Calendar,
  CheckCircle,
  CheckDone01,
  ClipboardCheck,
  GitPullRequest,
  MessageChatCircle,
  MessageSquare01,
  Moon01,
  PauseCircle,
  PlayCircle,
  Plus,
  Stars02,
  Users01,
  XClose,
} from '@untitledui/icons'
import { Menu, MenuItem, Popover, Separator } from 'react-aria-components'
import { item, popover } from '@/components/menu-styles'
import { cx } from '@/lib/cx'
import { THEME_KEY, type ToRow, type ToTab } from '@/lib/frame'
import { groupLabel, isAgents, isTeam } from '@/components/group-icon'
import { Gem } from '@/components/wordmark'
import { shortcutFor, shortcutUrl } from '@/lib/shortcuts'
import { useLibrary } from '@/lib/use-library'

/** Calls back when the page's theme class changes (THEME_KEY; app/layout.tsx sets it before the first paint). */
function watchTheme(changed: () => void) {
  const o = new MutationObserver(changed)
  o.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  return () => o.disconnect()
}

/**
 * The desktop app's tab row (docs/superpowers/specs/2026-10-16-hgm-screen-tabs-design.md): Home, pinned chats, open
 * chats, "+". Each tab is the ordinary app page in its own iframe, so every chat keeps its own session and a hidden one
 * still finishes its reply; only the tab in front speaks (lib/frame.ts). A tab loads the first time it is shown, so
 * reopening the app starts no brains. Installed with window-controls-overlay, the row sits in the title bar.
 */

type Tab = { id: string; url: string; pinned?: boolean }
type Saved = { tabs: Tab[]; active: string; home: string }

const HOME = 'home'
// This device's open tabs. Renamed when the four fixed tabs came (AnhTuan's Loom, 2026-10-28: "why we have so many tabs
// like this?"), so the row starts again from them; a chat or page he opens later still gets a tab of its own.
const KEY = 'hgm-tabs-2'
// The tabs always there, first after Home, never closed: AI team, Web team, My to-do, Summary (the same Loom: "we actually
// just need AI team tab, Web team tab, My to-do tab and Summary tab ... always stick"), and Review after Summary (AnhTuan's
// Loom "UI Update Request for Summary and Review", 2026-11-05). Their ids start with this.
const FIXED = 'fixed:'
const EVENT = 'hgm-tabs-change'
const EMPTY: Saved = { tabs: [], active: HOME, home: '/recents' }

const subscribe = (cb: () => void) => {
  window.addEventListener(EVENT, cb)
  return () => window.removeEventListener(EVENT, cb)
}
const raw = () => {
  try {
    return localStorage.getItem(KEY) ?? ''
  } catch {
    return ''
  }
}
function parse(text: string): Saved {
  try {
    const s = JSON.parse(text) as Partial<Saved>
    const tabs = (Array.isArray(s.tabs) ? s.tabs : []).filter((t) => typeof t?.id === 'string' && typeof t?.url === 'string' && t.url.startsWith('/'))
    const active = typeof s.active === 'string' && (s.active === HOME || s.active.startsWith(FIXED) || tabs.some((t) => t.id === s.active)) ? s.active : HOME
    return { tabs, active, home: typeof s.home === 'string' && s.home.startsWith('/') ? s.home : EMPTY.home }
  } catch {
    return EMPTY
  }
}
const update = (change: (s: Saved) => Saved) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(change(parse(raw()))))
  } catch {}
  window.dispatchEvent(new Event(EVENT))
}
const chatOf = (url: string) => new URL(url, 'http://screen').searchParams.get('chat')
/** `s` with the chat at `url` in front: its tab if one is open, else a new tab at the end. */
function opened(s: Saved, url: string): Saved {
  const chat = chatOf(url)
  // A chat, or a page like Calendar, has one tab; every "/" (a new chat) gets a fresh one.
  const there = chat ? s.tabs.find((t) => chatOf(t.url) === chat) : url !== '/' && !url.startsWith('/?') ? s.tabs.find((t) => t.url === url) : null
  if (there) return { ...s, active: there.id }
  const id = crypto.randomUUID()
  return { ...s, tabs: [...s.tabs, { id, url }], active: id }
}
const bar = 'env(titlebar-area-height, 40px)'
/** `v` without `id`, the same set when it was not there. */
const without = (v: Set<string>, id: string) => {
  if (!v.has(id)) return v
  const next = new Set(v)
  next.delete(id)
  return next
}

export function TabsShell() {
  const saved = parse(useSyncExternalStore(subscribe, raw, () => ''))
  const { chats, groups } = useLibrary()
  const frames = useRef<Record<string, HTMLIFrameElement | null>>({})
  const [shown, setShown] = useState<Set<string>>(() => new Set([HOME])) // tabs loaded at least once this session
  const [unread, setUnread] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState<Set<string>>(new Set()) // tabs whose turn is still open (hgm-busy)
  const [menu, setMenu] = useState<string | null>(null) // the tab whose menu is open
  const menuAt = useRef<HTMLElement | null>(null)

  const ordered = useMemo(() => [...saved.tabs.filter((t) => t.pinned), ...saved.tabs.filter((t) => !t.pinned)], [saved.tabs])
  const ai = groups.find((g) => isAgents(groupLabel(g.name)))
  const team = groups.find((g) => isTeam(groupLabel(g.name)))
  const fixed = [
    ...(ai ? [{ id: `${FIXED}ai`, url: `/groups/${ai.id}`, name: 'AI team', Icon: Stars02 }] : []),
    ...(team ? [{ id: `${FIXED}team`, url: `/groups/${team.id}`, name: 'Web team', Icon: Users01 }] : []),
    { id: `${FIXED}todo`, url: '/todo', name: 'My to-do', Icon: CheckDone01 },
    { id: `${FIXED}summary`, url: '/summary', name: 'Summary', Icon: ClipboardCheck },
    { id: `${FIXED}review`, url: '/review', name: 'Review', Icon: GitPullRequest },
  ]
  /** The fixed tab for a page, when it is one of them. */
  const fixedFor = (url: string) => fixed.find((f) => f.url === new URL(url, 'http://screen').pathname)
  // How many things the AI team waits on him for (lib/todo.mjs), on My to-do's tab, again each minute.
  const [todoCount, setTodoCount] = useState(0)
  useEffect(() => {
    const load = () =>
      fetch('/api/todo')
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => j && setTodoCount(j.items.length))
        .catch(() => {})
    load()
    const t = setInterval(load, 60_000)
    return () => clearInterval(t)
  }, [])
  // How many open PRs the Review list has (lib/review.mjs, less the ones he took off), on Review's tab, again every 5
  // minutes (AnhTuan's Loom, 2026-11-05); the server reads GitHub again only when its list is over a minute old.
  const [reviewCount, setReviewCount] = useState(0)
  useEffect(() => {
    const load = () =>
      fetch('/api/review')
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => j && setReviewCount(j.items.length))
        .catch(() => {})
    load()
    const t = setInterval(load, 5 * 60_000)
    return () => clearInterval(t)
  }, [])
  const badges: Record<string, number> = { [`${FIXED}todo`]: todoCount, [`${FIXED}review`]: reviewCount }
  // Pause team 1 hr (lib/pause.mjs), at the right end since the same Loom (it sat under the AI page's chart): when the pause
  // ends, '' while the team is at work, read again every 15 s; `at` is when, for the minutes left.
  const [pause, setPause] = useState({ until: '', at: 0 })
  useEffect(() => {
    const load = () =>
      fetch('/api/agents/pause')
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => j && setPause({ until: j.until, at: Date.now() }))
        .catch(() => {})
    load()
    const t = setInterval(load, 15_000)
    return () => clearInterval(t)
  }, [])
  const left = pause.until ? Date.parse(pause.until) - pause.at : 0
  const paused = left > 0
  // Light or dark (AnhTuan's Looms, 2026-11-09): the class app/layout.tsx set before the first paint, flipped here and
  // kept in THEME_KEY, whose storage event flips every tab's page too.
  const light = useSyncExternalStore(watchTheme, () => !document.documentElement.classList.contains('dark-mode'), () => false)
  const flipTheme = () => {
    const next = !light
    document.documentElement.classList.toggle('dark-mode', !next)
    try {
      if (next) localStorage.setItem(THEME_KEY, 'light')
      else localStorage.removeItem(THEME_KEY)
    } catch {}
  }
  /**
   * His Pause team 1 hr, or Resume. A pause also holds the voice speaking now, as Pause under a reply does: every screen
   * page hears 'hold' on the hgm-voice channel (app/page.tsx; the AI page for Sophia's own lines).
   */
  const pauseTeam = (on: boolean) =>
    fetch('/api/agents/pause', { method: on ? 'POST' : 'DELETE', headers: { 'content-type': 'application/json' } })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!j) return
        setPause({ until: j.until, at: Date.now() })
        if (!on || typeof BroadcastChannel === 'undefined') return
        const voice = new BroadcastChannel('hgm-voice')
        voice.postMessage('hold')
        voice.close()
      })
      .catch(() => {})
  const label = (t: Tab) => {
    const f = fixed.find((x) => x.id === t.id)
    if (f) return f.name
    if (t.url.startsWith('/calendar')) return 'Calendar'
    if (t.url.startsWith('/gchat')) return 'Google Chat'
    if (t.url.startsWith('/asana')) return 'Asana'
    if (t.url.startsWith('/todo')) return 'My to-do'
    if (t.url.startsWith('/summary')) return 'Summary'
    if (t.url.startsWith('/groups/')) return groupLabel(groups.find((g) => t.url === `/groups/${g.id}`)?.name ?? 'Group')
    const chat = chatOf(t.url)
    return chat ? chats.find((c) => c.id === chat)?.title || 'Untitled' : 'New chat'
  }

  const show = (id: string) => {
    update((s) => ({ ...s, active: id }))
    setShown((v) => (v.has(id) ? v : new Set(v).add(id)))
    setUnread((v) => without(v, id))
  }
  const open = (url: string) => {
    const f = fixedFor(url)
    if (f) return show(f.id) // a fixed one: its own tab, already in the row
    const next = opened(parse(raw()), url)
    update(() => next)
    show(next.active)
  }
  const goHome = (url: string) => {
    update((s) => ({ ...s, home: url }))
    frames.current[HOME]?.contentWindow?.location.assign(url) // not loaded yet: it starts at `home` when first shown
    show(HOME)
  }
  const close = (id: string) => {
    const s = parse(raw())
    const i = ordered.findIndex((t) => t.id === id)
    const rest = ordered.filter((t) => t.id !== id)
    const next = s.active === id ? ((rest[i] ?? rest[i - 1])?.id ?? HOME) : s.active
    update(() => ({ ...s, tabs: s.tabs.filter((t) => t.id !== id), active: next }))
    delete frames.current[id]
    setBusy((v) => without(v, id))
    setShown((v) => new Set([...v].filter((x) => x !== id)).add(next))
  }
  const closeOthers = (id: string) => {
    const keep = (t: Tab) => t.pinned || t.id === id
    update((s) => ({ ...s, tabs: s.tabs.filter(keep), active: id }))
    setShown((v) => new Set([...v].filter((x) => x === HOME || parse(raw()).tabs.some((t) => t.id === x))))
  }
  const pin = (id: string) => update((s) => ({ ...s, tabs: s.tabs.map((t) => (t.id === id ? { ...t, pinned: !t.pinned } : t)) }))

  // Opened as /tabs?open=<chat page> or ?home=<page> (components/frame-bridge.tsx): show that, then the plain address.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search)
    const page = (key: string) => {
      const v = q.get(key)
      return v && /^\/(?!\/)/.test(v) ? v : null // a path on this site, never another one
    }
    const chat = page('open')
    const home = page('home')
    // Only the saved tabs change: the tab in front always renders, so nothing else needs to.
    if (chat) update((s) => opened(s, chat))
    if (home) {
      update((s) => ({ ...s, home, active: HOME }))
      frames.current[HOME]?.contentWindow?.location.assign(home)
    }
    if (chat || home) window.history.replaceState(null, '', '/tabs')
  }, [])

  // ⌃⌥ shortcuts (lib/shortcuts.ts) pressed while the row itself has focus; inside a tab, frame-bridge sends hgm-open.
  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => {
      const target = shortcutFor(e)
      if (!target) return
      e.preventDefault()
      shortcutUrl(target)
        .then((url) => url && open(url))
        .catch(() => {})
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })

  // Messages from the tabs: only from our own frames, only same origin.
  useEffect(() => {
    const listen = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return
      const from = Object.entries(frames.current).find(([, f]) => f?.contentWindow === e.source)?.[0]
      if (!from) return
      const m = e.data as ToRow
      if (m?.type === 'hgm-open') open(m.url)
      else if (m?.type === 'hgm-home' && fixedFor(m.url)) open(m.url) // the AI or Web team page: its fixed tab
      else if (m?.type === 'hgm-home') goHome(m.url)
      else if (m?.type === 'hgm-reply' && from !== HOME) {
        update((s) => ({ ...s, tabs: s.tabs.map((t) => (t.id === from ? { ...t, url: `/?chat=${m.chat}` } : t)) }))
        if (parse(raw()).active !== from) setUnread((v) => new Set(v).add(from))
      } else if (m?.type === 'hgm-busy') {
        setBusy((v) => (m.busy ? (v.has(from) ? v : new Set(v).add(from)) : without(v, from)))
      }
    }
    window.addEventListener('message', listen)
    return () => window.removeEventListener('message', listen)
  })

  // Only the tab in front speaks and listens; tell every loaded tab where it stands whenever that changes.
  const tell = (id: string) =>
    frames.current[id]?.contentWindow?.postMessage({ type: 'hgm-active', active: id === parse(raw()).active } satisfies ToTab, window.location.origin)
  useEffect(() => {
    for (const id of Object.keys(frames.current)) tell(id)
    const t = [...fixed, ...ordered].find((x) => x.id === saved.active)
    document.title = t ? `${label(t)} · HGM screen` : 'HGM screen'
  })

  const openMenu = (id: string, el: HTMLElement) => {
    menuAt.current = el
    setMenu(id)
  }
  const tabKeys = (id: string) => (e: KeyboardEvent<HTMLElement>) => {
    if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) {
      e.preventDefault()
      openMenu(id, e.currentTarget)
    }
  }
  const rightClick = (id: string) => (e: MouseEvent<HTMLElement>) => {
    e.preventDefault()
    openMenu(id, e.currentTarget)
  }
  const menuTab = saved.tabs.find((t) => t.id === menu)

  const tabBase =
    'flex h-full shrink-0 cursor-pointer items-center gap-2 rounded-t-md px-3 text-xs font-medium outline-focus-ring [-webkit-app-region:no-drag] focus-visible:outline-2 focus-visible:-outline-offset-2'
  const look = (id: string) => (saved.active === id ? 'bg-primary text-primary' : 'text-tertiary hover:bg-white/5 hover:text-secondary')
  // Green: this tab finished while he was elsewhere, go read it. It wins over a turn still at work.
  const dot = (id: string) =>
    unread.has(id) ? (
      <span aria-label="Finished, reply ready" className="size-2 shrink-0 rounded-full bg-success-solid" />
    ) : busy.has(id) ? (
      <span aria-label="Working" className="size-1.5 shrink-0 rounded-full bg-fg-tertiary motion-safe:animate-pulse" />
    ) : null

  return (
    <div className="fixed inset-0 bg-primary">
      {/* The row's strip runs under the window buttons too; the row itself fills the title bar's free area. */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 border-b border-secondary bg-black/25" style={{ height: bar }} />
      <nav
        aria-label="Tabs"
        className="absolute top-0 flex items-end gap-0.5 overflow-x-auto pt-1.5 [-webkit-app-region:drag]"
        style={{ left: 'env(titlebar-area-x, 0px)', width: 'env(titlebar-area-width, 100%)', height: bar }}
      >
        <button
          type="button"
          aria-label="Home"
          aria-current={saved.active === HOME ? 'page' : undefined}
          onClick={() => show(HOME)}
          className={cx(tabBase, look(HOME), 'ml-2')}
        >
          <Gem />
        </button>
        {fixed.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-current={saved.active === f.id ? 'page' : undefined}
            onClick={() => show(f.id)}
            className={cx(tabBase, look(f.id))}
          >
            <f.Icon aria-hidden="true" className="size-4" />
            {f.name}
            {badges[f.id] > 0 && <span className="rounded-full bg-error-solid px-1.5 text-xs font-semibold text-white">{badges[f.id]}</span>}
            {dot(f.id)}
          </button>
        ))}
        <span aria-hidden="true" className="mx-1 mb-2 h-4 w-px shrink-0 self-end bg-border-secondary" />
        {ordered.map((t) =>
          t.pinned ? (
            <button
              key={t.id}
              type="button"
              title={label(t)}
              aria-label={`${label(t)} (pinned)`}
              aria-current={saved.active === t.id ? 'page' : undefined}
              onClick={() => show(t.id)}
              onContextMenu={rightClick(t.id)}
              onKeyDown={tabKeys(t.id)}
              className={cx(tabBase, look(t.id))}
            >
              {t.url.startsWith('/calendar') ? (
                <Calendar aria-hidden="true" className="size-4" />
              ) : t.url.startsWith('/gchat') ? (
                <MessageChatCircle aria-hidden="true" className="size-4" />
              ) : t.url.startsWith('/asana') ? (
                <CheckCircle aria-hidden="true" className="size-4" />
              ) : t.url.startsWith('/groups/') ? (
                <Users01 aria-hidden="true" className="size-4" />
              ) : (
                <MessageSquare01 aria-hidden="true" className="size-4" />
              )}
              {dot(t.id)}
            </button>
          ) : (
            <div key={t.id} className={cx(tabBase, look(t.id), 'group/tab max-w-56 pr-1.5')} onContextMenu={rightClick(t.id)}>
              <button
                type="button"
                aria-current={saved.active === t.id ? 'page' : undefined}
                onClick={() => show(t.id)}
                onKeyDown={tabKeys(t.id)}
                className="flex min-w-0 cursor-pointer items-center gap-2 outline-hidden"
              >
                <span className="truncate">{label(t)}</span>
                {dot(t.id)}
              </button>
              <button
                type="button"
                aria-label={`Close ${label(t)}`}
                onClick={() => close(t.id)}
                className="flex size-5 shrink-0 cursor-pointer items-center justify-center rounded text-quaternary outline-focus-ring hover:bg-white/10 hover:text-primary focus-visible:outline-2"
              >
                <XClose aria-hidden="true" className="size-3.5" />
              </button>
            </div>
          ),
        )}
        <button type="button" aria-label="New chat" onClick={() => open('/')} className={cx(tabBase, 'text-tertiary hover:bg-white/5 hover:text-secondary')}>
          <Plus aria-hidden="true" className="size-4" />
        </button>
        {/* Calendar, Google Chat and Asana stay at the right end, over tabs that scroll under them (AnhTuan's Loom,
            2026-10-28: "all 3 icons right up here, sticky over there to the right"); the sidebar no longer lists them. */}
        {/* its own background, the strip's colour (bg-primary under black/25), so tabs scrolling under it do not show */}
        <div className="hgm-strip sticky right-0 ml-auto flex h-full shrink-0 items-end gap-0.5 border-b border-secondary bg-[color-mix(in_srgb,var(--color-bg-primary),black_25%)] pr-2 pl-1">
          {/* Pause team before Calendar (AnhTuan's Loom, 2026-11-05): an hour with no turns of their own and no voices;
              while it lasts, Resume and the minutes left */}
          <button
            type="button"
            onClick={() => pauseTeam(!paused)}
            title={paused ? 'Resume ends the pause now' : 'An hour with no turns of their own and no voices'}
            className={cx(tabBase, paused ? 'text-secondary' : 'text-tertiary', 'hover:bg-white/5 hover:text-secondary')}
          >
            {paused ? <PlayCircle aria-hidden="true" className="size-4" /> : <PauseCircle aria-hidden="true" className="size-4" />}
            {paused ? (
              <>
                Resume <span className="font-normal text-tertiary tabular-nums">· {Math.ceil(left / 60_000)} min left</span>
              </>
            ) : (
              'Pause team 1 hr'
            )}
          </button>
          {(
            [
              ['/calendar', 'Calendar', Calendar],
              ['/gchat', 'Google Chat', MessageChatCircle],
              ['/asana', 'Asana', CheckCircle],
            ] as const
          ).map(([url, name, Icon]) => (
            <button key={url} type="button" aria-label={name} title={name} onClick={() => open(url)} className={cx(tabBase, 'text-tertiary hover:bg-white/5 hover:text-secondary')}>
              <Icon aria-hidden="true" className="size-4" />
            </button>
          ))}
          <button
            type="button"
            aria-label="Dark mode"
            aria-pressed={!light}
            title={light ? 'Switch to dark mode' : 'Switch to light mode'}
            onClick={flipTheme}
            className={cx(tabBase, 'text-tertiary hover:bg-white/5 hover:text-secondary')}
          >
            <Moon01 aria-hidden="true" className="size-4" />
          </button>
        </div>
      </nav>

      <Popover triggerRef={menuAt} isOpen={menu !== null} onOpenChange={(o) => !o && setMenu(null)} placement="bottom start" className={popover}>
        <Menu
          aria-label="Tab"
          className="outline-hidden"
          onAction={(key) => {
            if (!menuTab) return
            if (key === 'pin') pin(menuTab.id)
            else if (key === 'close') close(menuTab.id)
            else if (key === 'others') closeOthers(menuTab.id)
          }}
        >
          <MenuItem id="pin" className={item}>
            {menuTab?.pinned ? 'Unpin' : 'Pin'}
          </MenuItem>
          <Separator className="my-1 h-px bg-border-secondary" />
          <MenuItem id="close" className={item}>
            Close tab
          </MenuItem>
          <MenuItem id="others" className={item}>
            Close other tabs
          </MenuItem>
        </Menu>
      </Popover>

      <div className="absolute inset-x-0 bottom-0" style={{ top: bar }}>
        {[{ id: HOME, url: saved.home }, ...fixed, ...saved.tabs]
          .filter((t) => shown.has(t.id) || t.id === saved.active)
          .map((t) => {
            return (
              <iframe
                key={t.id}
                // The address is set once, when the frame is created: a tab's url changes when its chat is saved, and a
                // new src would reload the chat.
                ref={(el) => {
                  if (el && !el.getAttribute('src')) el.src = t.url
                  frames.current[t.id] = el
                }}
                name={t.id === HOME ? 'home' : `tab-${t.id}`}
                title={t.id === HOME ? 'Home' : label(t)}
                allow="microphone; autoplay; clipboard-write; display-capture" // display-capture: a meeting room's Share screen, on the AI page
                onLoad={() => {
                  tell(t.id)
                  // The Home tab moves between Recents and group pages on its own: keep where it is for next time.
                  if (t.id === HOME) {
                    const at = frames.current[HOME]?.contentWindow?.location
                    if (at && at.pathname !== '/') update((s) => ({ ...s, home: at.pathname + at.search }))
                  }
                }}
                className={cx('absolute inset-0 size-full border-0', t.id !== saved.active && 'invisible')}
              />
            )
          })}
      </div>
    </div>
  )
}
