import { useState, type DragEvent } from 'react'
import { Icon, PageIcon } from '../components/icons/Icon'
import type { PageRow } from '../db/database'
import { setRowValue, updateView } from '../db/databases'
import { TITLE_ID, type Property } from '../db/dbModel'
import { movePage } from '../db/pages'
import { openPage } from '../router'
import { CellView } from './cells'
import { isEmptyValue, rawValue } from './format'
import { GroupHeader } from './GroupHeader'
import { groupRows, valueForGroup } from './query'
import { RowMenu } from './RowMenu'
import type { ViewProps } from './viewProps'

/** A row as a card: its title, then the shown properties that have a value. */
export function RowCard({ row, properties, editingTitle, onTitleDone, onContextMenu, dragProps }: {
  row: PageRow
  properties: Property[]
  editingTitle?: boolean
  onTitleDone?: (title: string | undefined) => void
  onContextMenu?: (at: { x: number; y: number }) => void
  dragProps?: Record<string, unknown>
}) {
  const shown = properties.filter((p) => p.id !== TITLE_ID && p.type !== 'checkbox' && !isEmptyValue(rawValue(p, row)))
  return (
    <div
      className="db-card"
      {...dragProps}
      onContextMenu={(event) => {
        if (!onContextMenu) return
        event.preventDefault()
        onContextMenu({ x: event.clientX, y: event.clientY })
      }}
    >
      {editingTitle ? (
        <input
          className="db-card-title-input"
          aria-label="Title"
          placeholder="Type a name…"
          autoFocus
          onBlur={(event) => onTitleDone?.(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur()
            if (event.key === 'Escape') onTitleDone?.(undefined)
          }}
        />
      ) : (
        <button type="button" className="db-card-open" onClick={() => openPage(row.id)}>
          <span className="db-card-title">
            {row.icon && <PageIcon icon={row.icon} />}
            <span className={row.title ? undefined : 'is-untitled'}>{row.title || 'Untitled'}</span>
          </span>
          {shown.length > 0 && (
            <span className="db-card-props">
              {shown.map((property) => (
                <CellView key={property.id} property={property} row={row} />
              ))}
            </span>
          )}
        </button>
      )}
    </div>
  )
}

/** A database as a board (docs/mock/06-database-board.png): one column per option. */
export function BoardView({ databaseId, database, view, properties, rows, editable, onNewRow }: ViewProps) {
  const groupBy = view.groupBy ? properties.find((p) => p.id === view.groupBy) : undefined
  const [menu, setMenu] = useState<{ row: PageRow; at: { x: number; y: number } }>()
  const [newId, setNewId] = useState<string>()
  const [drag, setDrag] = useState<{ rowId: string; from: string; overGroup?: string; before?: string }>()
  const shown = properties.filter((p) => !view.hidden?.includes(p.id) && p.id !== groupBy?.id)

  if (!groupBy) return <p className="db-empty">Choose a select or status property to group this board by: open the view’s settings with a click on its tab.</p>

  const groups = groupRows(groupBy, rows).filter((g) => !(view.collapsed ?? []).includes(g.key))
  // The "No …" group shows only when it has rows, as in Notion.
  const visible = groups.filter((g) => g.key || g.rows.length)

  const drop = async (event: DragEvent, groupKey: string) => {
    event.preventDefault()
    const current = drag
    setDrag(undefined)
    if (!current) return
    const row = rows.find((r) => r.id === current.rowId)
    if (!row) return
    if (current.from !== groupKey) await setRowValue(row.id, groupBy.id, valueForGroup(groupBy, row, current.from, groupKey))
    // The order changes only while the view has no sort (a sort decides it).
    if (!view.sorts?.length && current.before !== row.id) await movePage(row.id, { parentId: databaseId, before: current.before })
  }

  return (
    <div className="db-board">
      {visible.map((group) => (
        <section
          key={group.key}
          className={`db-column${drag?.overGroup === group.key ? ' is-drop' : ''}`}
          aria-label={group.label}
          onDragOver={(event) => {
            if (!drag) return
            event.preventDefault()
            if (drag.overGroup !== group.key) setDrag({ ...drag, overGroup: group.key, before: undefined })
          }}
          onDrop={(event) => void drop(event, group.key)}
        >
          <div className="db-column-head">
            <GroupHeader group={group} />
            {editable && group.key && (
              <button
                type="button"
                className="icon-button db-column-hide"
                aria-label={`Hide ${group.label}`}
                title="Hide group"
                onClick={() => updateView(database, view.id, { collapsed: [...(view.collapsed ?? []), group.key] })}
              >
                <Icon name="eyeOff" size={14} />
              </button>
            )}
          </div>
          {group.rows.map((row) => (
            <RowCard
              key={row.id}
              row={row}
              properties={shown}
              editingTitle={row.id === newId}
              onTitleDone={(title) => {
                setNewId(undefined)
                if (title?.trim()) void setRowValue(row.id, TITLE_ID, title.trim())
              }}
              onContextMenu={editable ? (at) => setMenu({ row, at }) : undefined}
              dragProps={
                editable
                  ? {
                      draggable: true,
                      onDragStart: (event: DragEvent) => {
                        event.dataTransfer.effectAllowed = 'move'
                        event.dataTransfer.setData('text/plain', row.title)
                        setDrag({ rowId: row.id, from: group.key })
                      },
                      onDragOver: (event: DragEvent) => {
                        if (!drag) return
                        event.preventDefault()
                        event.stopPropagation()
                        if (drag.before !== row.id || drag.overGroup !== group.key) setDrag({ ...drag, overGroup: group.key, before: row.id })
                      },
                      onDragEnd: () => setDrag(undefined),
                      'data-drop-before': drag?.before === row.id && drag.rowId !== row.id ? '' : undefined,
                    }
                  : undefined
              }
            />
          ))}
          {editable && (
            <button type="button" className="db-new-row" onClick={() => void onNewRow(group.key).then(setNewId)}>
              <Icon name="plus" />
              New page
            </button>
          )}
        </section>
      ))}
      {editable && (view.collapsed ?? []).length > 0 && (
        <section className="db-column db-hidden-groups" aria-label="Hidden groups">
          <div className="db-column-head">
            <span className="db-group-name">Hidden groups</span>
          </div>
          {groupRows(groupBy, rows)
            .filter((g) => (view.collapsed ?? []).includes(g.key))
            .map((group) => (
              <button
                key={group.key}
                type="button"
                className="db-hidden-group"
                onClick={() => updateView(database, view.id, { collapsed: (view.collapsed ?? []).filter((k) => k !== group.key) })}
              >
                <GroupHeader group={group} />
                <Icon name="eyeOff" size={14} />
              </button>
            ))}
        </section>
      )}
      {menu && <RowMenu row={menu.row} at={menu.at} onClose={() => setMenu(undefined)} />}
    </div>
  )
}
