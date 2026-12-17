import type * as Y from 'yjs'
import {
  defaultStatusOptions,
  isDateView,
  nextColor,
  propsOf,
  readProperties,
  readViews,
  schemaOf,
  TITLE_ID,
  typeNames,
  viewTypeNames,
  viewsOf,
  type PropertyType,
  type PropValue,
  type Property,
  type SelectOption,
  type View,
} from './dbModel'
import { changeDoc } from './docs'
import { orderBetween } from './order'
import { metaOf } from './pageMeta'
import { createPage, renamePage, type Placement } from './pages'

// Writes for databases (src/db/dbModel.ts). The schema and views are edited on the database's
// open Y.Doc; a row's values through `changeDoc`, which also updates the index.

/** A new full-page database, as Notion makes it: a Name column, a Tags column and a table view. */
export function createDatabase(placement: Placement, options: { linkInParent?: boolean; title?: string } = {}): Promise<string> {
  return createPage(placement, {
    ...options,
    kind: 'database',
    init: (doc) => {
      // A table icon, so a database looks like one in the tree (it can be changed).
      metaOf(doc).set('icon', 'icon:table:blue')
      const schema = schemaOf(doc)
      schema.set(TITLE_ID, { id: TITLE_ID, name: 'Name', type: 'title', order: '' })
      const tags = crypto.randomUUID()
      schema.set(tags, { id: tags, name: 'Tags', type: 'multiSelect', order: 'V', options: [] })
      const view = crypto.randomUUID()
      viewsOf(doc).set(view, { id: view, name: 'Table', type: 'table', order: 'V' })
    },
  })
}

/** Adds a row and returns its id. `after` places it below that row; `props` fills it. */
export function addRow(databaseId: string, options: { after?: string; title?: string; props?: Record<string, PropValue> } = {}) {
  return createPage(
    { parentId: databaseId, after: options.after },
    {
      title: options.title,
      init: (doc) => {
        for (const [id, value] of Object.entries(options.props ?? {})) propsOf(doc).set(id, value)
      },
    },
  )
}

/** Sets one value of a row (the title goes to the page's title). */
export function setRowValue(rowId: string, propertyId: string, value: PropValue) {
  if (propertyId === TITLE_ID) return renamePage(rowId, typeof value === 'string' ? value : '')
  return changeDoc(rowId, (doc) => {
    const props = propsOf(doc)
    const empty = value === null || value === '' || (Array.isArray(value) && !value.length) || value === false
    if (empty) props.delete(propertyId)
    else props.set(propertyId, value)
  })
}

// --- Schema ------------------------------------------------------------------------------

/** Adds a property after the last one and returns it. */
export function addProperty(doc: Y.Doc, type: PropertyType, name?: string): Property {
  const list = readProperties(doc)
  const used = new Set(list.map((p) => p.name))
  let label = name ?? typeNames[type]
  for (let n = 2; used.has(label); n++) label = `${name ?? typeNames[type]} ${n}`
  const property: Property = { id: crypto.randomUUID(), name: label, type, order: orderBetween(list.at(-1)?.order) }
  if (type === 'select' || type === 'multiSelect') property.options = []
  if (type === 'status') property.options = defaultStatusOptions()
  schemaOf(doc).set(property.id, property)
  return property
}

export function updateProperty(doc: Y.Doc, id: string, patch: Partial<Omit<Property, 'id'>>) {
  const current = readProperties(doc).find((p) => p.id === id)
  if (!current) return
  const next: Property = { ...current, ...patch }
  // Changing the type keeps the options when both types have them; status starts with its groups.
  if (patch.type && patch.type !== current.type) {
    const hasOptions = (t: PropertyType) => t === 'select' || t === 'multiSelect' || t === 'status'
    if (!hasOptions(patch.type)) delete next.options
    else if (patch.type === 'status') {
      next.options = (current.options?.length ? current.options : defaultStatusOptions()).map((o, i) => ({ ...o, group: o.group ?? (i === 0 ? 'todo' : 'inProgress') }))
    } else next.options = current.options ?? []
  }
  schemaOf(doc).set(id, next)
}

