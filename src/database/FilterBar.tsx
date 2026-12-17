import { useState } from 'react'
import type * as Y from 'yjs'
import { Icon } from '../components/icons/Icon'
import { Popover } from '../components/Popover'
import { updateView } from '../db/databases'
import type { Filter, FilterOp, Property, Sort, View } from '../db/dbModel'
import { Tag } from './cells'
import { typeIcons } from './format'
import { filterKind, needsValue, opNames, opsFor } from './query'

interface BarProps {
  database: Y.Doc
  view: View
  properties: Property[]
}

/** Picks a property (for a new filter or sort). */
export function PropertyPicker({ properties, anchor, label, onPick, onClose }: { properties: Property[]; anchor: HTMLElement; label: string; onPick: (property: Property) => void; onClose: () => void }) {
  const [query, setQuery] = useState('')
  const shown = properties.filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase()))
  return (
    <Popover anchor={anchor} label={label} className="menu" onClose={onClose}>
      <input className="menu-input" aria-label={label} placeholder={label} value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => {
          if (event.key !== 'Enter' || !shown[0]) return
          // The key must not reach what opens next (a filter's first button).
          event.preventDefault()
          onPick(shown[0])
        }}
      />
      {shown.map((property) => (
        <button key={property.id} type="button" className="menu-item" onClick={() => onPick(property)}>
          <Icon name={typeIcons[property.type]} />
          {property.name}
        </button>
      ))}
    </Popover>
  )
}

/** The value of one filter, as its chip shows it. */
function filterSummary(filter: Filter, property: Property): string {
  if (!needsValue(filter.op)) return opNames[filter.op]
  if (filter.value === undefined || filter.value === '') return ''
  const kind = filterKind(property.type)
  if (kind === 'option' || kind === 'options') {
    const name = property.options?.find((o) => o.id === filter.value)?.name ?? ''
    return filter.op === 'is' || filter.op === 'contains' ? name : `${opNames[filter.op]} ${name}`
  }
  if (kind === 'checkbox') return filter.value === true ? 'Checked' : 'Unchecked'
  return filter.op === 'contains' || filter.op === 'is' ? String(filter.value) : `${opNames[filter.op]} ${filter.value}`
}

function FilterEditor({ database, view, filter, property, anchor, onClose }: BarProps & { filter: Filter; property: Property; anchor: HTMLElement; onClose: () => void }) {
  const kind = filterKind(property.type)
  const save = (patch: Partial<Filter>) => updateView(database, view.id, { filters: (view.filters ?? []).map((f) => (f.id === filter.id ? { ...f, ...patch } : f)) })
  const remove = () => {
    updateView(database, view.id, { filters: (view.filters ?? []).filter((f) => f.id !== filter.id) })
    onClose()
  }
  return (
    <Popover anchor={anchor} label={`Filter by ${property.name}`} className="menu filter-editor" onClose={onClose}>
      <div className="filter-head">
        <span>{property.name}</span>
        <select aria-label="Condition" value={filter.op} onChange={(event) => save({ op: event.target.value as FilterOp })}>
          {opsFor(property.type).map((op) => (
            <option key={op} value={op}>
              {opNames[op]}
            </option>
          ))}
        </select>
        <button type="button" className="icon-button" aria-label="Delete filter" title="Delete filter" onClick={remove}>
          <Icon name="trash" />
        </button>
      </div>
      {needsValue(filter.op) &&
        (kind === 'option' || kind === 'options' ? (
          <div role="listbox" aria-label="Options">
            {(property.options ?? []).map((option) => (
              <button key={option.id} type="button" role="option" aria-selected={filter.value === option.id} className="menu-item" onClick={() => save({ value: option.id })}>
                <Tag option={option} />
                {filter.value === option.id && <Icon name="check" className="menu-check" />}
              </button>
            ))}
          </div>
        ) : kind === 'checkbox' ? (
          <label className="menu-item menu-switch">
            <span>Checked</span>
            <input type="checkbox" checked={filter.value === true} onChange={(event) => save({ value: event.target.checked })} />
          </label>
        ) : (
          <input
            className="menu-input"
            aria-label="Value"
            type={kind === 'date' ? 'date' : kind === 'number' ? 'number' : 'text'}
            placeholder="Type a value…"
            defaultValue={filter.value === undefined ? '' : String(filter.value)}
            onChange={(event) => save({ value: kind === 'number' ? (event.target.value === '' ? undefined : Number(event.target.value)) : event.target.value })}
          />
        ))}
    </Popover>
  )
}

