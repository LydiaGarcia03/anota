// Device preferences, kept in localStorage under `anota.*` and never synced.

import { useSyncExternalStore } from 'react'

function read<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key)
    return value === null ? fallback : (JSON.parse(value) as T)
  } catch {
    return fallback
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage blocked or full: the preference lasts until the page is closed.
  }
}

/** A small preference stored as JSON, shared by every component that reads it. */
export function createPref<T>(key: string, fallback: T) {
  let value = read(key, fallback)
  const listeners = new Set<() => void>()
  const subscribe = (onChange: () => void) => {
    listeners.add(onChange)
    return () => listeners.delete(onChange)
  }
  window.addEventListener('storage', (event) => {
    if (event.key !== key) return
    value = read(key, fallback)
    listeners.forEach((listener) => listener())
  })
  return {
    get: () => value,
    set(next: T) {
      value = next
      write(key, next)
      listeners.forEach((listener) => listener())
    },
    use: () => useSyncExternalStore(subscribe, () => value),
  }
}

/** Pages expanded in the sidebar tree. */
export const expandedPages = createPref<string[]>('anota.expanded', [])

export function setExpanded(pageId: string, expanded: boolean) {
  const list = expandedPages.get().filter((id) => id !== pageId)
  expandedPages.set(expanded ? [...list, pageId] : list)
}

/** Pages opened on this device, the last one first. */
export const recentPages = createPref<string[]>('anota.recents', [])
const MAX_RECENTS = 20

export function addRecent(pageId: string) {
  const list = recentPages.get()
  if (list[0] === pageId) return
  recentPages.set([pageId, ...list.filter((id) => id !== pageId)].slice(0, MAX_RECENTS))
}

/** The view last open in each database on this device (database id → view id). */
export const openViews = createPref<Record<string, string>>('anota.openViews', {})

export const sidebarHidden =createPref<boolean>('anota.sidebarHidden', false)

/** Toggle blocks left open on this device (ids). Closed is the default and isn't stored. */
export const openToggles = createPref<string[]>('anota.openToggles', [])
