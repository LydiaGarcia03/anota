import { useState } from 'react'
import type * as Y from 'yjs'
import { Icon } from '../components/icons/Icon'
import { Popover } from '../components/Popover'
import { addRow, updateView } from '../db/databases'
import { isDateView, TITLE_ID, viewProperties, type Property, type PropValue, type View } from '../db/dbModel'
import { useDatabaseShape } from '../db/hooks'
import { usePages } from '../pagesContext'
import { openViews } from '../prefs'
import { openPage } from '../router'
import { BoardView } from './BoardView'
import { CalendarView } from './CalendarView'
import { FilterButtons, FilterChips } from './FilterBar'
import { dayOf, typeIcons } from './format'
import { ListView } from './ListView'
import { valuesForNewRow, viewRows } from './query'
import { TableView } from './TableView'
import { TimelineView } from './TimelineView'
import type { ViewProps } from './viewProps'
import { ViewTabs } from './ViewTabs'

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
          <input type="checkbox" checked={!hidden.has(property.id)} disabled={property.id === TITLE_ID} onChange={() => toggle(property.id)} />
        </label>
      ))}
    </Popover>
  )
}

const layouts = { table: TableView, board: BoardView, list: ListView, calendar: CalendarView, timeline: TimelineView }

/**
 * A database page's body: its views as tabs, the toolbar, the filters and sorts in use, and
 * the current view (docs/mock/05 to 07-database-*.png).
 */
export function DatabaseView({ databaseId, database, editable }: { databaseId: string; database: Y.Doc; editable: boolean }) {
  const shape = useDatabaseShape(database)
  const tree = usePages()
  const chosen = openViews.use()[databaseId]
  const [propertiesAnchor, setPropertiesAnchor] = useState<HTMLElement>()
  const [newFilter, setNewFilter] = useState<string>()
  const view = shape.views.find((v) => v.id === chosen) ?? shape.views[0]
  const properties = viewProperties(view, shape.properties)
  const rows = viewRows(view, properties, tree.childrenOf.get(databaseId) ?? [])

  const select = (viewId: string) => openViews.set({ ...openViews.get(), [databaseId]: viewId })
  const groupBy = view.groupBy ? properties.find((p) => p.id === view.groupBy) : undefined
  const onNewRow = (groupKey?: string, values?: Record<string, PropValue>) =>
    addRow(databaseId, { after: rows.at(-1)?.id, props: { ...valuesForNewRow(view, properties, groupBy, groupKey), ...values } })
  // "New" in a calendar or timeline places the page on today, so it shows there.
  const newPage = () => onNewRow(undefined, isDateView(view.type) && view.dateBy ? { [view.dateBy]: { start: dayOf(new Date()) } } : undefined).then(openPage)

  const props: ViewProps = { databaseId, database, view, properties, rows, editable, onNewRow }
  const Layout = layouts[view.type] ?? TableView

  return (
    <section className="database" aria-label="Database">
      <div className="db-bar">
        <ViewTabs database={database} views={shape.views} current={view} properties={properties} editable={editable} onSelect={select} />
        <div className="db-tools">
          <FilterButtons database={database} view={view} properties={properties} editable={editable} onFilterAdded={setNewFilter} />
          <button type="button" className="text-button db-tool" aria-label="Properties" title="Properties" aria-haspopup="dialog" onClick={(event) => setPropertiesAnchor(event.currentTarget)}>
            <Icon name="more" />
            <span className="only-wide">Properties</span>
          </button>
          {editable && (
            <button type="button" className="primary-button db-new" onClick={() => void newPage()}>
              New
            </button>
          )}
        </div>
      </div>
      <FilterChips database={database} view={view} properties={properties} editable={editable} openFilter={newFilter} onOpened={() => setNewFilter(undefined)} />
      <Layout key={view.id} {...props} />
      {propertiesAnchor && <PropertiesPanel database={database} view={view} properties={properties} anchor={propertiesAnchor} onClose={() => setPropertiesAnchor(undefined)} />}
    </section>
  )
}
