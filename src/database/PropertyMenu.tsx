import { useState } from 'react'
import type * as Y from 'yjs'
import { Icon } from '../components/icons/Icon'
import { askConfirm } from '../components/overlays'
import { Popover } from '../components/Popover'
import { addProperty, deleteProperty, updateProperty } from '../db/databases'
import { NEW_PROPERTY_TYPES, typeNames, type Property, type PropertyType } from '../db/dbModel'
import { typeIcons } from './format'

/** The list of property types, for a new property or to change one. */
function TypeList({ current, onPick }: { current?: PropertyType; onPick: (type: PropertyType) => void }) {
  return (
    <div role="menu">
      {NEW_PROPERTY_TYPES.map((type) => (
        <button key={type} type="button" role="menuitem" className="menu-item" onClick={() => onPick(type)}>
          <Icon name={typeIcons[type]} />
          {typeNames[type]}
          {type === current && <Icon name="check" className="menu-check" />}
        </button>
      ))}
    </div>
  )
}

/** "+" at the end of the header: picks the type of a new property. */
export function AddPropertyMenu({ database, anchor, onClose, onAdded }: { database: Y.Doc; anchor: HTMLElement; onClose: () => void; onAdded?: (property: Property) => void }) {
  return (
    <Popover anchor={anchor} label="New property" className="menu" onClose={onClose}>
      <div className="menu-label">Type</div>
      <TypeList
        onPick={(type) => {
          const property = addProperty(database, type)
          onClose()
          onAdded?.(property)
        }}
      />
    </Popover>
  )
}

interface PropertyMenuProps {
  database: Y.Doc
  property: Property
  anchor: HTMLElement
  onClose: () => void
  /** Hides the property in the current view. */
  onHide?: () => void
  /** Sorts the current view by this property. */
  onSort?: (direction: 'asc' | 'desc') => void
}

/** A column header's menu: rename, change the type, hide, delete. */
export function PropertyMenu({ database, property, anchor, onClose, onHide, onSort }: PropertyMenuProps) {
  const [choosingType, setChoosingType] = useState(false)
  const isTitle = property.type === 'title'
  const rename = (name: string) => {
    if (name.trim() && name !== property.name) updateProperty(database, property.id, { name: name.trim() })
  }

  return (
    <Popover anchor={anchor} label={`Property ${property.name}`} className="menu property-menu" onClose={onClose}>
      <input
        className="menu-input"
        aria-label="Property name"
        defaultValue={property.name}
        autoFocus
        onBlur={(event) => rename(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            rename(event.currentTarget.value)
            onClose()
          }
        }}
      />
      {choosingType ? (
        <>
          <div className="menu-label">Type</div>
          <TypeList
            current={property.type}
            onPick={(type) => {
              updateProperty(database, property.id, { type })
              onClose()
            }}
          />
        </>
      ) : (
        <>
          {!isTitle && (
            <button type="button" className="menu-item" onClick={() => setChoosingType(true)}>
              <Icon name={typeIcons[property.type]} />
              Type
              <span className="menu-item-hint">{typeNames[property.type]}</span>
            </button>
          )}
          {onSort &&
            (['asc', 'desc'] as const).map((direction) => (
              <button
                key={direction}
                type="button"
                className="menu-item"
                onClick={() => {
                  onSort(direction)
                  onClose()
                }}
              >
                <Icon name={direction === 'asc' ? 'arrowUp' : 'arrowDown'} />
                {direction === 'asc' ? 'Sort ascending' : 'Sort descending'}
              </button>
            ))}
          {onHide && !isTitle && (
            <button
              type="button"
              className="menu-item"
              onClick={() => {
                onHide()
                onClose()
              }}
            >
              <Icon name="eyeOff" />
              Hide in view
            </button>
          )}
          {!isTitle && (
            <button
              type="button"
              className="menu-item is-danger"
              onClick={() => {
                onClose()
                askConfirm({
                  title: `Delete the property “${property.name}”?`,
                  text: 'Its values disappear from every row.',
                  confirmLabel: 'Delete property',
                  onConfirm: () => deleteProperty(database, property.id),
                })
              }}
            >
              <Icon name="trash" />
              Delete property
            </button>
          )}
        </>
      )}
    </Popover>
  )
}
