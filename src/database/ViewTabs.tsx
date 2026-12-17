import { useState } from 'react'
import type * as Y from 'yjs'
import { Icon } from '../components/icons/Icon'
import { askConfirm } from '../components/overlays'
import { Popover } from '../components/Popover'
import { addView, dateByFor, defaultGroupBy, deleteView, updateView } from '../db/databases'
import { GROUPABLE, isDateView, viewTypeNames, type Property, type View, type ViewType } from '../db/dbModel'
import { viewIcons } from './format'

const TYPES: ViewType[] = ['table', 'board', 'list', 'calendar', 'timeline']

interface TabsProps {
  database: Y.Doc
  views: View[]
  current: View
  properties: Property[]
  editable: boolean
  onSelect: (viewId: string) => void
}

/** A view's settings: name, layout, grouping, duplicate, delete. */
function ViewMenu({ database, view, views, properties, anchor, onClose, onSelect }: { database: Y.Doc; view: View; views: View[]; properties: Property[]; anchor: HTMLElement; onClose: () => void; onSelect: (id: string) => void }) {
  const groupable = properties.filter((p) => GROUPABLE.includes(p.type))
  const rename = (name: string) => name.trim() && name !== view.name && updateView(database, view.id, { name: name.trim() })
  const setLayout = (type: ViewType) => {
    const renamed = view.name === viewTypeNames[view.type] ? { name: viewTypeNames[type] } : {}
    database.transact(() => {
      const dateBy = isDateView(type) && !view.dateBy ? dateByFor(database) : view.dateBy
      updateView(database, view.id, { type, ...renamed, dateBy, groupBy: type === 'board' ? (view.groupBy ?? defaultGroupBy(database)) : view.groupBy })
    })
  }
  const dates = properties.filter((p) => p.type === 'date')
  return (
    <Popover anchor={anchor} label={`View ${view.name}`} className="menu view-menu" onClose={onClose}>
      <input
        className="menu-input"
        aria-label="View name"
        defaultValue={view.name}
        onBlur={(event) => rename(event.target.value)}
        onKeyDown={(event) => event.key === 'Enter' && (rename(event.currentTarget.value), onClose())}
      />
      <div className="menu-label">Layout</div>
      <div className="layout-choices" role="radiogroup" aria-label="Layout">
        {TYPES.map((type) => (
          <button key={type} type="button" role="radio" aria-checked={view.type === type} className="layout-choice" onClick={() => setLayout(type)}>
            <Icon name={viewIcons[type]} size={20} />
            {viewTypeNames[type]}
          </button>
        ))}
      </div>
      {isDateView(view.type) && (
        <label className="menu-item menu-select">
          <Icon name="propDate" />
          <span>Show {view.type} by</span>
          <select aria-label={`Show ${view.type} by`} value={view.dateBy ?? ''} onChange={(event) => updateView(database, view.id, { dateBy: event.target.value })}>
            {dates.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {!isDateView(view.type) && (
      <label className="menu-item menu-select">
        <Icon name="layers" />
        <span>Group by</span>
        <select
          aria-label="Group by"
          value={view.groupBy ?? ''}
          onChange={(event) => updateView(database, view.id, { groupBy: event.target.value || undefined, collapsed: undefined })}
        >
          {view.type !== 'board' && <option value="">None</option>}
          {groupable.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      )}
      <button type="button" className="menu-item" onClick={() => (onSelect(addView(database, view.type, view)), onClose())}>
        <Icon name="duplicate" />
        Duplicate view
      </button>
      {views.length > 1 && (
        <button
          type="button"
          className="menu-item is-danger"
          onClick={() => {
            onClose()
            askConfirm({
              title: `Delete the view “${view.name}”?`,
              text: 'The rows stay in the database.',
              confirmLabel: 'Delete view',
              onConfirm: () => {
                deleteView(database, view.id)
                onSelect(views.find((v) => v.id !== view.id)!.id)
              },
            })
          }}
        >
          <Icon name="trash" />
          Delete view
        </button>
      )}
    </Popover>
  )
}

function AddViewMenu({ database, anchor, onClose, onSelect }: { database: Y.Doc; anchor: HTMLElement; onClose: () => void; onSelect: (id: string) => void }) {
  return (
    <Popover anchor={anchor} label="Add a view" className="menu" onClose={onClose}>
      <div className="menu-label">Add a view</div>
      {TYPES.map((type) => (
        <button key={type} type="button" className="menu-item" onClick={() => (onSelect(addView(database, type)), onClose())}>
          <Icon name={viewIcons[type]} />
          {viewTypeNames[type]}
        </button>
      ))}
    </Popover>
  )
}

/**
 * The views as tabs (computer) or as one button that lists them (phone), as in
 * docs/mock/05-database-table.png and 13-phone-database.png.
 */
export function ViewTabs({ database, views, current, properties, editable, onSelect }: TabsProps) {
  const [menu, setMenu] = useState<{ view: View; anchor: HTMLElement }>()
  const [addAnchor, setAddAnchor] = useState<HTMLElement>()
  const [listAnchor, setListAnchor] = useState<HTMLElement>()

  return (
    <>
      <div className="db-tabs only-wide" role="tablist" aria-label="Views">
        {views.map((view) => (
          <button
            key={view.id}
            type="button"
            role="tab"
            aria-selected={view.id === current.id}
            className="db-tab"
            // A click on the open tab opens its settings, as in Notion.
            onClick={(event) => (view.id === current.id && editable ? setMenu({ view, anchor: event.currentTarget }) : onSelect(view.id))}
            onContextMenu={(event) => {
              if (!editable) return
              event.preventDefault()
              setMenu({ view, anchor: event.currentTarget })
            }}
          >
            <Icon name={viewIcons[view.type]} />
            {view.name}
          </button>
        ))}
        {editable && (
          <button type="button" className="icon-button db-tab-add" aria-label="Add a view" title="Add a view" onClick={(event) => setAddAnchor(event.currentTarget)}>
            <Icon name="plus" />
          </button>
        )}
      </div>
      <div className="db-view-picker only-narrow">
        <button type="button" className="db-tab" aria-haspopup="menu" onClick={(event) => setListAnchor(event.currentTarget)}>
          <Icon name={viewIcons[current.type]} />
          {current.name}
          <Icon name="chevron" size={14} className="db-view-chevron" />
        </button>
      </div>

      {listAnchor && (
        <Popover anchor={listAnchor} label="Views" className="menu" onClose={() => setListAnchor(undefined)}>
          {views.map((view) => (
            <button key={view.id} type="button" className="menu-item" onClick={() => (onSelect(view.id), setListAnchor(undefined))}>
              <Icon name={viewIcons[view.type]} />
              {view.name}
              {view.id === current.id && <Icon name="check" className="menu-check" />}
            </button>
          ))}
          {editable && (
            <>
              <button type="button" className="menu-item" onClick={() => (setMenu({ view: current, anchor: listAnchor }), setListAnchor(undefined))}>
                <Icon name="settings" />
                Edit view
              </button>
              <button type="button" className="menu-item" onClick={() => (setAddAnchor(listAnchor), setListAnchor(undefined))}>
                <Icon name="plus" />
                Add a view
              </button>
            </>
          )}
        </Popover>
      )}
      {menu && (
        <ViewMenu database={database} view={views.find((v) => v.id === menu.view.id) ?? menu.view} views={views} properties={properties} anchor={menu.anchor} onClose={() => setMenu(undefined)} onSelect={onSelect} />
      )}
      {addAnchor && <AddViewMenu database={database} anchor={addAnchor} onClose={() => setAddAnchor(undefined)} onSelect={onSelect} />}
    </>
  )
}
