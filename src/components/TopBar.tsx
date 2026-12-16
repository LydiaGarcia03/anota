import { Fragment } from 'react'
import { setFavorite } from '../db/pages'
import { ancestorsOf } from '../db/tree'
import { timeAgo, useNow } from '../format'
import { usePages } from '../pagesContext'
import { sidebarHidden } from '../prefs'
import { pageHref, pageUrl } from '../router'
import { setTheme, useIsDark } from '../theme'
import { Icon, PageIcon } from './icons/Icon'
import { showToast } from './overlays'

interface TopBarProps {
  pageId?: string
  /** Opens the sidebar over the page on the phone. */
  onOpenNav: () => void
}

/** Breadcrumb, when the page was edited, and page actions (docs/mock/01-page-toggles.png). */
export function TopBar({ pageId, onOpenNav }: TopBarProps) {
  const tree = usePages()
  const hidden = sidebarHidden.use()
  const isDark = useIsDark()
  const now = useNow()
  const page = pageId ? tree.byId.get(pageId) : undefined
  const trail = page ? [...ancestorsOf(tree, page.id), page] : []

  const copyLink = async () => {
    if (!pageId) return
    try {
      await navigator.clipboard.writeText(pageUrl(pageId))
      showToast('Link copied')
    } catch {
      showToast('Could not copy the link')
    }
  }

  return (
    <header className="topbar">
      <button type="button" className={hidden ? 'icon-button' : 'icon-button only-phone'} aria-label="Show sidebar" title="Show sidebar" onClick={() => (window.matchMedia('(max-width: 599px)').matches ? onOpenNav() : sidebarHidden.set(false))}>
        <Icon name="sidebar" />
      </button>
      <nav className="breadcrumb" aria-label="Breadcrumb">
        {trail.map((row, index) => (
          <Fragment key={row.id}>
            {index > 0 && <span className="breadcrumb-separator">/</span>}
            <a className="breadcrumb-item" href={pageHref(row.id)} aria-current={row.id === pageId ? 'page' : undefined}>
              <PageIcon icon={row.icon} size={14} />
              <span>{row.title || 'Untitled'}</span>
            </a>
          </Fragment>
        ))}
      </nav>
      {page && <span className="topbar-edited">Edited {timeAgo(page.updatedAt, now)}</span>}
      <button type="button" className="icon-button" aria-label={isDark ? 'Use light theme' : 'Use dark theme'} title={isDark ? 'Light theme' : 'Dark theme'} onClick={() => setTheme(isDark ? 'light' : 'dark')}>
        <Icon name={isDark ? 'sun' : 'moon'} />
      </button>
      {page && (
        <button type="button" className="icon-button" aria-label="Copy link to page" title="Copy link" onClick={() => void copyLink()}>
          <Icon name="link" />
        </button>
      )}
      {page && (
        <button
          type="button"
          className={page.favorite ? 'icon-button is-favorite' : 'icon-button'}
          aria-label="Favorite"
          aria-pressed={page.favorite}
          title={page.favorite ? 'Remove from favorites' : 'Add to favorites'}
          onClick={() => void setFavorite(page.id, !page.favorite)}
        >
          <Icon name="star" />
        </button>
      )}
    </header>
  )
}
