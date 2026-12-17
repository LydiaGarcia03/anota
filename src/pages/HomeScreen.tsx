import { useEffect, useState } from 'react'
import { Icon, PageIcon } from '../components/icons/Icon'
import { OfflineBadge } from '../components/OfflineBadge'
import { addPage } from '../components/pageActions'
import { PageList } from '../components/sidebar/PageList'
import { PageTreeItem } from '../components/sidebar/PageTreeItem'
import { useShortcuts } from '../components/sidebar/shortcuts'
import { SyncStatusLine } from '../components/SyncStatusLine'
import { TrashPanel } from '../components/TrashPanel'
import { usePages } from '../pagesContext'
import { pageHref, SETTINGS_HREF } from '../router'

const RECENT_CARDS = 8

/**
 * Shown with no page open. On the computer: a welcome next to the sidebar. On the phone,
 * which has no sidebar, it is the home (docs/mock/10-phone-home.png): recents and the tree.
 */
export function HomeScreen({ notFound }: { notFound?: boolean }) {
  // A page created a moment ago may not be in the index yet: wait before saying it's missing.
  const [waiting, setWaiting] = useState(notFound)
  useEffect(() => {
    if (!notFound) return
    const timer = setTimeout(() => setWaiting(false), 600)
    return () => clearTimeout(timer)
  }, [notFound])
  if (notFound && waiting) return null

  return (
    <>
      <div className={notFound ? 'home' : 'home only-wide'}>
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="72" height="72" />
        <h1>{notFound ? 'Page not found' : __APP__.name}</h1>
        <p>{notFound ? 'This page isn’t on this device.' : 'Pick a page in the sidebar, or start a new one.'}</p>
        <button type="button" className="primary-button" onClick={() => void addPage()}>
          <Icon name="plus" />
          New page
        </button>
      </div>
      {!notFound && <PhoneHome />}
    </>
  )
}

function PhoneHome() {
  const tree = usePages()
  const { recents, favorites } = useShortcuts(RECENT_CARDS)
  const [trashAnchor, setTrashAnchor] = useState<HTMLElement>()
  const topLevel = tree.childrenOf.get('') ?? []

  return (
    <div className="phone-home only-narrow">
      <header className="phone-home-head">
        <img src={`${import.meta.env.BASE_URL}favicon.svg`} alt="" width="36" height="36" />
        <h1>{__APP__.name}</h1>
        <OfflineBadge />
      </header>

      {recents.length > 0 && (
        <section aria-labelledby="home-recents">
          <h2 id="home-recents" className="phone-home-title">
            Recents
          </h2>
          <ul className="recent-cards">
            {recents.map((page) => (
              <li key={page.id}>
                <a className="recent-card" href={pageHref(page.id)} draggable={false}>
                  <PageIcon icon={page.icon} size={26} />
                  <span className={page.title ? 'recent-card-title' : 'recent-card-title is-untitled'}>{page.title || 'Untitled'}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="phone-home-tree">
        <PageList title="Favorites" pages={favorites} />
        <nav className="sidebar-section" aria-labelledby="home-pages">
          <div className="sidebar-section-title">
            <span id="home-pages">Pages</span>
            <button type="button" className="icon-button" aria-label="Add a page" onClick={() => void addPage()}>
              <Icon name="plus" size={16} />
            </button>
          </div>
          {topLevel.length > 0 ? (
            <ul className="tree" role="tree" aria-labelledby="home-pages">
              {topLevel.map((page) => (
                <PageTreeItem key={page.id} page={page} depth={0} />
              ))}
            </ul>
          ) : (
            <button type="button" className="tree-empty" onClick={() => void addPage()}>
              <Icon name="plus" size={16} />
              Add a page
            </button>
          )}
        </nav>
        <button type="button" className="sidebar-item" aria-expanded={!!trashAnchor} onClick={(event) => setTrashAnchor(event.currentTarget)}>
          <Icon name="trash" />
          <span>Trash</span>
        </button>
        <SyncStatusLine settingsHref={SETTINGS_HREF} />
      </div>
      {trashAnchor && <TrashPanel anchor={trashAnchor} onClose={() => setTrashAnchor(undefined)} />}
    </div>
  )
}
