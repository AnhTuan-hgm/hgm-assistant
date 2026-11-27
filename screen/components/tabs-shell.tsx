'use client'

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent, type MouseEvent } from 'react'
import {
  Bell01,
  Building07,
  Calendar,
  Check,
  CheckCircle,
  CheckDone01,
  ChevronDown,
  ClipboardCheck,
  GitPullRequest,
  HomeLine,
  MessageChatCircle,
  MessageSquare01,
  Moon01,
  PauseCircle,
  PlayCircle,
  Plus,
  Stars02,
  Sun,
  User01,
  Users01,
  XClose,
} from '@untitledui/icons'
import { Button as AriaButton, Dialog, Menu, MenuItem, MenuTrigger, Popover, Separator, Text } from 'react-aria-components'
import { item, popover } from '@/components/menu-styles'
import { cx } from '@/lib/cx'
import { retryFace } from '@/lib/face.mjs'
import { SEEN_KEY, THEME_KEY, TOLD_KEY, type ToRow, type ToTab } from '@/lib/frame'
import { groupLabel, isAgents } from '@/components/group-icon'
import { Gem } from '@/components/wordmark'
import { shortcutFor, shortcutUrl } from '@/lib/shortcuts'
import { AGENTS } from '@/lib/agents.mjs'
import { WebTeamStrip } from '@/components/web-team-strip'
import { useWide } from '@/components/team-orbit'
import { OPEN_DM_MESSAGE, sendOpenDm, type OpenDm } from '@/lib/open-dm'
import { ago, useLibrary } from '@/lib/use-library'

type Report = { id: string; at: string; agent: string; chat: string; asked: string; said: string }
const watchMarks = (changed: () => void) => {
  // the AI page writes them in its own frame: a storage event reaches this page
  window.addEventListener('storage', changed)
  return () => window.removeEventListener('storage', changed)
}
const readMarks = () => {
  try {
    return `${localStorage.getItem(TOLD_KEY) ?? ''}|${localStorage.getItem(SEEN_KEY) ?? '{}'}`
  } catch {
    return '|{}'
  }
}
// "Lucas just finished “…”": the ask without its Chat space id or work-turn lead (as the AI page shortens it)
const shortAsk = (raw: string) => {
  const s = raw.replace(/\s*\(spaces\/[^)]*\)/g, '').replace(/^On your own, from your to-do \(nobody asked yet\): /, '')
  return (s.length > 80 ? `${s.slice(0, 80).trimEnd()}…` : s) || 'a job'
}
const agentName = (id: string) => AGENTS.find((a) => a.id === id)?.name ?? id

// The row as the Sorbet spec draws it (AnhTuan, 2026-11-16): 34px pill tabs on a 52px surface row, muted until hovered,
// the open one inverted; on the right 34px round bordered icon buttons. A count is an 18px pill in the count colour
// (the AI Team app's cyan-700 with white, 2026-11-25).
const iconButton =
  'flex size-8.5 shrink-0 cursor-pointer items-center justify-center rounded-full border border-secondary text-secondary outline-focus-ring [-webkit-app-region:no-drag] hover:bg-primary_hover hover:text-primary focus-visible:outline-2'
const countPill = 'flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-count px-1.5 text-[11px] font-semibold text-count-ink tabular-nums'
// Pause team and the Claude account menu: a 34px bordered pill with an icon and a label
const pill =
  'flex h-8.5 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-secondary px-3 text-[13px] font-medium outline-focus-ring [-webkit-app-region:no-drag] hover:bg-primary_hover hover:text-primary focus-visible:outline-2'

type ClaudeAccount = { id: string; name: string; keychain: string; ready: boolean }
type Accounts = { current: string; accounts: ClaudeAccount[] }
// Read the accounts, or with `init` post his pick; either way the answer is the list as it is now (app/api/agents/account)
const accountCall = (init?: RequestInit): Promise<Accounts | null> =>
  fetch('/api/agents/account', init)
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null)
/**
 * The Claude account the team runs on (AnhTuan in Olivia's chat, 2026-11-24), beside Pause team: every claude the screen
 * starts runs on his pick from its next turn (lib/account.mjs), a code change job still on this Mac's own login. On any
 * account but the first the claude.ai connectors are off, and its line here says so. Read again each time it opens.
 */
