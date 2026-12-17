import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import type * as Y from 'yjs'
import { Icon } from '../components/icons/Icon'
import { Popover } from '../components/Popover'
import type { PageRow } from '../db/database'
import { addOption, deleteOption, setRowValue, updateOption } from '../db/databases'
import { STATUS_GROUPS, TAG_COLORS, TITLE_ID, valueAs, type DateValue, type Property, type SelectOption, type TagColor } from '../db/dbModel'
import { chosenOptions, formatDate, formatNumber, hrefOf, rawValue } from './format'

// Database cells: how a value looks, and its editor. The same ones serve the table and the
// properties at the top of a row's page.

export function Tag({ option, onRemove }: { option: SelectOption; onRemove?: () => void }) {
  return (
    <span className={`tag tag-${option.color}`}>
      <span className="tag-name">{option.name || 'Untitled'}</span>
      {onRemove && (
        <button type="button" className="tag-remove" aria-label={`Remove ${option.name}`} onClick={onRemove}>
          <Icon name="close" size={12} />
        </button>
      )}
    </span>
  )
}

/** A value as it shows in a cell (empty shows nothing). */
export function CellView({ property, row }: { property: Property; row: PageRow }) {
  const value = rawValue(property, row)
  switch (property.type) {
    case 'title':
      return <span className={row.title ? 'cell-title' : 'cell-title is-untitled'}>{row.title || 'Untitled'}</span>
    case 'select':
    case 'multiSelect':
    case 'status':
      return (
        <span className="cell-tags">
          {chosenOptions(property, row).map((option) => (
            <Tag key={option.id} option={option} />
          ))}
        </span>
      )
    case 'checkbox':
      return null
    case 'number': {
      const number = valueAs('number', value) as number | null
      return number === null ? null : <span className="cell-number">{formatNumber(number)}</span>
    }
    case 'date': {
      const date = valueAs('date', value) as DateValue | null
      return date ? <span>{formatDate(date)}</span> : null
    }
    case 'url':
    case 'email':
    case 'phone': {
      const text = valueAs('text', value) as string
      const href = hrefOf(property.type, text)
      return href ? (
        <a className="cell-link" href={href} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()}>
          {text}
        </a>
      ) : null
    }
    default:
      return <span className="cell-text">{valueAs('text', value) as string}</span>
  }
}

/** A checkbox value, toggled in place. */
export function CheckboxCell({ property, row, disabled }: { property: Property; row: PageRow; disabled?: boolean }) {
  const checked = row.props?.[property.id] === true
  return (
    <input
      type="checkbox"
      className="cell-checkbox"
      aria-label={property.name}
      checked={checked}
      disabled={disabled}
      onChange={() => void setRowValue(row.id, property.id, !checked)}
    />
  )
}

interface EditorProps {
  property: Property
  row: PageRow
  /** The database's Y.Doc: new options are added to its schema. */
  database: Y.Doc
  /** The cell: the editor opens over it. */
  anchor: HTMLElement
  onClose: () => void
}

/** Opens the right editor for the property's type. */
export function CellEditor(props: EditorProps) {
  switch (props.property.type) {
    case 'select':
    case 'multiSelect':
    case 'status':
      return <OptionsEditor {...props} />
    case 'date':
      return <DateEditor {...props} />
    case 'checkbox':
      return null
    default:
      return <TextEditor {...props} />
  }
}

/** Over the cell itself, as wide as it. */
const overCell = (anchor: HTMLElement) => {
  const rect = anchor.getBoundingClientRect()
  return { anchor: { x: rect.left, y: rect.top - 4 }, width: Math.max(rect.width, 240) }
}

