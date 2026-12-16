import { usePages } from '../../pagesContext'
import { sidebarHidden } from '../../prefs'
import { Icon } from '../icons/Icon'
import { openSearch } from '../overlays'
import { addPage } from '../pageActions'
import { PageTreeItem } from './PageTreeItem'

/** The sidebar (docs/mock/01-page-toggles.png). Recents and favorites come next in Phase 2. */
export function Sidebar({ currentId, onNavigate }: { currentId?: string; onNavigate: () => void }) {
  const tree = usePages()
  const topLevel = tree.childrenOf.get('') ?? []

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
    </aside>
  )
}
