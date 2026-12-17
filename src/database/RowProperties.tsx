import { useState, type MouseEvent } from 'react'
import type * as Y from 'yjs'
import { Icon } from '../components/icons/Icon'
import type { PageRow } from '../db/database'
import { useDatabaseShape, usePageDoc } from '../db/hooks'
import type { Property } from '../db/dbModel'
import { usePages } from '../pagesContext'
import { CellEditor, CellView, CheckboxCell } from './cells'
import { isEmptyValue, typeIcons } from './format'
import { AddPropertyMenu, PropertyMenu } from './PropertyMenu'

function PropertyList({ row, database, editable }: { row: PageRow; database: Y.Doc; editable: boolean }) {
  const { properties } = useDatabaseShape(database)
  const [editing, setEditing] = useState<{ property: Property; anchor: HTMLElement }>()
  const [menu, setMenu] = useState<{ property: Property; anchor: HTMLElement }>()
  const [addAnchor, setAddAnchor] = useState<HTMLElement>()
  const shown = properties.filter((p) => p.type !== 'title')

  const open = (event: MouseEvent<HTMLElement>, property: Property) => {
    if (editable) setEditing({ property, anchor: event.currentTarget })
  }

  return (
    <div className="row-props">
      {shown.map((property) => (
        <div key={property.id} className="row-prop">
          <button type="button" className="row-prop-name" disabled={!editable} onClick={(event) => setMenu({ property, anchor: event.currentTarget })}>
            <Icon name={typeIcons[property.type]} size={14} />
            <span>{property.name}</span>
          </button>
          {property.type === 'checkbox' ? (
            <span className="row-prop-value">
              <CheckboxCell property={property} row={row} disabled={!editable} />
            </span>
          ) : (
            <button type="button" className="row-prop-value" aria-label={`${property.name}: edit`} disabled={!editable} onClick={(event) => open(event, property)}>
              {isEmptyValue(row.props?.[property.id]) ? <span className="row-prop-empty">Empty</span> : <CellView property={property} row={row} />}
            </button>
          )}
        </div>
      ))}
      {editable && (
        <button type="button" className="row-prop-add" onClick={(event) => setAddAnchor(event.currentTarget)}>
          <Icon name="plus" size={14} />
          Add a property
        </button>
      )}
      {editing && <CellEditor property={editing.property} row={row} database={database} anchor={editing.anchor} onClose={() => setEditing(undefined)} />}
      {menu && <PropertyMenu database={database} property={menu.property} anchor={menu.anchor} onClose={() => setMenu(undefined)} />}
      {addAnchor && <AddPropertyMenu database={database} anchor={addAnchor} onClose={() => setAddAnchor(undefined)} />}
    </div>
  )
}

/** A row's properties at the top of its page, under the title (as in Notion). */
export function RowProperties({ pageId, databaseId, editable }: { pageId: string; databaseId: string; editable: boolean }) {
  const database = usePageDoc(databaseId)
  const row = usePages().byId.get(pageId)
  if (!database || !row) return null
  return <PropertyList row={row} database={database} editable={editable} />
}
