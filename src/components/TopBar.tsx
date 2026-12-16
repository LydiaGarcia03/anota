import { Fragment, useState } from 'react'
import { setFavorite } from '../db/pages'
import { ancestorsOf, isInTrash } from '../db/tree'
import { timeAgo, useNow } from '../format'
import { usePages } from '../pagesContext'
import { sidebarHidden } from '../prefs'
import { pageHref } from '../router'
import { setTheme, useIsDark } from '../theme'
import { Icon, PageIcon } from './icons/Icon'
import { choosePageParent, copyPageLink, exportPageMarkdown, moveToTrash } from './pageActions'
import { Menu } from './Popover'

interface TopBarProps {
  pageId?: string
  /** A screen that isn't a page, e.g. "Settings", shown as the breadcrumb. */
  screen?: 'Settings'
  /** Opens the sidebar over the page on the phone. */
  onOpenNav: () => void
}

/** Breadcrumb, when the page was edited, and page actions (docs/mock/01-page-toggles.png). */
export function TopBar({ pageId, screen, onOpenNav }: TopBarProps) {
  const tree = usePages()
  const hidden = sidebarHidden.use()
  const isDark = useIsDark()
  const now = useNow()
  const page = pageId ? tree.byId.get(pageId) : undefined
  const trail = page ? [...ancestorsOf(tree, page.id), page] : []

  const [menuAnchor, setMenuAnchor] = useState<HTMLElement>()
  const inTrash = page ? isInTrash(tree, page.id) : false

  return (
    <header className="topbar">
      <button type="button" className={hidden ? 'icon-button' : 'icon-button only-phone'} aria-label="Show sidebar" title="Show sidebar" onClick={() => (window.matchMedia('(max-width: 599px)').matches ? onOpenNav() : sidebarHidden.set(false))}>
        <Icon name="sidebar" />
      </button>
      <nav className="breadcrumb" aria-label="Breadcrumb">
        {screen && (
          <span className="breadcrumb-item" aria-current="page">
            <Icon name="settings" size={14} />
            <span>{screen}</span>
          </span>
        )}
        {trail.map((row, index) => (
          <Fragment key={row.id}>
            {index > 0 && <span className="breadcrumb-separator">/</span>}
            <a className="breadcrumb-item" href={pageHref(row.id)} draggable={false} aria-current={row.id === pageId ? 'page' : undefined}>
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
        <button type="button" className="icon-button" aria-label="Copy link to page" title="Copy link" onClick={() => void copyPageLink(page.id)}>
          <Icon name="link" />
        </button>
      )}
      {page && !inTrash && (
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
      {page && !inTrash && (
        <button type="button" className="icon-button" aria-label="More actions for this page" title="Move, delete and more" onClick={(event) => setMenuAnchor(event.currentTarget)}>
          <Icon name="more" />
        </button>
      )}
      {page && menuAnchor && (
        <Menu
          anchor={menuAnchor}
          label="Page actions"
          onClose={() => setMenuAnchor(undefined)}
          actions={[
            { label: 'Copy link', icon: <Icon name="link" />, onSelect: () => void copyPageLink(page.id) },
            { label: 'Move to', icon: <Icon name="arrowRight" />, onSelect: () => choosePageParent(tree, page.id) },
            { label: 'Export as Markdown', icon: <Icon name="download" />, onSelect: () => void exportPageMarkdown(page.id) },
            { label: 'Move to Trash', icon: <Icon name="trash" />, onSelect: () => void moveToTrash(page.id) },
          ]}
        />
      )}
    </header>
  )
}
