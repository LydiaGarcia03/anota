import type { PageRow } from '../../db/database'
import { pageHref } from '../../router'
import { PageIcon } from '../icons/Icon'

/**
 * A short list of pages in the sidebar (Recents, Favorites). Hidden when empty. Only the tree
 * marks the open page (docs/mock/01-page-toggles.png).
 */
export function PageList({ title, pages }: { title: string; pages: PageRow[] }) {
  if (!pages.length) return null
  const id = `sidebar-${title.toLowerCase()}`
  return (
    <nav className="sidebar-section" aria-labelledby={id}>
      <div className="sidebar-section-title">
        <span id={id}>{title}</span>
      </div>
      <ul className="tree">
        {pages.map((page) => (
          <li key={page.id}>
            <div className="tree-row" style={{ paddingLeft: 8 }}>
              {/* Not draggable: dropped in a page, it would become a plain text link. */}
              <a className="tree-link" href={pageHref(page.id)} draggable={false}>
                <PageIcon icon={page.icon} />
                <span className={page.title ? 'tree-title' : 'tree-title is-untitled'}>{page.title || 'Untitled'}</span>
              </a>
            </div>
          </li>
        ))}
      </ul>
    </nav>
  )
}
