'use client'

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent, type MouseEvent } from 'react'
import { Calendar, Check, CheckCircle, ChevronDown, MessageChatCircle, MessageSquare01, Moon01, Plus, Sun, User01, Users01, XClose } from '@untitledui/icons'
import { Button as AriaButton, Menu, MenuItem, MenuTrigger, Popover, Separator, Text } from 'react-aria-components'
import { item, popover } from '@/components/menu-styles'
import { cx } from '@/lib/cx'
import { THEME_KEY, type ToRow, type ToTab } from '@/lib/frame'
import { groupLabel, isAgents } from '@/components/group-icon'
import { Gem } from '@/components/wordmark'
import { shortcutFor, shortcutUrl } from '@/lib/shortcuts'
import { OPEN_DM_MESSAGE, sendOpenDm } from '@/lib/open-dm'
import { flipLang, useT } from '@/lib/i18n'
import { useLibrary } from '@/lib/use-library'

// The row as the Sorbet spec draws it (AnhTuan, 2026-11-16): 34px pill tabs on a 52px surface row, muted until hovered,
// the open one inverted; on the right 34px round bordered icon buttons.
const iconButton =
  'flex size-8.5 shrink-0 cursor-pointer items-center justify-center rounded-full border border-secondary text-secondary outline-focus-ring [-webkit-app-region:no-drag] hover:bg-primary_hover hover:text-primary focus-visible:outline-2'
// The Claude account menu: a 34px bordered pill with an icon and a label
const pill =
  'flex h-8.5 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-secondary px-3 text-[13px] font-medium outline-focus-ring [-webkit-app-region:no-drag] hover:bg-primary_hover hover:text-primary focus-visible:outline-2'

type ClaudeAccount = { id: string; name: string; keychain: string; ready: boolean; invalid: boolean }
type Accounts = { current: string; accounts: ClaudeAccount[] }
// Read the accounts, or with `init` post his pick; either way the answer is the list as it is now (app/api/agents/account)
const accountCall = (init?: RequestInit): Promise<Accounts | null> =>
  fetch('/api/agents/account', init)
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null)
/**
 * The Claude account the team runs on (AnhTuan in Olivia's chat, 2026-11-24), at the row's right end: every claude the screen
 * starts runs on his pick from its next turn (lib/account.mjs), a code change job still on this Mac's own login. On any
 * account but the first the claude.ai connectors are off, and its line here says so. Read again each time it opens.
 */
