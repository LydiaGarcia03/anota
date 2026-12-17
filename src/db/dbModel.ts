import * as Y from 'yjs'

// Databases (docs/architecture.md, "Databases"). A database is a page of kind `database`; its
// Y.Doc holds `schema` (property id → Property) and `views` (view id → View). Each row is a
// page inside it, whose Y.Doc holds `props` (property id → value). Values and definitions are
// plain JSON, replaced whole when they change.

export type PropertyType = 'title' | 'text' | 'number' | 'select' | 'multiSelect' | 'status' | 'date' | 'checkbox' | 'url' | 'email' | 'phone'

export const TAG_COLORS = ['default', 'gray', 'brown', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink', 'red'] as const
export type TagColor = (typeof TAG_COLORS)[number]

/** The three groups of a status property, as in Notion. */
export type StatusGroup = 'todo' | 'inProgress' | 'done'
export const STATUS_GROUPS: { id: StatusGroup; name: string }[] = [
  { id: 'todo', name: 'To-do' },
  { id: 'inProgress', name: 'In progress' },
  { id: 'done', name: 'Complete' },
]

export interface SelectOption {
  id: string
  name: string
  color: TagColor
  /** Status options only. */
  group?: StatusGroup
}

export interface Property {
  id: string
  name: string
  type: PropertyType
  /** Sorts the properties (fractional index, src/db/order.ts). The title is always first. */
  order: string
  /** Select, multi-select and status. */
  options?: SelectOption[]
}

/** A date property: `YYYY-MM-DD`, with an optional end. */
export interface DateValue {
  start: string
  end?: string
}

export type PropValue = string | number | boolean | string[] | DateValue | null

export type ViewType = 'table' | 'board' | 'list' | 'calendar' | 'timeline'

/** How much a timeline shows: one day is wide (week), medium (month) or narrow (year). */
export type TimelineScale = 'week' | 'month' | 'year'

export type FilterOp =
  | 'contains'
  | 'notContains'
  | 'is'
  | 'isNot'
  | 'isEmpty'
  | 'isNotEmpty'
  | 'gt'
  | 'lt'
  | 'gte'
  | 'lte'
  | 'before'
  | 'after'

/** One condition; a view shows the rows that meet all of them. */
export interface Filter {
  id: string
  propertyId: string
  op: FilterOp
  /** Text, a number, an option id, `YYYY-MM-DD` or a boolean, by type. */
  value?: string | number | boolean
}

export interface Sort {
  propertyId: string
  direction: 'asc' | 'desc'
}

export interface View {
  id: string
  name: string
  type: ViewType
  order: string
  /** Property ids hidden in this view. */
  hidden?: string[]
  /** Column widths in pixels, by property id. */
  widths?: Record<string, number>
  /** Property ids in this view's order; properties not listed follow in their own order. */
  columns?: string[]
  filters?: Filter[]
  sorts?: Sort[]
  /** Groups the rows by this property (board: its columns). */
  groupBy?: string
  /** Group keys folded (table) or hidden (board). */
  collapsed?: string[]
  /** The date property a calendar or timeline places rows by. */
  dateBy?: string
  scale?: TimelineScale
}

/** Types a view can group by. */
export const GROUPABLE: PropertyType[] = ['select', 'status', 'multiSelect', 'checkbox']

export const viewTypeNames: Record<ViewType, string> = { table: 'Table', board: 'Board', list: 'List', calendar: 'Calendar', timeline: 'Timeline' }

/** Views that place rows by a date. */
export const isDateView = (type: ViewType) => type === 'calendar' || type === 'timeline'

/** The title is a property too, kept in the page's `meta.title`. */
export const TITLE_ID = 'title'

export const schemaOf = (doc: Y.Doc) => doc.getMap<Property>('schema')
export const viewsOf = (doc: Y.Doc) => doc.getMap<View>('views')
export const propsOf = (doc: Y.Doc) => doc.getMap<PropValue>('props')

const byOrder = <T extends { order: string; id: string }>(a: T, b: T) => (a.order !== b.order ? (a.order < b.order ? -1 : 1) : a.id < b.id ? -1 : 1)

/** The properties in a view's order (the title first unless the view moved it). */
export function viewProperties(view: View, properties: Property[]): Property[] {
  if (!view.columns?.length) return properties
  const byId = new Map(properties.map((p) => [p.id, p]))
  const listed = view.columns.flatMap((id) => byId.get(id) ?? [])
  return [...listed, ...properties.filter((p) => !view.columns!.includes(p.id))]
}

/** The properties, the title first, then in their order. */
export function readProperties(doc: Y.Doc): Property[] {
  const list = [...schemaOf(doc).values()].filter((p) => p && typeof p.id === 'string')
  const title = list.find((p) => p.type === 'title') ?? { id: TITLE_ID, name: 'Name', type: 'title' as const, order: '' }
  return [title, ...list.filter((p) => p.type !== 'title').sort(byOrder)]
}

export function readViews(doc: Y.Doc): View[] {
  const list = [...viewsOf(doc).values()].filter((v) => v && typeof v.id === 'string').sort(byOrder)
  return list.length ? list : [{ id: 'default', name: 'Table', type: 'table', order: 'V' }]
}

/** A row's values for the index (`pages.props`). */
export function readProps(doc: Y.Doc): Record<string, PropValue> {
  return propsOf(doc).toJSON() as Record<string, PropValue>
}

export const typeNames: Record<PropertyType, string> = {
  title: 'Title',
  text: 'Text',
  number: 'Number',
  select: 'Select',
  multiSelect: 'Multi-select',
  status: 'Status',
  date: 'Date',
  checkbox: 'Checkbox',
  url: 'URL',
  email: 'Email',
  phone: 'Phone',
}

/** Types offered when adding a property, in Notion's order. */
export const NEW_PROPERTY_TYPES: PropertyType[] = ['text', 'number', 'select', 'multiSelect', 'status', 'date', 'checkbox', 'url', 'email', 'phone']

export function defaultStatusOptions(): SelectOption[] {
  return [
    { id: crypto.randomUUID(), name: 'Not started', color: 'default', group: 'todo' },
    { id: crypto.randomUUID(), name: 'In progress', color: 'blue', group: 'inProgress' },
    { id: crypto.randomUUID(), name: 'Done', color: 'green', group: 'done' },
  ]
}

/** A color for a new option: the next one not used yet, as Notion does. */
export function nextColor(options: SelectOption[]): TagColor {
  const used = new Set(options.map((o) => o.color))
  return TAG_COLORS.slice(1).find((c) => !used.has(c)) ?? TAG_COLORS[1 + (options.length % (TAG_COLORS.length - 1))]
}

/** Reads a value safely for its property type (values from another device may not match). */
export function valueAs(type: PropertyType, value: PropValue | undefined) {
  switch (type) {
    case 'number':
      return typeof value === 'number' && Number.isFinite(value) ? value : null
    case 'checkbox':
      return value === true
    case 'multiSelect':
      return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []
    case 'date':
      return value && typeof value === 'object' && !Array.isArray(value) && typeof value.start === 'string' ? value : null
    default:
      return typeof value === 'string' ? value : ''
  }
}
