// Hash routing (GitHub Pages has no server rewrites): #/page/<id>, #/page/<id>/block/<blockId>
// and #/settings.

import { useSyncExternalStore } from 'react'

export type Route = { name: 'home' } | { name: 'settings' } | { name: 'page'; pageId: string; blockId?: string }

export const SETTINGS_HREF = '#/settings'

export function parseRoute(hash: string): Route {
  if (hash === SETTINGS_HREF) return { name: 'settings' }
  const match = /^#\/page\/([\w-]+)(?:\/block\/([\w-]+))?$/.exec(hash)
  return match ? { name: 'page', pageId: match[1], blockId: match[2] } : { name: 'home' }
}

export const pageHref = (pageId: string, blockId?: string) =>
  `#/page/${pageId}${blockId ? `/block/${blockId}` : ''}`

/** A full link to a page or block, to copy and paste elsewhere. */
export const pageUrl = (pageId: string, blockId?: string) =>
  `${location.origin}${location.pathname}${pageHref(pageId, blockId)}`

export function openPage(pageId: string, blockId?: string) {
  location.hash = pageHref(pageId, blockId)
}

export function openHome() {
  location.hash = '#/'
}

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

export function useHash(): string {
  return useSyncExternalStore(subscribe, () => location.hash)
}
