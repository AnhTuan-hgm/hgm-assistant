'use client'

import { useEffect } from 'react'
import { fromRow, inTab, toRow } from '@/lib/frame'
import { sendOpenDm } from '@/lib/open-dm'
import { shortcutFor, shortcutUrl } from '@/lib/shortcuts'

/**
 * Inside a tab of the tab row (/tabs), links to the conversation page (a chat, a new chat, a new chat in a group) ask the
 * row to open or switch to that chat's tab instead of replacing this one. In a chat tab, links to Recents or a group's
 * page go to the Home tab, so the chat stays put. Caught on document in the capture phase, before React or react-aria
 * act on the click; links that open elsewhere (target, download, other sites, /api files) are left alone.
 *
 * Outside a tab, the installed app's own window always shows the tab row: Chrome may start it on whatever page it was
 * installed from (AnhTuan's first install opened a chat, 2026-10-16), so any other page moves to /tabs and opens there.
 */
export function FrameBridge() {
  useEffect(() => {
    // ⌃⌥ shortcuts and Shift+R (lib/shortcuts.ts): in a tab the row opens the page; a page on its own goes there. The
    // row itself (/tabs) listens in components/tabs-shell.tsx.
    const key = (e: KeyboardEvent) => {
      const target = shortcutFor(e)
      if (!target) return
      e.preventDefault()
      // Shift+R, his Home: the AI page on its Home view. Kept for it first (lib/open-dm.ts), so it holds where that page
      // loads again instead, a page on its own or the AI page's own chat frame outside the tab row.
      const home = target === 'home'
      if (home) sendOpenDm({ home })
      shortcutUrl(target)
        .then((url) => url && (inTab() ? toRow({ type: 'hgm-open', url, home }) : window.location.assign(url)))
        .catch(() => {})
    }
    if (window.location.pathname !== '/tabs') document.addEventListener('keydown', key, true)
    const unkey = () => document.removeEventListener('keydown', key, true)
    if (!inTab()) {
      const app = ['standalone', 'window-controls-overlay', 'minimal-ui'].some((m) => window.matchMedia(`(display-mode: ${m})`).matches)
      const { pathname, search } = window.location
      if (app && pathname !== '/tabs') window.location.replace(`/tabs?${pathname === '/' ? 'open' : 'home'}=${encodeURIComponent(pathname + search)}`)
      return unkey
    }
    const home = window.name === 'home'
    const click = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as Element | null)?.closest?.('a')
      if (!a || a.target || a.hasAttribute('download')) return
      const url = new URL(a.href, window.location.href)
      if (url.origin !== window.location.origin || url.pathname.startsWith('/api/')) return
      const to = url.pathname + url.search
      // Own tab, like a chat; Google Chat and Asana keep one tab whatever they show; so does a link marked data-own-tab (TEAM).
      if (['/', '/calendar', '/gchat', '/asana'].includes(url.pathname) || a.hasAttribute('data-own-tab'))
        toRow({ type: 'hgm-open', url: ['/gchat', '/asana'].includes(url.pathname) ? url.pathname : to })
      else if (!home) toRow({ type: 'hgm-home', url: to })
      else return // the Home tab moves between Recents and group pages itself
      e.preventDefault()
      e.stopPropagation()
    }
    document.addEventListener('click', click, true)
    // A chat page framed in this one (the AI page's chat or room, the TEAM orbit's) is in front exactly while this tab is,
    // and holds its event stream only then (app/page.tsx): the row's word goes on to it. Another site's frame never gets it.
    const unrow = fromRow((m) => {
      if (m.type !== 'hgm-active') return
      for (let i = 0; i < window.frames.length; i++) window.frames[i].postMessage(m, window.location.origin)
    })
    return () => {
      document.removeEventListener('click', click, true)
      unkey()
      unrow()
    }
  }, [])
  return null
}
