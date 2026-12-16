import { useMemo, useState } from 'react'
import { shownPages } from '../../db/tree'
import { usePages } from '../../pagesContext'
import { recentPages, sidebarHidden } from '../../prefs'
import { SETTINGS_HREF } from '../../router'
import { Icon } from '../icons/Icon'
import { openSearch } from '../overlays'
import { addPage } from '../pageActions'
import { TrashPanel } from '../TrashPanel'
import { PageList } from './PageList'
import { PageTreeItem } from './PageTreeItem'

const RECENTS_SHOWN = 3

/** The sidebar (docs/mock/01-page-toggles.png). */
export function Sidebar({ currentId, inSettings, onNavigate }: { currentId?: string; inSettings: boolean; onNavigate: () => void }) {
  const tree = usePages()
  const recentIds = recentPages.use()
  const [trashAnchor, setTrashAnchor] = useState<HTMLElement>()
  const topLevel = tree.childrenOf.get('') ?? []
  const { recents, favorites } = useMemo(() => {
    const shown = new Map(shownPages(tree).map((page) => [page.id, page]))
    return {
      recents: recentIds.flatMap((id) => shown.get(id) ?? []).slice(0, RECENTS_SHOWN),
      favorites: [...shown.values()].filter((page) => page.favorite).sort((a, b) => a.title.localeCompare(b.title)),
    }
  }, [tree, recentIds])

  return (
    <aside className="sidebar" aria-label="Sidebar" onClick={(event) => (event.target as Element).closest('a') && onNavigate()}>
      <div className="sidebar-head">
        <a className="brand" href="#/">
          <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="24" height="24" />
          <span>{__APP__.name}</span>
        </a>
        <button type="button" className="icon-button" aria-label="New page" title="New page" onClick={() => void addPage()}>
          <Icon name="newPage" />
        </button>
        <button type="button" className="icon-button" aria-label="Hide sidebar" title="Hide sidebar" onClick={() => sidebarHidden.set(true)}>
          <Icon name="sidebar" />
        </button>
      </div>

      <button type="button" className="sidebar-search" onClick={openSearch}>
        <Icon name="search" />
        <span>Search</span>
        <kbd>Ctrl K</kbd>
      </button>

      <PageList title="Recents" pages={recents} />
      <PageList title="Favorites" pages={favorites} />

      <nav className="sidebar-section" aria-labelledby="sidebar-pages">
        <div className="sidebar-section-title">
          <span id="sidebar-pages">Pages</span>
          <button type="button" className="icon-button" aria-label="Add a page" title="Add a page" onClick={() => void addPage()}>
            <Icon name="plus" size={14} />
          </button>
        </div>
        {topLevel.length > 0 ? (
          <ul className="tree" role="tree" aria-labelledby="sidebar-pages">
            {topLevel.map((page) => (
              <PageTreeItem key={page.id} page={page} depth={0} currentId={currentId} />
            ))}
          </ul>
        ) : (
          <button type="button" className="tree-empty" onClick={() => void addPage()}>
            <Icon name="plus" size={14} />
            Add a page
          </button>
        )}
      </nav>

      <div className="sidebar-footer">
        <button type="button" className="sidebar-item" aria-expanded={!!trashAnchor} onClick={(event) => setTrashAnchor(event.currentTarget)}>
          <Icon name="trash" />
          <span>Trash</span>
        </button>
        <a className={inSettings ? 'sidebar-item is-current' : 'sidebar-item'} href={SETTINGS_HREF} draggable={false} aria-current={inSettings ? 'page' : undefined}>
          <Icon name="settings" />
          <span>Settings</span>
        </a>
      </div>
      {trashAnchor && <TrashPanel anchor={trashAnchor} onClose={() => setTrashAnchor(undefined)} />}
    </aside>
  )
}