function AccountMenu() {
  const [list, setList] = useState<Accounts>({ current: '', accounts: [] })
  const load = (init?: RequestInit) => accountCall(init).then((j) => j && setList(j))
  useEffect(() => {
    accountCall().then((j) => j && setList(j))
  }, [])
  const [own] = list.accounts
  if (!own || list.accounts.length < 2) return null
  const now = list.accounts.find((a) => a.id === list.current) ?? own
  const pick = (id: string) => load({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id }) })
  const about = (a: ClaudeAccount) =>
    a === own
      ? "This Mac's own login, with every connector."
      : !a.ready
        ? `Not set up: no token in Keychain service ${a.keychain}.`
        : `No agent reads or writes Asana, Calendar, Gmail, Drive, Netlify or Supabase as ${a.name}. Code change jobs stay on ${own.name}'s login.`
  return (
    <MenuTrigger onOpenChange={(open) => open && load()}>
      <AriaButton className={cx(pill, now === own ? 'text-secondary' : 'text-primary')}>
        <User01 aria-hidden="true" className="size-4" />
        Claude: {now.name}
        <ChevronDown aria-hidden="true" className="size-3.5" />
      </AriaButton>
      <Popover placement="bottom end" className={cx(popover, 'w-80 max-w-[calc(100vw-2rem)]')}>
        <Menu
          aria-label="Claude account the team runs on"
          selectionMode="single"
          disallowEmptySelection
          selectedKeys={[now.id]}
          disabledKeys={list.accounts.filter((a) => !a.ready).map((a) => a.id)}
          onSelectionChange={(keys) => {
            const id = keys === 'all' ? '' : String([...keys][0] ?? '')
            if (id && id !== now.id) pick(id)
          }}
          className="outline-hidden"
        >
          {list.accounts.map((a) => (
            <MenuItem key={a.id} id={a.id} textValue={a.name} className={cx(item, 'items-start data-[disabled]:cursor-default data-[disabled]:opacity-60')}>
              {({ isSelected }) => (
                <>
                  <Check aria-hidden="true" className={cx('mt-0.5 size-4 shrink-0 text-brand-secondary', !isSelected && 'invisible')} />
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <Text slot="label">{a.name}</Text>
                    <Text slot="description" className="text-xs font-normal text-tertiary">
                      {about(a)}
                    </Text>
                  </span>
                </>
              )}
            </MenuItem>
          ))}
        </Menu>
      </Popover>
    </MenuTrigger>
  )
}

/**
 * The bell in the tab row (AnhTuan's Loom of 2026-11-10, 9:34 AM: "anyone want to talk to me here, want me to hear
 * from them? Can I have the bell notification? Put it up top"): every agent who finished a job in their own chat since
 * he last heard one, as Sophia's "just finished" card on the AI page offered them one at a time, oldest first, with the
 * count. Hear plays it on the AI page in their voice (hgm-hear); Later, or All heard, moves this browser's mark on.
 */
