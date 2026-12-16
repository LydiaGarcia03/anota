import { useEffect, useState } from 'react'
import { ConfirmDialog } from './components/ConfirmDialog'
import { openSearch } from './components/overlays'
import { PagePicker } from './components/PagePicker'
import { PhotoViewer } from './components/PhotoViewer'
import { SearchDialog } from './components/SearchDialog'
import { Sidebar } from './components/sidebar/Sidebar'
import { Toast } from './components/Toast'
import { TopBar } from './components/TopBar'
import { usePageTree } from './db/hooks'
import { removeUnusedPhotos } from './db/photos'
import { repairIndex } from './db/search'
import { ancestorsOf, isInTrash } from './db/tree'
import { HomeScreen } from './pages/HomeScreen'
import { PageScreen } from './pages/PageScreen'
import { SettingsScreen } from './pages/SettingsScreen'
import { PagesContext } from './pagesContext'
import { addRecent, expandedPages, sidebarHidden } from './prefs'
import { parseRoute, useHash } from './router'

export default function App() {
  const tree = usePageTree()
  const route = parseRoute(useHash())
  const hidden = sidebarHidden.use()
  // On the phone the sidebar opens over the page.
  const [navOpen, setNavOpen] = useState(false)
  const pageId = route.name === 'page' ? route.pageId : undefined
  const page = pageId ? tree?.byId.get(pageId) : undefined

  // The open page is always visible in the tree.
  useEffect(() => {
    if (!tree || !pageId) return
    const ancestors = ancestorsOf(tree, pageId).map((row) => row.id)
    const expanded = expandedPages.get()
    const missing = ancestors.filter((id) => !expanded.includes(id))
    if (missing.length) expandedPages.set([...expanded, ...missing])
  }, [tree, pageId])

  const inTrash = tree && page ? isInTrash(tree, page.id) : false
  const opened = page && !inTrash ? page.id : undefined
  useEffect(() => {
    if (opened) addRecent(opened)
  }, [opened])

  // Ctrl K opens the search from anywhere, also from inside the editor.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        event.stopPropagation()
        openSearch()
      }
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [])

  useEffect(() => {
    // Photos are cleaned up only once every page lists the photos it uses.
    void repairIndex()
      .then(() => removeUnusedPhotos())
      .catch((error: unknown) => console.error('Rebuilding the page index failed', error))
  }, [])

  useEffect(() => {
    const name = route.name === 'settings' ? 'Settings' : page ? page.title || 'Untitled' : ''
    document.title = name ? `${name} · ${__APP__.name}` : __APP__.name
  }, [page, route.name])

  if (!tree) return null

  return (
    <PagesContext.Provider value={tree}>
      <div className={`app${hidden ? ' sidebar-hidden' : ''}${navOpen ? ' nav-open' : ''}`}>
        <Sidebar currentId={pageId} inSettings={route.name === 'settings'} onNavigate={() => setNavOpen(false)} />
        <button type="button" className="nav-scrim" aria-label="Close sidebar" tabIndex={-1} onClick={() => setNavOpen(false)} />
        <main className="main">
          <TopBar pageId={page ? pageId : undefined} screen={route.name === 'settings' ? 'Settings' : undefined} onOpenNav={() => setNavOpen(true)} />
          {/* Only a page in the index opens: an unknown id never creates an empty page. */}
          {route.name === 'settings' ? (
            <SettingsScreen />
          ) : route.name === 'page' && page ? (
            <PageScreen key={route.pageId} pageId={route.pageId} blockId={route.blockId} inTrash={inTrash} />
          ) : (
            <HomeScreen notFound={route.name === 'page'} />
          )}
        </main>
      </div>
      <PagePicker />
      <SearchDialog />
      <ConfirmDialog />
      <PhotoViewer />
      <Toast />
    </PagesContext.Provider>
  )
}