function TextEditor({ property, row, anchor, onClose }: EditorProps) {
  const isNumber = property.type === 'number'
  const value = rawValue(property, row)
  const initial = isNumber ? String(valueAs('number', value) ?? '') : (valueAs('text', value) as string)
  const draft = useRef(initial)
  const cancelled = useRef(false)
  const [place] = useState(() => overCell(anchor))

  // Saved when the editor closes, however it closes (Enter, Esc cancels, a click outside).
  useEffect(
    () => () => {
      if (cancelled.current || draft.current === initial) return
      const text = draft.current.trim()
      if (isNumber) {
        const number = Number(text.replace(',', '.'))
        void setRowValue(row.id, property.id, text && Number.isFinite(number) ? number : null)
      } else void setRowValue(row.id, property.id, property.id === TITLE_ID ? draft.current.trim() : draft.current)
    },
    [initial, isNumber, property.id, row.id],
  )

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement | HTMLInputElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      onClose()
    }
    if (event.key === 'Escape') cancelled.current = true
  }

  return (
    <Popover anchor={place.anchor} label={property.name} className="cell-editor" onClose={onClose}>
      <div style={{ width: place.width }}>
        {isNumber || property.type === 'title' ? (
          <input
            className="cell-input"
            aria-label={property.name}
            inputMode={isNumber ? 'decimal' : property.type === 'phone' ? 'tel' : undefined}
            defaultValue={initial}
            placeholder={property.type === 'title' ? 'Untitled' : undefined}
            autoFocus
            onFocus={(event) => event.currentTarget.select()}
            onChange={(event) => (draft.current = event.target.value)}
            onKeyDown={onKeyDown}
          />
        ) : (
          <textarea
            className="cell-input"
            aria-label={property.name}
            rows={Math.min(8, Math.max(1, initial.split('\n').length))}
            inputMode={property.type === 'phone' ? 'tel' : property.type === 'email' ? 'email' : property.type === 'url' ? 'url' : undefined}
            defaultValue={initial}
            autoFocus
            onChange={(event) => (draft.current = event.target.value)}
            onKeyDown={onKeyDown}
          />
        )}
      </div>
    </Popover>
  )
}

function DateEditor({ property, row, anchor, onClose }: EditorProps) {
  const value = valueAs('date', rawValue(property, row)) as DateValue | null
  const [place] = useState(() => overCell(anchor))
  const set = (next: DateValue | null) => void setRowValue(row.id, property.id, next)
  return (
    <Popover anchor={place.anchor} label={property.name} className="cell-editor date-editor" onClose={onClose}>
      <label className="date-field">
        <span>{value?.end !== undefined ? 'Start' : 'Date'}</span>
        <input
          type="date"
          value={value?.start ?? ''}
          autoFocus
          onChange={(event) => set(event.target.value ? { ...value, start: event.target.value } : null)}
        />
      </label>
      {value?.end !== undefined && (
        <label className="date-field">
          <span>End</span>
          <input type="date" value={value.end} min={value.start} onChange={(event) => set({ start: value.start, end: event.target.value || value.start })} />
        </label>
      )}
      <label className="date-toggle">
        <input
          type="checkbox"
          checked={value?.end !== undefined}
          disabled={!value}
          onChange={(event) => value && set(event.target.checked ? { start: value.start, end: value.start } : { start: value.start })}
        />
        End date
      </label>
      <button type="button" className="menu-item" disabled={!value} onClick={() => (set(null), onClose())}>
        <Icon name="close" />
        Clear
      </button>
    </Popover>
  )
}