function SortEditor({ database, view, properties, anchor, onClose }: BarProps & { anchor: HTMLElement; onClose: () => void }) {
  const [picking, setPicking] = useState<HTMLElement>()
  const sorts = view.sorts ?? []
  const save = (next: Sort[]) => updateView(database, view.id, { sorts: next.length ? next : undefined })
  return (
    <Popover anchor={anchor} label="Sort" className="menu sort-editor" onClose={onClose}>
      {sorts.map((sort, index) => (
        <div key={`${sort.propertyId}-${index}`} className="sort-row">
          <select aria-label="Property" value={sort.propertyId} onChange={(event) => save(sorts.map((s, i) => (i === index ? { ...s, propertyId: event.target.value } : s)))}>
            {properties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select aria-label="Direction" value={sort.direction} onChange={(event) => save(sorts.map((s, i) => (i === index ? { ...s, direction: event.target.value as Sort['direction'] } : s)))}>
            <option value="asc">Ascending</option>
            <option value="desc">Descending</option>
          </select>
          <button type="button" className="icon-button" aria-label="Remove sort" onClick={() => save(sorts.filter((_, i) => i !== index))}>
            <Icon name="close" />
          </button>
        </div>
      ))}
      <button type="button" className="menu-item" onClick={(event) => setPicking(event.currentTarget)}>
        <Icon name="plus" />
        Add sort
      </button>
      {sorts.length > 0 && (
        <button type="button" className="menu-item is-danger" onClick={() => (save([]), onClose())}>
          <Icon name="trash" />
          Delete sort
        </button>
      )}
      {picking && (
        <PropertyPicker
          properties={properties.filter((p) => !sorts.some((s) => s.propertyId === p.id))}
          anchor={picking}
          label="Sort by…"
          onClose={() => setPicking(undefined)}
          onPick={(property) => {
            save([...sorts, { propertyId: property.id, direction: 'asc' }])
            setPicking(undefined)
          }}
        />
      )}
    </Popover>
  )
}

/** "Filter" and "Sort" in the toolbar. */
export function FilterButtons({ database, view, properties, editable, onFilterAdded }: BarProps & { editable: boolean; onFilterAdded: (filterId: string) => void }) {
  const [filterAnchor, setFilterAnchor] = useState<HTMLElement>()
  const [sortAnchor, setSortAnchor] = useState<HTMLElement>()
  const filters = view.filters?.length ?? 0
  const sorts = view.sorts?.length ?? 0
  return (
    <>
      <button type="button" className={`text-button db-tool${filters ? ' is-active' : ''}`} aria-label="Filter" title="Filter" disabled={!editable} onClick={(event) => setFilterAnchor(event.currentTarget)}>
        <Icon name="filter" />
        <span className="only-wide">Filter</span>
      </button>
      <button type="button" className={`text-button db-tool${sorts ? ' is-active' : ''}`} aria-label="Sort" title="Sort" disabled={!editable} onClick={(event) => setSortAnchor(event.currentTarget)}>
        <Icon name="sort" />
        <span className="only-wide">Sort</span>
      </button>
      {filterAnchor && (
        <PropertyPicker
          properties={properties}
          anchor={filterAnchor}
          label="Filter by…"
          onClose={() => setFilterAnchor(undefined)}
          onPick={(property) => {
            const filter: Filter = { id: crypto.randomUUID(), propertyId: property.id, op: opsFor(property.type)[0] }
            if (property.type === 'checkbox') filter.value = true
            updateView(database, view.id, { filters: [...(view.filters ?? []), filter] })
            setFilterAnchor(undefined)
            onFilterAdded(filter.id)
          }}
        />
      )}
      {sortAnchor && (sorts ? <SortEditor database={database} view={view} properties={properties} anchor={sortAnchor} onClose={() => setSortAnchor(undefined)} /> : (
        <PropertyPicker
          properties={properties}
          anchor={sortAnchor}
          label="Sort by…"
          onClose={() => setSortAnchor(undefined)}
          onPick={(property) => {
            updateView(database, view.id, { sorts: [{ propertyId: property.id, direction: 'asc' }] })
            setSortAnchor(undefined)
          }}
        />
      ))}
    </>
  )
}

/** The chips under the toolbar: one per sort (together) and per filter, as in Notion. */
export function FilterChips({ database, view, properties, editable, openFilter, onOpened }: BarProps & { editable: boolean; openFilter?: string; onOpened: () => void }) {
  const [editing, setEditing] = useState<{ filterId: string; anchor: HTMLElement }>()
  const [sortAnchor, setSortAnchor] = useState<HTMLElement>()
  const byId = new Map(properties.map((p) => [p.id, p]))
  const filters = (view.filters ?? []).filter((f) => byId.has(f.propertyId))
  const sorts = (view.sorts ?? []).filter((s) => byId.has(s.propertyId))
  if (!filters.length && !sorts.length) return null
  const editingFilter = editing && filters.find((f) => f.id === editing.filterId)

  return (
    <div className="db-chips">
      {sorts.length > 0 && (
        <button type="button" className="db-chip" disabled={!editable} onClick={(event) => setSortAnchor(event.currentTarget)}>
          <Icon name={sorts[0].direction === 'asc' ? 'arrowUp' : 'arrowDown'} size={14} />
          {sorts.length === 1 ? byId.get(sorts[0].propertyId)!.name : `${sorts.length} sorts`}
        </button>
      )}
      {filters.map((filter) => {
        const property = byId.get(filter.propertyId)!
        const summary = filterSummary(filter, property)
        return (
          <button
            key={filter.id}
            type="button"
            className="db-chip"
            disabled={!editable}
            // A filter just added opens its editor right away.
            ref={(node) => {
              if (node && openFilter === filter.id && !editing) {
                onOpened()
                setEditing({ filterId: filter.id, anchor: node })
              }
            }}
            onClick={(event) => setEditing({ filterId: filter.id, anchor: event.currentTarget })}
          >
            <Icon name={typeIcons[property.type]} size={14} />
            {property.name}
            {summary && <span className="db-chip-value">: {summary}</span>}
          </button>
        )
      })}
      {editing && editingFilter && (
        <FilterEditor database={database} view={view} properties={properties} filter={editingFilter} property={byId.get(editingFilter.propertyId)!} anchor={editing.anchor} onClose={() => setEditing(undefined)} />
      )}
      {sortAnchor && <SortEditor database={database} view={view} properties={properties} anchor={sortAnchor} onClose={() => setSortAnchor(undefined)} />}
    </div>
  )
}
