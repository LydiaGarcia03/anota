import { useState, type DragEvent, type MouseEvent, type PointerEvent } from 'react'
import { Icon, PageIcon } from '../components/icons/Icon'
import type { PageRow } from '../db/database'
import { updateView } from '../db/databases'
import { TITLE_ID, type Property, type View } from '../db/dbModel'
import { openPage, pageHref } from '../router'
import { CellEditor, CellView, CheckboxCell } from './cells'
import { typeIcons } from './format'
import { GroupHeader } from './GroupHeader'
import { AddPropertyMenu, PropertyMenu } from './PropertyMenu'
import { groupRows, type Group } from './query'
import { RowMenu } from './RowMenu'
import type { ViewProps } from './viewProps'

const MIN_WIDTH = 80
const widthOf = (view: View, property: Property) => view.widths?.[property.id] ?? (property.id === TITLE_ID ? 280 : 200)

/** A database as a table (docs/mock/05-database-table.png), in groups when the view has them. */
export function TableView({ database, view, properties, rows, editable, onNewRow }: ViewProps) {
  const columns = properties.filter((p) => !view.hidden?.includes(p.id))
  const [editing, setEditing] = useState<{ rowId: string; propertyId: string; anchor: HTMLElement }>()
  const [headerMenu, setHeaderMenu] = useState<{ property: Property; anchor: HTMLElement }>()
  const [addAnchor, setAddAnchor] = useState<HTMLElement>()
  const [rowMenu, setRowMenu] = useState<{ row: PageRow; at: { x: number; y: number } }>()
  /** While a column is being resized: its id and width. */
  const [resizing, setResizing] = useState<{ id: string; width: number }>()
  /** While a column header is dragged: its id, and where it would land. */
  const [dragging, setDragging] = useState<{ id: string; over?: string }>()

  const groupBy = view.groupBy ? properties.find((p) => p.id === view.groupBy) : undefined
  const groups: Group[] = groupBy ? groupRows(groupBy, rows) : [{ key: '', label: '', rows }]
  const collapsed = new Set(view.collapsed ?? [])
  const editingRow = editing && rows.find((r) => r.id === editing.rowId)
  const editingProperty = editing && properties.find((p) => p.id === editing.propertyId)

  const startResize = (event: PointerEvent<HTMLSpanElement>, property: Property) => {
    event.preventDefault()
    event.stopPropagation()
    const startX = event.clientX
    const startWidth = widthOf(view, property)
    let width = startWidth
    const move = (e: globalThis.PointerEvent) => {
      width = Math.max(MIN_WIDTH, Math.round(startWidth + e.clientX - startX))
      setResizing({ id: property.id, width })
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      setResizing(undefined)
      if (width !== startWidth) updateView(database, view.id, { widths: { ...view.widths, [property.id]: width } })
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  /** Drops a dragged column before another one: the view keeps its own column order. */
  const dropColumn = (event: DragEvent, before: string) => {
    event.preventDefault()
    const moved = dragging?.id
    setDragging(undefined)
    if (!moved || moved === before) return
    const order = properties.map((p) => p.id).filter((id) => id !== moved)
    order.splice(order.indexOf(before), 0, moved)
    updateView(database, view.id, { columns: order })
  }

  const openCell = (event: MouseEvent<HTMLElement>, row: PageRow, property: Property) => {
    // On a touch screen there is no "Open" on hover: a tap on the title opens the page.
    if (property.type === 'title' && (!editable || window.matchMedia('(hover: none)').matches)) return openPage(row.id)
    if (!editable || property.type === 'checkbox') return
    setEditing({ rowId: row.id, propertyId: property.id, anchor: event.currentTarget })
  }

  const toggleGroup = (key: string) => {
    const next = new Set(collapsed)
    if (next.has(key)) next.delete(key)
    else next.add(key)
    updateView(database, view.id, { collapsed: [...next] })
  }

  const width = (property: Property) => (resizing?.id === property.id ? resizing.width : widthOf(view, property))
  const tableWidth = columns.reduce((sum, property) => sum + width(property), 0) + 44

  const table = (group: Group) => (
    <table className="db-table" style={{ width: tableWidth }}>
      <colgroup>
        {columns.map((property) => (
          <col key={property.id} style={{ width: width(property) }} />
        ))}
        <col className="db-col-add" />
      </colgroup>
      <thead>
        <tr>
          {columns.map((property) => (
            <th
              key={property.id}
              scope="col"
              className={dragging?.over === property.id && dragging.id !== property.id ? 'is-drop' : undefined}
              onDragOver={(event) => {
                if (!dragging) return
                event.preventDefault()
                if (dragging.over !== property.id) setDragging({ ...dragging, over: property.id })
              }}
              onDrop={(event) => dropColumn(event, property.id)}
            >
              <button
                type="button"
                className="db-th"
                disabled={!editable}
                aria-haspopup="menu"
                draggable={editable}
                onDragStart={(event) => {
                  event.dataTransfer.effectAllowed = 'move'
                  event.dataTransfer.setData('text/plain', property.name)
                  setDragging({ id: property.id })
                }}
                onDragEnd={() => setDragging(undefined)}
                onClick={(event) => setHeaderMenu({ property, anchor: event.currentTarget })}
              >
                <Icon name={typeIcons[property.type]} size={14} />
                <span>{property.name}</span>
              </button>
              {editable && <span className="db-resize" aria-hidden="true" onPointerDown={(event) => startResize(event, property)} />}
            </th>
          ))}
          <th className="db-th-add">
            {editable && (
              <button type="button" className="icon-button" aria-label="Add a property" title="Add a property" onClick={(event) => setAddAnchor(event.currentTarget)}>
                <Icon name="plus" />
              </button>
            )}
          </th>
        </tr>
      </thead>
      <tbody>
        {group.rows.map((row) => (
          <tr
            key={row.id}
            onContextMenu={(event) => {
              if (!editable) return
              event.preventDefault()
              setRowMenu({ row, at: { x: event.clientX, y: event.clientY } })
            }}
          >
            {columns.map((property) => (
              <td key={property.id} className={`db-td db-td-${property.type}`}>
                {property.type === 'checkbox' ? (
                  <span className="db-cell">
                    <CheckboxCell property={property} row={row} disabled={!editable} />
                  </span>
                ) : (
                  <button type="button" className="db-cell" aria-label={`${property.name}: edit`} disabled={!editable && property.type !== 'title'} onClick={(event) => openCell(event, row, property)}>
                    {property.type === 'title' && <PageIcon icon={row.icon} />}
                    <CellView property={property} row={row} />
                  </button>
                )}
                {property.type === 'title' && (
                  <a className="db-open" href={pageHref(row.id)}>
                    <Icon name="openFull" size={14} />
                    Open
                  </a>
                )}
              </td>
            ))}
            <td className="db-td-add" />
          </tr>
        ))}
      </tbody>
    </table>
  )

  const newRowButton = (group: Group) =>
    editable && (
      <button type="button" className="db-new-row" onClick={() => void onNewRow(groupBy ? group.key : undefined)}>
        <Icon name="plus" />
        New page
      </button>
    )

  return (
    <div className="db-table-scroll">
      {groupBy
        ? groups.map((group) => (
            <section key={group.key} className="db-group" aria-label={group.label}>
              <GroupHeader group={group} collapsed={collapsed.has(group.key)} onToggle={() => toggleGroup(group.key)} />
              {!collapsed.has(group.key) && (
                <>
                  {table(group)}
                  {newRowButton(group)}
                </>
              )}
            </section>
          ))
        : (
            <>
              {table(groups[0])}
              {newRowButton(groups[0])}
            </>
          )}

      {editing && editingRow && editingProperty && (
        <CellEditor property={editingProperty} row={editingRow} database={database} anchor={editing.anchor} onClose={() => setEditing(undefined)} />
      )}
      {headerMenu && (
        <PropertyMenu
          database={database}
          property={headerMenu.property}
          anchor={headerMenu.anchor}
          onClose={() => setHeaderMenu(undefined)}
          onHide={() => updateView(database, view.id, { hidden: [...(view.hidden ?? []), headerMenu.property.id] })}
          onSort={(direction) => updateView(database, view.id, { sorts: [{ propertyId: headerMenu.property.id, direction }] })}
        />
      )}
      {addAnchor && <AddPropertyMenu database={database} anchor={addAnchor} onClose={() => setAddAnchor(undefined)} />}
      {rowMenu && <RowMenu row={rowMenu.row} at={rowMenu.at} onClose={() => setRowMenu(undefined)} />}
    </div>
  )
}