/** Deletes a property. Rows keep their old value, unseen: nothing is lost if it comes back from another device. */
export function deleteProperty(doc: Y.Doc, id: string) {
  if (id === TITLE_ID) return
  schemaOf(doc).delete(id)
}

/** Adds an option to a select, multi-select or status property and returns it. */
export function addOption(doc: Y.Doc, propertyId: string, name: string): SelectOption | undefined {
  const property = readProperties(doc).find((p) => p.id === propertyId)
  if (!property) return
  const options = property.options ?? []
  const option: SelectOption = { id: crypto.randomUUID(), name, color: nextColor(options) }
  if (property.type === 'status') option.group = 'todo'
  updateProperty(doc, propertyId, { options: [...options, option] })
  return option
}

export function updateOption(doc: Y.Doc, propertyId: string, optionId: string, patch: Partial<Omit<SelectOption, 'id'>>) {
  const property = readProperties(doc).find((p) => p.id === propertyId)
  if (!property?.options) return
  updateProperty(doc, propertyId, { options: property.options.map((o) => (o.id === optionId ? { ...o, ...patch } : o)) })
}

/** Rows that still point to a deleted option just don't show it. */
export function deleteOption(doc: Y.Doc, propertyId: string, optionId: string) {
  const property = readProperties(doc).find((p) => p.id === propertyId)
  if (!property?.options) return
  updateProperty(doc, propertyId, { options: property.options.filter((o) => o.id !== optionId) })
}

// --- Views ---------------------------------------------------------------------------------

export function updateView(doc: Y.Doc, id: string, patch: Partial<Omit<View, 'id'>>) {
  const current = readViews(doc).find((v) => v.id === id)
  if (!current) return
  const next = { ...current, ...patch }
  // `undefined` would be stored as a key without value: drop it.
  for (const key of Object.keys(next) as (keyof View)[]) if (next[key] === undefined) delete next[key]
  viewsOf(doc).set(id, next)
}

/** The property a board groups by when none is chosen: the first status or select. */
export function defaultGroupBy(doc: Y.Doc): string | undefined {
  const properties = readProperties(doc)
  return (properties.find((p) => p.type === 'status') ?? properties.find((p) => p.type === 'select'))?.id
}

/**
 * The date property a calendar or timeline places rows by: the first date property, or a new
 * "Date" one when the database has none (as Notion does).
 */
export function dateByFor(doc: Y.Doc): string {
  const existing = readProperties(doc).find((p) => p.type === 'date')
  return existing?.id ?? addProperty(doc, 'date', 'Date').id
}

/**
 * Adds a view after the others and returns its id. A board gets a property to group by; a
 * calendar or timeline a date property, and shows only the title at first (as in Notion).
 */
export function addView(doc: Y.Doc, type: View['type'], copyOf?: View): string {
  const views = readViews(doc)
  const id = crypto.randomUUID()
  const base: View = copyOf ? { ...structuredClone(copyOf), name: `${copyOf.name} copy` } : { id, name: viewTypeNames[type], type, order: '' }
  const view: View = { ...base, id, order: orderBetween(views.at(-1)?.order) }
  if (view.type === 'board' && !view.groupBy) view.groupBy = defaultGroupBy(doc)
  doc.transact(() => {
    if (isDateView(view.type) && !view.dateBy) {
      view.dateBy = dateByFor(doc)
      if (!copyOf) view.hidden = readProperties(doc).filter((p) => p.id !== TITLE_ID).map((p) => p.id)
    }
    // The default view of an old database is not stored yet: store it, so it stays.
    for (const v of views) if (!viewsOf(doc).has(v.id)) viewsOf(doc).set(v.id, v)
    viewsOf(doc).set(id, view)
  })
  return id
}

/** Deletes a view; the last one stays. */
export function deleteView(doc: Y.Doc, id: string) {
  if (readViews(doc).length > 1) viewsOf(doc).delete(id)
}