function OptionsEditor({ property, row, database, anchor, onClose }: EditorProps) {
  const multi = property.type === 'multiSelect'
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<{ option: SelectOption; anchor: HTMLElement }>()
  const [place] = useState(() => overCell(anchor))
  // Kept here while the editor is open: the row's index catches up a moment after each save.
  const [ids, setIds] = useState(() => chosenOptions(property, row).map((o) => o.id))
  const options = property.options ?? []
  const chosen = ids.flatMap((id) => options.filter((o) => o.id === id))
  const text = query.trim()
  const shown = options.filter((o) => o.name.toLowerCase().includes(text.toLowerCase()))
  const canCreate = !!text && !options.some((o) => o.name.toLowerCase() === text.toLowerCase())

  const setChosen = (next: string[]) => {
    setIds(next)
    void setRowValue(row.id, property.id, multi ? next : (next[0] ?? null))
  }

  const choose = (option: SelectOption) => {
    if (multi) {
      setChosen(ids.includes(option.id) ? ids.filter((id) => id !== option.id) : [...ids, option.id])
      setQuery('')
    } else {
      void setRowValue(row.id, property.id, option.id)
      onClose()
    }
  }
  const create = () => {
    const option = addOption(database, property.id, text)
    if (option) choose(option)
  }
  const remove = (option: SelectOption) => setChosen(ids.filter((id) => id !== option.id))

  const groups = property.type === 'status' ? STATUS_GROUPS.map((g) => ({ ...g, options: shown.filter((o) => (o.group ?? 'todo') === g.id) })) : [{ id: '', name: '', options: shown }]

  return (
    <Popover anchor={place.anchor} label={property.name} className="cell-editor options-editor" onClose={onClose}>
      <div style={{ width: place.width }}>
        <div className="options-chosen">
          {chosen.map((option) => (
            <Tag key={option.id} option={option} onRemove={() => remove(option)} />
          ))}
          <input
            className="options-search"
            aria-label={`Search or create an option for ${property.name}`}
            placeholder={chosen.length ? '' : 'Search for an option…'}
            value={query}
            autoFocus
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                // The first option that matches, as in Notion; "Create" only when none does.
                if (text && shown[0]) choose(shown[0])
                else if (canCreate) create()
              }
              if (event.key === 'Backspace' && !query && chosen.length) remove(chosen[chosen.length - 1])
            }}
          />
        </div>
        <div className="options-hint">{property.type === 'status' ? 'Select an option' : 'Select an option or create one'}</div>
        <div className="options-list" role="listbox" aria-label="Options">
          {groups.map((group) => (
            <div key={group.id}>
              {group.name && <div className="options-group">{group.name}</div>}
              {group.options.map((option) => (
                <div key={option.id} className="option-row">
                  <button type="button" role="option" aria-selected={ids.includes(option.id)} className="option-pick" onClick={() => choose(option)}>
                    <Tag option={option} />
                  </button>
                  <button
                    type="button"
                    className="icon-button option-more"
                    aria-label={`Edit option ${option.name}`}
                    onClick={(event) => setEditing({ option, anchor: event.currentTarget })}
                  >
                    <Icon name="more" />
                  </button>
                </div>
              ))}
            </div>
          ))}
          {canCreate && (
            <button type="button" className="option-create" onClick={create}>
              Create <Tag option={{ id: '', name: text, color: 'default' }} />
            </button>
          )}
        </div>
      </div>
      {editing && (
        <OptionMenu
          option={editing.option}
          anchor={editing.anchor}
          onChange={(patch) => updateOption(database, property.id, editing.option.id, patch)}
          onDelete={() => {
            deleteOption(database, property.id, editing.option.id)
            setEditing(undefined)
          }}
          onClose={() => setEditing(undefined)}
        />
      )}
    </Popover>
  )
}

const colorNames: Record<TagColor, string> = {
  default: 'Default',
  gray: 'Gray',
  brown: 'Brown',
  orange: 'Orange',
  yellow: 'Yellow',
  green: 'Green',
  blue: 'Blue',
  purple: 'Purple',
  pink: 'Pink',
  red: 'Red',
}

/** Rename, delete and color of one option. */
export function OptionMenu({
  option,
  anchor,
  onChange,
  onDelete,
  onClose,
}: {
  option: SelectOption
  anchor: HTMLElement
  onChange: (patch: Partial<SelectOption>) => void
  onDelete: () => void
  onClose: () => void
}) {
  const [color, setColor] = useState(option.color)
  return (
    <Popover anchor={anchor} label={`Option ${option.name}`} className="menu option-menu" onClose={onClose}>
      <input
        className="menu-input"
        aria-label="Option name"
        defaultValue={option.name}
        autoFocus
        onBlur={(event) => event.target.value.trim() && event.target.value !== option.name && onChange({ name: event.target.value.trim() })}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur()
        }}
      />
      <button type="button" className="menu-item" onClick={onDelete}>
        <Icon name="trash" />
        Delete
      </button>
      <div className="menu-label">Colors</div>
      {TAG_COLORS.map((c) => (
        <button
          key={c}
          type="button"
          className="menu-item"
          aria-pressed={c === color}
          onClick={() => {
            setColor(c)
            onChange({ color: c })
          }}
        >
          <span className={`color-swatch tag-${c}`} />
          {colorNames[c]}
          {c === color && <Icon name="check" className="menu-check" />}
        </button>
      ))}
    </Popover>
  )
}