function AccountMenu() {
  const { t } = useT()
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
      ? t("This Mac's own login, with every connector.", 'Tài khoản đăng nhập của máy Mac này, dùng được mọi kết nối.')
      : a.invalid
        ? t(`Token not valid: Keychain service ${a.keychain} holds no token from claude setup-token.`, `Token không hợp lệ: mục Keychain ${a.keychain} chưa có token từ claude setup-token.`)
        : !a.ready
          ? t(`Not set up: no token in Keychain service ${a.keychain}.`, `Chưa thiết lập: chưa có token trong mục Keychain ${a.keychain}.`)
          : t(
              `No agent reads or writes Asana, Calendar, Gmail, Drive, Netlify or Supabase as ${a.name}. Code change jobs stay on ${own.name}'s login.`,
              `Agent sẽ không đọc hay ghi Asana, Calendar, Gmail, Drive, Netlify hoặc Supabase dưới tên ${a.name}. Các tác vụ sửa code vẫn chạy trên tài khoản ${own.name}.`,
            )
  return (
    <MenuTrigger onOpenChange={(open) => open && load()}>
      <AriaButton className={cx(pill, now === own ? 'text-secondary' : 'text-primary')}>
        <User01 aria-hidden="true" className="size-4" />
        Claude: {now.name}
        <ChevronDown aria-hidden="true" className="size-3.5" />
      </AriaButton>
      <Popover placement="bottom end" className={cx(popover, 'w-80 max-w-[calc(100vw-2rem)]')}>
        <Menu
          aria-label={t('Claude account the team runs on', 'Tài khoản Claude cả team đang dùng')}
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
 * Google Chat itself (AnhTuan's Loom, 2026-12-02), in place of the screen's /gchat view: a window of its own beside the
 * screen, as chat.google.com answers with X-Frame-Options: SAMEORIGIN (its sign-in page with DENY), so Chrome shows it in
 * no frame of another site. Chrome keeps a new window on the display: with no room right of the screen, it sits at the
 * display's right edge.
 * ponytail: Google's Cross-Origin-Opener-Policy (same-origin-allow-popups) cuts this page's hold on the window and clears
 * its name once Chat loads, so a later tap opens a second window rather than bringing that one forward; only a tap before
 * Chat has loaded finds it by name. No page can do more; the window itself (Dock, ⌘`) brings it back.
 */
const openGoogleChat = () =>
  window.open('https://chat.google.com', 'hgm-gchat', `popup,width=960,height=${window.outerHeight},left=${window.screenX + window.outerWidth},top=${window.screenY}`)

/** Calls back when the page's theme class changes (THEME_KEY; app/layout.tsx sets it before the first paint). */
function watchTheme(changed: () => void) {
  const o = new MutationObserver(changed)
  o.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  return () => o.disconnect()
}

/**
 * The desktop app's tab row (docs/superpowers/specs/2026-10-16-hgm-screen-tabs-design.md): the gem (the AI team), pinned
 * chats, open chats, "+". Each tab is the ordinary app page in its own iframe, so every chat keeps its own session and a hidden one
 * still finishes its reply; only the tab in front speaks (lib/frame.ts). A tab loads the first time it is shown, so
 * reopening the app starts no brains. Installed with window-controls-overlay, the row sits in the title bar.
 */

type Tab = { id: string; url: string; pinned?: boolean }
type Saved = { tabs: Tab[]; active: string; home: string }

const HOME = 'home'
// This device's open tabs. Renamed when the four fixed tabs came (AnhTuan's Loom, 2026-10-28: "why we have so many tabs
// like this?"), so the row starts again from them; a chat or page he opens later still gets a tab of its own.
const KEY = 'hgm-tabs-2'
// The AI team's tab, always there and never closed, shown by the gem (AnhTuan's Loom, 2026-12-02: the gem takes him to his
// team, and the screen opens there instead of Recents). My to-do, Summary, Review and Cloudbeds Template were fixed tabs
// beside it from 2026-10-28 to then, their pages staying at their addresses. A fixed tab's id starts with this.
const FIXED = 'fixed:'
const AI = `${FIXED}ai`
const EVENT = 'hgm-tabs-change'
const EMPTY: Saved = { tabs: [], active: AI, home: '/recents' }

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
    // a fixed tab that left the row is the AI team now
    const active = typeof s.active === 'string' && (s.active === HOME || s.active === AI || tabs.some((t) => t.id === s.active)) ? s.active : AI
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
  const { lang, t } = useT()
  const saved = parse(useSyncExternalStore(subscribe, raw, () => ''))
  const { chats, groups } = useLibrary()
  const frames = useRef<Record<string, HTMLIFrameElement | null>>({})
  // tabs loaded at least once this session: the AI team's from the start, as Home was before
  const [shown, setShown] = useState<Set<string>>(() => new Set([AI]))
  const [unread, setUnread] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState<Set<string>>(new Set()) // tabs whose turn is still open (hgm-busy)
  const [menu, setMenu] = useState<string | null>(null) // the tab whose menu is open
  const menuAt = useRef<HTMLElement | null>(null)

  const ordered = useMemo(() => [...saved.tabs.filter((t) => t.pinned), ...saved.tabs.filter((t) => !t.pinned)], [saved.tabs])
  const ai = groups.find((g) => isAgents(groupLabel(g.name)))
  const fixed = ai ? [{ id: AI, url: `/groups/${ai.id}`, name: t('AI team', 'Đội ngũ AI') }] : []
  /** The fixed tab for a page, when it is one of them. */
  const fixedFor = (url: string) => fixed.find((f) => f.url === new URL(url, 'http://screen').pathname)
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
  const label = (t: Tab) => {
    const f = fixed.find((x) => x.id === t.id)
    if (f) return f.name
    if (t.url.startsWith('/calendar')) return lang === 'vi' ? 'Lịch' : 'Calendar'
    if (t.url.startsWith('/gchat')) return 'Google Chat'
    if (t.url.startsWith('/asana')) return 'Asana'
    if (t.url.startsWith('/todo')) return lang === 'vi' ? 'Việc của anh' : 'My to-do'
    if (t.url.startsWith('/summary')) return lang === 'vi' ? 'Tổng kết' : 'Summary'
    if (t.url.startsWith('/groups/')) return groupLabel(groups.find((g) => t.url === `/groups/${g.id}`)?.name ?? (lang === 'vi' ? 'Nhóm' : 'Group'))
    const chat = chatOf(t.url)
    return chat ? chats.find((c) => c.id === chat)?.title || (lang === 'vi' ? 'Chưa đặt tên' : 'Untitled') : (lang === 'vi' ? 'Chat mới' : 'New chat')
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
    const next = s.active === id ? ((rest[i] ?? rest[i - 1])?.id ?? AI) : s.active
    update(() => ({ ...s, tabs: s.tabs.filter((t) => t.id !== id), active: next }))
    delete frames.current[id]
    setBusy((v) => without(v, id))
    setShown((v) => new Set([...v].filter((x) => x !== id)).add(next))
  }
  const closeOthers = (id: string) => {
    const keep = (t: Tab) => t.pinned || t.id === id
    update((s) => ({ ...s, tabs: s.tabs.filter(keep), active: id }))
    setShown((v) => new Set([...v].filter((x) => x === HOME || x === AI || parse(raw()).tabs.some((t) => t.id === x))))
  }
  const pin = (id: string) => update((s) => ({ ...s, tabs: s.tabs.map((t) => (t.id === id ? { ...t, pinned: !t.pinned } : t)) }))
  // His gem and Shift+R: the AI team tab on its Home view, the open agent or room closed (AnhTuan's Loom, 2026-11-26: on
  // Sophia's and Noah's pages Home left their page in place; the gem since his Loom of 2026-12-02, a house icon at the
  // right end before), handed over through lib/open-dm.ts. Below 64rem an agent's chat takes the AI page's place in that
  // tab (agent-orbit.tsx go), so it goes back to the AI page first.
  const teamHome = () => {
    const w = frames.current[AI]?.contentWindow
    if (ai && w && w.location.pathname !== `/groups/${ai.id}`) w.location.assign(`/groups/${ai.id}`)
    sendOpenDm({ home: true })
    show(AI)
    w?.postMessage({ type: OPEN_DM_MESSAGE }, window.location.origin)
  }

  // Opened as /tabs?open=<chat page> or ?home=<page> (components/frame-bridge.tsx): show that, then the plain address.
  // Else the screen opens on the AI team (AnhTuan's Loom, 2026-12-02: there, not Recents), or the chat whose tab was in
  // front; the AI page itself opens on its Home view unless a reload finds what was open (agent-orbit.tsx greeted). Once
  // per load: a second run (React's dev check) would find the plain address and take ?home= back to the AI team.
  const opening = useRef(true)
  useEffect(() => {
    if (!opening.current) return
    opening.current = false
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
    } else if (!chat) update((s) => (s.active === HOME ? { ...s, active: AI } : s))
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
      else if (m?.type === 'hgm-home' && fixedFor(m.url)) open(m.url) // the AI team page: its fixed tab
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
    'flex h-8.5 shrink-0 cursor-pointer items-center gap-2 rounded-full px-3.5 text-[13px] font-medium outline-focus-ring [-webkit-app-region:no-drag] focus-visible:outline-2'
  // The open tab inverted: the text colour behind it, the surface colour on it.
  const look = (id: string) =>
    saved.active === id ? 'bg-fg-primary text-[color:var(--color-bg-primary)]' : 'text-tertiary hover:bg-primary_hover hover:text-secondary'
  // Green: this tab finished while he was elsewhere, go read it. It wins over a turn still at work (amber, pulsing).
  const dot = (id: string) =>
    unread.has(id) ? (
      <span aria-label={t('Finished, reply ready', 'Đã xong, có phản hồi mới')} className="size-2 shrink-0 rounded-full bg-success-solid" />
    ) : busy.has(id) ? (
      <span aria-label={t('Working', 'Đang xử lý')} className="size-1.5 shrink-0 rounded-full bg-busy motion-safe:animate-pulse" />
    ) : null

  return (
    <div className="fixed inset-0 bg-page">
      {/* The row's strip runs under the window buttons too; the row itself fills the title bar's free area. */}
      <div aria-hidden="true" className="absolute inset-x-0 top-0 border-b border-secondary bg-primary" style={{ height: bar }} />
      <nav
        aria-label={t('Tabs', 'Các thẻ')}
        className="absolute top-0 flex items-center gap-1 overflow-x-auto pl-2 [-webkit-app-region:drag]"
        style={{ left: 'env(titlebar-area-x, 0px)', width: 'env(titlebar-area-width, 100%)', height: bar }}
      >
        {/* Home: the AI team on its Home view, his team, as the house icon at the right end did (AnhTuan's Loom, 2026-12-02);
            Recents, its page before, still shows here when a chat's link goes to it or to a group */}
        <button
          type="button"
          aria-label={t('Home: your team', 'Trang chủ: đội ngũ của anh')}
          title={t('Your team', 'Đội ngũ của anh')}
          aria-current={saved.active === AI ? 'page' : undefined}
          onClick={teamHome}
          className={cx(tabBase, look(AI), 'w-8.5 justify-center px-0')}
        >
          <Gem />
        </button>
        {ordered.map((t) =>
          t.pinned ? (
            <button
              key={t.id}
              type="button"
              title={label(t)}
              aria-label={`${label(t)} (${lang === 'vi' ? 'đã ghim' : 'pinned'})`}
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
                aria-label={`${lang === 'vi' ? 'Đóng' : 'Close'} ${label(t)}`}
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
          aria-label={t('New chat', 'Chat mới')}
          onClick={() => open('/')}
          className="flex size-8.5 shrink-0 cursor-pointer items-center justify-center rounded-full border border-dashed border-primary text-tertiary outline-focus-ring [-webkit-app-region:no-drag] hover:bg-primary_hover hover:text-secondary focus-visible:outline-2"
        >
          <Plus aria-hidden="true" className="size-4" />
        </button>
        {/* Only what he uses stays at the right end, over tabs that scroll under it (AnhTuan's Loom, 2026-12-02: Pause team
            1 hr, the bell and Calendar left it): the Claude account menu, Google Chat itself, Asana, the VN/EN switch and the theme switch. */}
        {/* its own background, the row's surface (and its bottom border), so tabs scrolling under it do not show */}
        <div className="sticky right-0 ml-auto flex h-full shrink-0 items-center gap-1.5 border-b border-secondary bg-primary px-2">
          <AccountMenu />
          <button type="button" aria-label="Google Chat" title={t('Google Chat, in a window of its own', 'Mở Google Chat trong cửa sổ riêng')} onClick={() => openGoogleChat()} className={iconButton}>
            <MessageChatCircle aria-hidden="true" className="size-4" />
          </button>
          <button type="button" aria-label="Asana" title="Asana" onClick={() => open('/asana')} className={iconButton}>
            <CheckCircle aria-hidden="true" className="size-4" />
          </button>
          {/* VN when UI is English (click to switch to Vietnamese); EN when UI is Vietnamese (click to switch to English) */}
          <button
            type="button"
            aria-label={lang === 'vi' ? 'Switch interface to English' : 'Chuyển giao diện sang tiếng Việt'}
            title={lang === 'vi' ? 'Switch to English (EN)' : 'Chuyển sang tiếng Việt (VN)'}
            onClick={flipLang}
            className={cx(iconButton, 'text-xs font-semibold')}
          >
            {lang === 'vi' ? 'EN' : 'VN'}
          </button>
          {/* the moon in light, the sun in dark: what a tap turns it to */}
          <button
            type="button"
            aria-label={t('Dark mode', 'Chế độ tối')}
            aria-pressed={!light}
            title={light ? t('Switch to dark mode', 'Chuyển sang chế độ tối') : t('Switch to light mode', 'Chuyển sang chế độ sáng')}
            onClick={flipTheme}
            className={iconButton}
          >
            {light ? <Moon01 aria-hidden="true" className="size-4" /> : <Sun aria-hidden="true" className="size-4" />}
          </button>
        </div>
      </nav>

      <Popover triggerRef={menuAt} isOpen={menu !== null} onOpenChange={(o) => !o && setMenu(null)} placement="bottom start" className={popover}>
        <Menu
          aria-label={t('Tab', 'Thẻ')}
          className="outline-hidden"
          onAction={(key) => {
            if (!menuTab) return
            if (key === 'pin') pin(menuTab.id)
            else if (key === 'close') close(menuTab.id)
            else if (key === 'others') closeOthers(menuTab.id)
          }}
        >
          <MenuItem id="pin" className={item}>
            {menuTab?.pinned ? t('Unpin', 'Bỏ ghim') : t('Pin', 'Ghim')}
          </MenuItem>
          <Separator className="my-1 h-px bg-border-secondary" />
          <MenuItem id="close" className={item}>
            {t('Close tab', 'Đóng thẻ')}
          </MenuItem>
          <MenuItem id="others" className={item}>
            {t('Close other tabs', 'Đóng các thẻ khác')}
          </MenuItem>
        </Menu>
      </Popover>

      {/* Each tab's page starts right under the row: the Web team strip that sat above every tab but the AI team page
          went (AnhTuan in Olivia's chat, 2026-12-01: "remove this on any screen on top"). */}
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
                title={t.id === HOME ? (lang === 'vi' ? 'Trang chủ' : 'Home') : label(t)}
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
