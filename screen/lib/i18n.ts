'use client'

import { useCallback, useSyncExternalStore } from 'react'
import { LANG_KEY, type Lang } from '@/lib/frame'
import { uiLabel } from './i18n-text.mjs'

export * from '@/lib/i18n-text.mjs'
export type { Lang }

let memory: Lang = 'en'
let channel: BroadcastChannel | null = null
const listeners = new Set<() => void>()

/** Local storage is optional: the current page can still switch when the browser blocks it. */
export function readLang(): Lang {
  try {
    return localStorage.getItem(LANG_KEY) === 'vi' ? 'vi' : 'en'
  } catch {
    return memory
  }
}
function notify(next: Lang) {
  memory = next
  if (typeof document !== 'undefined') document.documentElement.lang = next
  for (const cb of listeners) cb()
}
function storage(e: StorageEvent) {
  if (e.key === LANG_KEY || e.key === null) notify(e.newValue === 'vi' ? 'vi' : 'en')
}
function receive(e: MessageEvent) {
  if (e.data !== 'en' && e.data !== 'vi') return
  // Also supports frames where storage is blocked. Never rebroadcast a received preference.
  memory = e.data
  try { localStorage.setItem(LANG_KEY, e.data) } catch {}
  notify(e.data)
}
function subscribe(cb: () => void) {
  listeners.add(cb)
  if (listeners.size === 1) {
    window.addEventListener('storage', storage)
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(LANG_KEY)
      channel.onmessage = receive
    }
  }
  return () => {
    listeners.delete(cb)
    if (!listeners.size) {
      window.removeEventListener('storage', storage)
      channel?.close()
      channel = null
    }
  }
}
export function setLang(next: Lang) {
  memory = next
  try { localStorage.setItem(LANG_KEY, next) } catch {}
  notify(next)
  channel?.postMessage(next)
}
export function flipLang() { setLang(readLang() === 'vi' ? 'en' : 'vi') }

/** One preference for the shell, nested agent/chat frames, mobile pages and other windows. */
export const useLang = (): Lang => useSyncExternalStore(subscribe, readLang, () => 'en')

/** Inline translations or a shared first-party UI label. Never translates conversation content. */
export function useT() {
  const lang = useLang()
  const t = useCallback((en: string, vi?: string) => lang === 'vi' ? (vi ?? uiLabel(en, lang)) : en, [lang])
  return { lang, t }
}
