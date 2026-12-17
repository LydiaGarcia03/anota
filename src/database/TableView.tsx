import { useState, type MouseEvent, type PointerEvent } from 'react'
import type * as Y from 'yjs'
import { Icon, PageIcon } from '../components/icons/Icon'
import { moveToTrash } from '../components/pageActions'
import { Menu } from '../components/Popover'
import type { PageRow } from '../db/database'
import { addRow, updateView } from '../db/databases'
import { TITLE_ID, type Property, type View } from '../db/dbModel'
import { openPage, pageHref } from '../router'
import { CellEditor, CellView, CheckboxCell } from './cells'
import { typeIcons } from './format'
import { AddPropertyMenu, PropertyMenu } from './PropertyMenu'

interface TableViewProps {
  databaseId: string
  database: Y.Doc
  view: View
  properties: Property[]
  rows: PageRow[]
  editable: boolean
}

const MIN_WIDTH = 80
const widthOf = (view: View, property: Property) => view.widths?.[property.id] ?? (property.id === TITLE_ID ? 280 : 200)

/** A database as a table (docs/mock/05-database-table.png). */
export function TableView({ databaseId, database, view, properties, rows, editable }: TableViewProps) {
  const columns = properties.filter((p) => !view.hidden?.includes(p.id))
  const [editing, setEditing] = useState<{ rowId: string; propertyId: string; anchor: HTMLElement }>()
  const [headerMenu, setHeaderMenu] = useState<{ property: Property; anchor: HTMLElement }>()
  const [addAnchor, setAddAnchor] = useState<HTMLElement>()
  const [rowMenu, setRowMenu] = useState<{ row: PageRow; at: { x: number; y: number } }>()
  /** While a column is being resized: its id and width. */
  const [resizing, setResizing] = useState<{ id: string; width: number }>()

  const editingRow = editing && rows.find((r) => r.id === editing.rowId)
  const editingProperty = editing && properties.find((p) => p.id === editing.propertyId)

  const startResize = (event: PointerEvent<HTMLSpanElement>, property: Property) => {
    event.preventDefault()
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

  const openCell = (event: MouseEvent<HTMLElement>, row: PageRow, property: Property) => {
    // On a touch screen there is no "Open" on hover: a tap on the title opens the page.
    if (property.type === 'title' && (!editable || window.matchMedia('(hover: none)').matches)) return openPage(row.id)
    if (!editable || property.type === 'checkbox') return
    setEditing({ rowId: row.id, propertyId: property.id, anchor: event.currentTarget })
  }

  const width = (property: Property) => (resizing?.id === property.id ? resizing.width : widthOf(view, property))
  const tableWidth = columns.reduce((sum, property) => sum + width(property), 0) + 44

  return (
    <div className="db-table-scroll">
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
              <th key={property.id} scope="col">
                <button
                  type="button"
                  className="db-th"
                  disabled={!editable}
                  aria-haspopup="menu"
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
          {rows.map((row) => (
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
      {editable && (
        <button type="button" className="db-new-row" onClick={() => void addRow(databaseId, { after: rows.at(-1)?.id })}>
          <Icon name="plus" />
          New page
        </button>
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
        />
      )}
      {addAnchor && <AddPropertyMenu database={database} anchor={addAnchor} onClose={() => setAddAnchor(undefined)} />}
      {rowMenu && (
        <Menu
          anchor={rowMenu.at}
          label={`Actions for ${rowMenu.row.title || 'Untitled'}`}
          onClose={() => setRowMenu(undefined)}
          actions={[
            { label: 'Open', icon: <Icon name="openFull" />, onSelect: () => openPage(rowMenu.row.id) },
            { label: 'Insert below', icon: <Icon name="plus" />, onSelect: () => void addRow(databaseId, { after: rowMenu.row.id }) },
            { label: 'Move to Trash', icon: <Icon name="trash" />, onSelect: () => void moveToTrash(rowMenu.row.id) },
          ]}
        />
      )}
    </div>
  )
}
