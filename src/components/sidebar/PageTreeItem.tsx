import { useState, type DragEvent, type MouseEvent } from 'react'
import type { PageRow } from '../../db/database'
import { movePage, renamePage, setFavorite, setPageIcon } from '../../db/pages'
import { usePages } from '../../pagesContext'
import { expandedPages, setExpanded } from '../../prefs'
import { pageHref } from '../../router'
import { Icon, PageIcon } from '../icons/Icon'
import { IconPicker } from '../IconPicker'
import { addPage, choosePageParent, copyPageLink, exportPageMarkdown, moveToTrash } from '../pageActions'
import { Menu } from '../Popover'
import { currentDrag, dropPlacement, dropZone, endDrag, startDrag, type DropZone } from './treeDrag'

interface PageTreeItemProps {
  page: PageRow
  depth: number
  currentId?: string
}

/** One page in the sidebar tree, with its children when expanded. */
export function PageTreeItem({ page, depth, currentId }: PageTreeItemProps) {
  const tree = usePages()
  const expanded = expandedPages.use().includes(page.id)
  // A database's pages are its rows: they show in the database, not in the tree.
  const children = page.kind === 'database' ? [] : (tree.childrenOf.get(page.id) ?? [])
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | { x: number; y: number }>()
  const [iconAnchor, setIconAnchor] = useState<HTMLElement>()
  const [renaming, setRenaming] = useState(false)
  const [drop, setDrop] = useState<DropZone>()
  const title = page.title || 'Untitled'

  const openMenu = (event: MouseEvent<HTMLElement>, atPointer: boolean) => {
    event.preventDefault()
    setMenuAnchor(atPointer ? { x: event.clientX, y: event.clientY } : event.currentTarget)
  }

  const onDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!currentDrag() || currentDrag() === page.id) return
    const zone = dropZone(event)
    if (!dropPlacement(tree, page.id, zone)) return setDrop(undefined)
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    setDrop(zone)
  }

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    const placement = dropPlacement(tree, page.id, dropZone(event))
    setDrop(undefined)
    const dragged = currentDrag()
    endDrag()
    if (!placement || !dragged) return
    void movePage(dragged, placement)
    if (placement.parentId) setExpanded(placement.parentId, true)
  }

  return (
    <li role="treeitem" aria-expanded={children.length ? expanded : undefined} aria-selected={page.id === currentId}>
      <div
        className={`tree-row${page.id === currentId ? ' is-current' : ''}${drop ? ` drop-${drop}` : ''}`}
        style={{ paddingLeft: 8 + depth * 16 }}
        data-page-row={page.id}
        draggable={!renaming}
        onDragStart={(event) => {
          startDrag(page.id)
          event.dataTransfer.effectAllowed = 'move'
          event.dataTransfer.setData('text/plain', title)
        }}
        onDragEnd={endDrag}
        onDragOver={onDragOver}
        onDragLeave={() => setDrop(undefined)}
        onDrop={onDrop}
        onContextMenu={(event) => openMenu(event, true)}
      >
        {children.length > 0 ? (
          <button
            type="button"
            className="tree-toggle"
            aria-label={expanded ? `Collapse ${title}` : `Expand ${title}`}
            onClick={() => setExpanded(page.id, !expanded)}
          >
            <Icon name="chevron" size={14} className={expanded ? 'is-open' : undefined} />
          </button>
        ) : (
          <span className="tree-toggle-space" />
        )}
        {renaming ? (
          <span className="tree-link">
            <PageIcon icon={page.icon} />
            <input
              className="tree-rename"
              aria-label="Page title"
              defaultValue={page.title}
              autoFocus
              onFocus={(event) => event.currentTarget.select()}
              onBlur={(event) => {
                setRenaming(false)
                if (event.currentTarget.value !== page.title) void renamePage(page.id, event.currentTarget.value.trim())
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur()
                if (event.key === 'Escape') {
                  event.currentTarget.value = page.title
                  event.currentTarget.blur()
                }
              }}
            />
          </span>
        ) : (
          <a className="tree-link" href={pageHref(page.id)} draggable={false} aria-current={page.id === currentId ? 'page' : undefined}>
            <PageIcon icon={page.icon} />
            <span className={page.title ? 'tree-title' : 'tree-title is-untitled'}>{title}</span>
          </a>
        )}
        <span className="tree-actions">
          <button type="button" className="icon-button" aria-label={`More actions for ${title}`} title="Rename, move and more" onClick={(event) => openMenu(event, false)}>
            <Icon name="more" />
          </button>
          <button type="button" className="icon-button" aria-label={`Add a page inside ${title}`} title="Add a page inside" onClick={() => void addPage(page.id)}>
            <Icon name="plus" />
          </button>
        </span>
      </div>

      {menuAnchor && (
        <Menu
          anchor={menuAnchor}
          label={`Actions for ${title}`}
          onClose={() => setMenuAnchor(undefined)}
          actions={[
            { label: 'Rename', icon: <Icon name="rename" />, onSelect: () => setRenaming(true) },
            {
              label: page.icon ? 'Change icon' : 'Add icon',
              icon: <Icon name="smile" />,
              // The picker opens next to the row (the menu is gone by then).
              onSelect: () => setIconAnchor(document.querySelector<HTMLElement>(`[data-page-row="${page.id}"]`) ?? undefined),
            },
            {
              label: page.favorite ? 'Remove from favorites' : 'Add to favorites',
              icon: <Icon name="star" />,
              onSelect: () => void setFavorite(page.id, !page.favorite),
            },
            { label: 'Add page inside', icon: <Icon name="plus" />, onSelect: () => void addPage(page.id) },
            { label: 'Copy link', icon: <Icon name="link" />, onSelect: () => void copyPageLink(page.id) },
            { label: 'Move to', icon: <Icon name="arrowRight" />, onSelect: () => choosePageParent(tree, page.id) },
            { label: 'Export as Markdown', icon: <Icon name="download" />, onSelect: () => void exportPageMarkdown(page.id) },
            { label: 'Move to Trash', icon: <Icon name="trash" />, onSelect: () => void moveToTrash(page.id) },
          ]}
        />
      )}
      {iconAnchor && (
        <IconPicker anchor={iconAnchor} icon={page.icon} onChange={(icon) => void setPageIcon(page.id, icon)} onClose={() => setIconAnchor(undefined)} />
      )}

      {expanded && children.length > 0 && (
        <ul role="group">
          {children.map((child) => (
            <PageTreeItem key={child.id} page={child} depth={depth + 1} currentId={currentId} />
          ))}
        </ul>
      )}
    </li>
  )
}
