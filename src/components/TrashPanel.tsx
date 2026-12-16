import { useMemo, useState } from 'react'
import { matchText, queryWords } from '../db/search'
import { ancestorsOf, trashedPages } from '../db/tree'
import { timeAgo, useNow } from '../format'
import { usePages } from '../pagesContext'
import { pageHref } from '../router'
import { Icon, PageIcon } from './icons/Icon'
import { confirmDeleteForever, restoreFromTrash } from './pageActions'
import { Popover } from './Popover'

/**
 * The trash, opened from the sidebar as in Notion: pages in it, searchable, each with
 * Restore and Delete forever. Pages stay until deleted by hand (never on a timer).
 */
export function TrashPanel({ anchor, onClose }: { anchor: HTMLElement; onClose: () => void }) {
  const tree = usePages()
  const now = useNow()
  const [query, setQuery] = useState('')

  const pages = useMemo(() => {
    const words = queryWords(query)
    return trashedPages(tree).filter((page) => !words.length || matchText(page.title || 'Untitled', words))
  }, [tree, query])
  const total = trashedPages(tree).length

  return (
    <Popover anchor={anchor} onClose={onClose} label="Trash" className="trash-panel">
      <div className="trash-search">
        <Icon name="search" />
        <input placeholder="Search pages in Trash" aria-label="Search pages in Trash" value={query} onChange={(event) => setQuery(event.target.value)} />
      </div>
      <ul className="trash-list">
        {pages.map((page) => {
          const title = page.title || 'Untitled'
          const path = ancestorsOf(tree, page.id)
            .map((row) => row.title || 'Untitled')
            .join(' / ')
          return (
            <li key={page.id} className="trash-row">
              <a className="trash-link" href={pageHref(page.id)} draggable={false} onClick={onClose}>
                <PageIcon icon={page.icon} size={18} />
                <span className="trash-text">
                  <span className="trash-title">{title}</span>
                  <span className="trash-path">
                    {path ? `${path} · ` : ''}deleted {timeAgo(page.trashedAt, now)}
                  </span>
                </span>
              </a>
              <button type="button" className="icon-button" aria-label={`Restore ${title}`} title="Restore" onClick={() => void restoreFromTrash(page.id)}>
                <Icon name="restore" />
              </button>
              <button type="button" className="icon-button" aria-label={`Delete ${title} forever`} title="Delete forever" onClick={() => confirmDeleteForever(page.id, page.title)}>
                <Icon name="trash" />
              </button>
            </li>
          )
        })}
      </ul>
      {pages.length === 0 && <p className="trash-empty">{total ? 'No pages found' : 'Trash is empty'}</p>}
    </Popover>
  )
}