function Bell({ onHear }: { onHear: (r: Report) => void }) {
  const [reports, setReports] = useState<Report[]>([])
  const [since] = useState(() => new Date().toISOString()) // a first visit, before the AI page set a mark
  useEffect(() => {
    const read = () =>
      fetch('/api/agents/reports')
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => j && setReports(j.reports))
        .catch(() => {})
    read()
    const t = setInterval(read, 30_000)
    return () => clearInterval(t)
  }, [])
  const marks = useSyncExternalStore(watchMarks, readMarks, () => '|{}')
  const [kept, seenRaw] = [marks.slice(0, marks.indexOf('|')), marks.slice(marks.indexOf('|') + 1)]
  const told = kept || since
  let seen: Record<string, string> = {}
  try {
    seen = JSON.parse(seenRaw)
  } catch {}
  const news = reports.filter((r) => r.chat && r.agent !== 'sophia' && r.at > told && r.at > (seen[r.agent] ?? '')).sort((a, b) => a.at.localeCompare(b.at))
  const later = (at: string) => {
    try {
      localStorage.setItem(TOLD_KEY, at)
    } catch {}
    window.dispatchEvent(new StorageEvent('storage', { key: TOLD_KEY })) // this page's own read, which no storage event reaches
  }
  const [open, setOpen] = useState(false)
  const at = useRef<HTMLButtonElement>(null)
  const close = () => setOpen(false)
  return (
    <>
      <button
        ref={at}
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        aria-label={news.length ? `${news.length} finished, waiting for you to hear` : 'Nothing new from the team'}
        title={news.length ? `${news.length} finished` : 'Nothing new from the team'}
        className={cx(iconButton, 'relative')}
      >
        <Bell01 aria-hidden="true" className="size-4" />
        {/* a 2px surface ring cuts it out of the button's border */}
        {news.length > 0 && <span className={cx(countPill, 'absolute -top-1.5 -right-1.5 px-1 ring-2 ring-[color:var(--color-bg-primary)]')}>{news.length}</span>}
      </button>
      <Popover triggerRef={at} isOpen={open} onOpenChange={setOpen} placement="bottom end" className={cx(popover, 'w-96 max-w-[calc(100vw-2rem)]')}>
        <Dialog aria-label="From the team" className="outline-hidden">
            <div className="flex flex-col">
              <div className="flex items-center gap-2 px-3 pt-2 pb-1.5">
                <p className="flex-1 text-sm font-semibold text-primary">From the team</p>
                {news.length > 1 && (
                  <button
                    type="button"
                    onClick={() => later(news[news.length - 1].at)}
                    className="cursor-pointer rounded text-xs font-semibold text-tertiary outline-focus-ring hover:text-secondary focus-visible:outline-2"
                  >
                    All heard
                  </button>
                )}
              </div>
              {news.length === 0 && <p className="px-3 pb-3 text-sm text-tertiary">Nothing new. Each job the team finishes shows here until you hear it.</p>}
              <ul className="max-h-[60vh] overflow-y-auto">
                {news.map((r) => (
                  <li key={r.id} className="flex items-start gap-3 border-t border-secondary px-3 py-2.5">
                    <img src={`/agents/${r.agent}.webp`} alt="" onError={retryFace} className="mt-0.5 size-8 shrink-0 rounded-full object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-secondary">
                        <span className="font-semibold text-primary">{agentName(r.agent)}</span> just finished “{shortAsk(r.asked)}”
                      </p>
                      <p className="text-xs text-tertiary">{ago(r.at)}</p>
                      <div className="mt-1.5 flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            close()
                            onHear(r)
                          }}
                          className="h-7 cursor-pointer rounded-md bg-brand-solid px-2.5 text-xs font-semibold text-primary_on-brand outline-focus-ring hover:bg-brand-solid_hover focus-visible:outline-2 focus-visible:outline-offset-2"
                        >
                          Hear from {agentName(r.agent)}
                        </button>
                        <button
                          type="button"
                          onClick={() => later(r.at)}
                          className="h-7 cursor-pointer rounded-md px-2.5 text-xs font-semibold text-secondary ring-1 ring-primary outline-focus-ring ring-inset hover:bg-primary_hover focus-visible:outline-2"
                        >
                          Later
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
        </Dialog>
      </Popover>
    </>
  )
}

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
// The tabs always there, first after Home, never closed: AI team, My to-do, Summary (the same Loom: "we actually
// just need AI team tab, My to-do tab and Summary tab ... always stick"; Web team tab removed, AnhTuan's Loom), and Review after Summary (AnhTuan's
// Loom "UI Update Request for Summary and Review", 2026-11-05), then Cloudbeds Template (2026-11-18). Their ids start with this.
const FIXED = 'fixed:'
// The Web team strip's height above the tabs' pages (components/web-team-strip.tsx, h-14).
const TEAM_STRIP = 56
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
// 52px (the Sorbet spec), or the installed app's title bar when that is taller
const bar = 'max(52px, env(titlebar-area-height, 0px))'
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
  const fixed = [
    ...(ai ? [{ id: `${FIXED}ai`, url: `/groups/${ai.id}`, name: 'AI team', Icon: Stars02 }] : []),
    { id: `${FIXED}todo`, url: '/todo', name: 'My to-do', Icon: CheckDone01 },
    { id: `${FIXED}summary`, url: '/summary', name: 'Summary', Icon: ClipboardCheck },
    { id: `${FIXED}review`, url: '/review', name: 'Review', Icon: GitPullRequest },
    // the template's build on one page (app/cloudbeds; AnhTuan in Olivia's chat, 2026-11-18: "add 1 tab call: Cloudbed Template")
    { id: `${FIXED}cloudbeds`, url: '/cloudbeds', name: 'Cloudbeds Template', Icon: Building07 },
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
  // Light or dark (AnhTuan's Looms, 2026-11-09): the class app/layout.tsx set before the first paint (his pick, else the
  // Mac's), flipped here and kept in THEME_KEY as 'light' or 'dark', whose storage event flips every tab's page too.
  const light = useSyncExternalStore(watchTheme, () => !document.documentElement.classList.contains('dark-mode'), () => false)
  const flipTheme = () => {
    const next = !light
    document.documentElement.classList.toggle('dark-mode', !next)
    try {
      localStorage.setItem(THEME_KEY, next ? 'light' : 'dark')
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
  // A DM or Emma from the strip: the AI team tab in front, with that DM open there (lib/open-dm.ts, agent-orbit.tsx).
  const openTeam = (d: OpenDm) => {
    sendOpenDm(d)
    show(`${FIXED}ai`)
    frames.current[`${FIXED}ai`]?.contentWindow?.postMessage({ type: OPEN_DM_MESSAGE }, window.location.origin)
  }
  // His Home icon and Shift+R: the AI team tab on its Home view, the open agent or room closed (AnhTuan's Loom,
  // 2026-11-26: on Sophia's and Noah's pages Home left their page in place). Below 64rem an agent's chat takes the AI
  // page's place in that tab (agent-orbit.tsx go), so it goes back to the AI page first.
  const teamHome = () => {
    const w = frames.current[`${FIXED}ai`]?.contentWindow
    if (ai && w && w.location.pathname !== `/groups/${ai.id}`) w.location.assign(`/groups/${ai.id}`)
    openTeam({ home: true })
  }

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

  // ⌃⌥ shortcuts and Shift+R (lib/shortcuts.ts) pressed while the row itself has focus; inside a tab, frame-bridge sends
  // hgm-open.
  useEffect(() => {
    const key = (e: globalThis.KeyboardEvent) => {
      const target = shortcutFor(e)
      if (!target) return
      e.preventDefault()
      if (target === 'home') return teamHome()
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
      if (m?.type === 'hgm-open' && m.home) teamHome() // Shift+R in a tab (components/frame-bridge.tsx)
      else if (m?.type === 'hgm-open') open(m.url)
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

  // The bell's Hear: the AI team tab in front and the report played there (components/agent-orbit.tsx hgm-hear); a frame not
  // loaded yet gets it on load.
  const hearing = useRef('')
  const hearReport = (r: Report) => {
    const id = `${FIXED}ai`
    show(id)
    const f = frames.current[id]
    if (f?.contentWindow && f.getAttribute('src')) f.contentWindow.postMessage({ type: 'hgm-hear', id: r.id } satisfies ToTab, window.location.origin)
    else hearing.current = r.id
  }
  // Only the tab in front speaks and listens; tell every loaded tab where it stands whenever that changes.
  const tell = (id: string) =>
    frames.current[id]?.contentWindow?.postMessage({ type: 'hgm-active', active: id === parse(raw()).active } satisfies ToTab, window.location.origin)
  useEffect(() => {
    for (const id of Object.keys(frames.current)) tell(id)
    const t = [...fixed, ...ordered].find((x) => x.id === saved.active)
    document.title = t ? `${label(t)} · HGM screen` : 'HGM screen'
  })

  const wide = useWide()
  const teamStrip = wide && saved.active !== `${FIXED}ai`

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
    'flex h-8.5 shrink-0 cursor-pointer items-center gap-2 rounded-full px-3.5 text-[13px] font-medium outline-focus-ring [-webkit-app-region:no-drag] focus-visible:outline-2'
  // The open tab inverted: the text colour behind it, the surface colour on it.
  const look = (id: string) =>
    saved.active === id ? 'bg-fg-primary text-[color:var(--color-bg-primary)]' : 'text-tertiary hover:bg-primary_hover hover:text-secondary'
  // Green: this tab finished while he was elsewhere, go read it. It wins over a turn still at work (amber, pulsing).
  const dot = (id: string) =>
    unread.has(id) ? (
      <span aria-label="Finished, reply ready" className="size-2 shrink-0 rounded-full bg-success-solid" />
    ) : busy.has(id) ? (
      <span aria-label="Working" className="size-1.5 shrink-0 rounded-full bg-busy motion-safe:animate-pulse" />
    ) : null

  return (
    <div className="fixed inset-0 bg-page">
      {/* The row's strip runs under the window buttons too; the row itself fills the title bar's free area. */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 border-b border-secondary bg-primary" style={{ height: bar }} />
      <nav
        aria-label="Tabs"
        className="absolute top-0 flex items-center gap-1 overflow-x-auto pl-2 [-webkit-app-region:drag]"
        style={{ left: 'env(titlebar-area-x, 0px)', width: 'env(titlebar-area-width, 100%)', height: bar }}
      >
        <button
          type="button"
          aria-label="Home"
          aria-current={saved.active === HOME ? 'page' : undefined}
          onClick={() => show(HOME)}
          className={cx(tabBase, look(HOME), 'w-8.5 justify-center px-0')}
        >
          <Gem />
        </button>
        {/* AI team moved to the left team nav (AnhTuan's Loom, 2026-11-10); its tab id stays for Hear and the bell */}
        {fixed.filter((f) => f.id !== `${FIXED}ai`).map((f) => (
          <button
            key={f.id}
            type="button"
            aria-current={saved.active === f.id ? 'page' : undefined}
            onClick={() => show(f.id)}
            className={cx(tabBase, look(f.id))}
          >
            <f.Icon aria-hidden="true" className="size-4" />
            {f.name}
            {badges[f.id] > 0 && <span className={countPill}>{badges[f.id]}</span>}
            {dot(f.id)}
          </button>
        ))}
        <span aria-hidden="true" className="mx-1 h-5 w-px shrink-0 bg-border-secondary" />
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
              className={cx(tabBase, look(t.id), 'min-w-8.5 justify-center px-[9px]')}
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
                className="flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-full opacity-60 outline-focus-ring hover:bg-primary_hover hover:opacity-100 focus-visible:outline-2"
              >
                <XClose aria-hidden="true" className="size-3.5" />
              </button>
            </div>
          ),
        )}
        <button
          type="button"
          aria-label="New chat"
          onClick={() => open('/')}
          className="flex size-8.5 shrink-0 cursor-pointer items-center justify-center rounded-full border border-dashed border-primary text-tertiary outline-focus-ring [-webkit-app-region:no-drag] hover:bg-primary_hover hover:text-secondary focus-visible:outline-2"
        >
          <Plus aria-hidden="true" className="size-4" />
        </button>
        {/* Calendar, Google Chat and Asana stay at the right end, over tabs that scroll under them (AnhTuan's Loom,
            2026-10-28: "all 3 icons right up here, sticky over there to the right"); the sidebar no longer lists them. */}
        {/* its own background, the row's surface (and its bottom border), so tabs scrolling under it do not show */}
        <div className="sticky right-0 ml-auto flex h-full shrink-0 items-center gap-1.5 border-b border-secondary bg-primary px-2">
          {/* Home first on the right (AnhTuan's screenshot, 2026-11-10: "need home icon on this row to see my team"): the AI
              team page, where the team is. */}
          <button type="button" aria-label="Home: your team" title="Your team" onClick={teamHome} className={iconButton}>
            <HomeLine aria-hidden="true" className="size-4" />
          </button>
          {/* Pause team before Calendar (AnhTuan's Loom, 2026-11-05): an hour with no turns of their own and no voices;
              while it lasts, Resume and the minutes left */}
          <button
            type="button"
            onClick={() => pauseTeam(!paused)}
            title={paused ? 'Resume ends the pause now' : 'An hour with no turns of their own and no voices'}
            className={cx(pill, paused ? 'text-primary' : 'text-secondary')}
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
          <AccountMenu />
          <Bell onHear={hearReport} />
          {(
            [
              ['/calendar', 'Calendar', Calendar],
              ['/gchat', 'Google Chat', MessageChatCircle],
              ['/asana', 'Asana', CheckCircle],
            ] as const
          ).map(([url, name, Icon]) => (
            <button key={url} type="button" aria-label={name} title={name} onClick={() => open(url)} className={iconButton}>
              <Icon aria-hidden="true" className="size-4" />
            </button>
          ))}
          {/* the moon in light, the sun in dark: what a tap turns it to */}
          <button
            type="button"
            aria-label="Dark mode"
            aria-pressed={!light}
            title={light ? 'Switch to dark mode' : 'Switch to light mode'}
            onClick={flipTheme}
            className={iconButton}
          >
            {light ? <Moon01 aria-hidden="true" className="size-4" /> : <Sun aria-hidden="true" className="size-4" />}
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

      {/* The Web team people above every tab but the AI team page, whose strip shows only the AI team (AnhTuan's Loom,
          2026-11-10: "any page I click should always show this"; 2026-11-26); a tap opens that DM or Emma on the AI team page. */}
      {teamStrip && (
        <div className="absolute inset-x-0 z-10" style={{ top: bar }}>
          <WebTeamStrip onOpen={openTeam} />
        </div>
      )}
      {/* bar is a CSS env() string, so the strip's height joins it in calc(); a plain + made "env(...)0", no height, every
          tab blank (2026-11-10) */}
      <div className="absolute inset-x-0 bottom-0" style={{ top: teamStrip ? `calc(${bar} + ${TEAM_STRIP}px)` : bar }}>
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
                  if (t.id === `${FIXED}ai` && hearing.current) {
                    const id = hearing.current
                    hearing.current = ''
                    // the page wires its listener once it renders; give it a moment after load
                    setTimeout(() => frames.current[t.id]?.contentWindow?.postMessage({ type: 'hgm-hear', id } satisfies ToTab, window.location.origin), 1500)
                  }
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
