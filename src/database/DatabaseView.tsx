import { useState } from 'react'
import type * as Y from 'yjs'
import { Icon } from '../components/icons/Icon'
import { Popover } from '../components/Popover'
import { addRow, updateView } from '../db/databases'
import { useDatabaseShape } from '../db/hooks'
import { TITLE_ID, type Property, type View } from '../db/dbModel'
import { usePages } from '../pagesContext'
import { openPage } from '../router'
import { typeIcons } from './format'
import { TableView } from './TableView'

/** "Properties": which properties the view shows. */
function PropertiesPanel({ database, view, properties, anchor, onClose }: { database: Y.Doc; view: View; properties: Property[]; anchor: HTMLElement; onClose: () => void }) {
  const hidden = new Set(view.hidden ?? [])
  const toggle = (id: string) => {
    const next = new Set(hidden)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    updateView(database, view.id, { hidden: [...next] })
  }
  return (
    <Popover anchor={anchor} label="Properties" className="menu" onClose={onClose}>
      <div className="menu-label">Shown in this view</div>
      {properties.map((property) => (
        <label key={property.id} className="menu-item menu-switch">
          <Icon name={typeIcons[property.type]} />
          <span>{property.name}</span>
          <input
            type="checkbox"
            checked={!hidden.has(property.id)}
            disabled={property.id === TITLE_ID}
            onChange={() => toggle(property.id)}
          />
        </label>
      ))}
    </Popover>
  )
}

/**
 * A database page's body: its views as tabs, the toolbar and the current view
 * (docs/mock/05-database-table.png).
 */
export function DatabaseView({ databaseId, database, editable }: { databaseId: string; database: Y.Doc; editable: boolean }) {
  const { properties, views } = useDatabaseShape(database)
  const tree = usePages()
  const [viewId, setViewId] = useState<string>()
  const [propertiesAnchor, setPropertiesAnchor] = useState<HTMLElement>()
  const view = views.find((v) => v.id === viewId) ?? views[0]
  const rows = tree.childrenOf.get(databaseId) ?? []

  const newRow = async () => openPage(await addRow(databaseId))

  return (
    <section className="database" aria-label="Database">
      <div className="db-bar">
        <div className="db-tabs" role="tablist" aria-label="Views">
          {views.map((v) => (
            <button key={v.id} type="button" role="tab" aria-selected={v.id === view.id} className="db-tab" onClick={() => setViewId(v.id)}>
              <Icon name="table" />
              {v.name}
            </button>
          ))}
        </div>
        <div className="db-tools">
          <button type="button" className="text-button db-tool" aria-haspopup="dialog" onClick={(event) => setPropertiesAnchor(event.currentTarget)}>
            <Icon name="more" />
            <span className="only-wide">Properties</span>
          </button>
          {editable && (
            <button type="button" className="primary-button db-new" onClick={() => void newRow()}>
              New
            </button>
          )}
        </div>
      </div>
      <TableView databaseId={databaseId} database={database} view={view} properties={properties} rows={rows} editable={editable} />
      {propertiesAnchor && (
        <PropertiesPanel database={database} view={view} properties={properties} anchor={propertiesAnchor} onClose={() => setPropertiesAnchor(undefined)} />
      )}
    </section>
  )
}
