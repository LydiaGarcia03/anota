import type { PageRow } from '../db/database'
import { valueAs, type DateValue, type Filter, type FilterOp, type Property, type PropertyType, type PropValue, type SelectOption, type View } from '../db/dbModel'
import { rawValue } from './format'

// What a view shows: its filters, sorts and groups (src/db/dbModel.ts, View).

type Kind = 'text' | 'number' | 'option' | 'options' | 'date' | 'checkbox'

const kindOf = (type: PropertyType): Kind =>
  type === 'number'
    ? 'number'
    : type === 'select' || type === 'status'
      ? 'option'
      : type === 'multiSelect'
        ? 'options'
        : type === 'date'
          ? 'date'
          : type === 'checkbox'
            ? 'checkbox'
            : 'text'

/** The conditions offered for a type, the first one being the default. */
export const OPS_BY_KIND: Record<Kind, FilterOp[]> = {
  text: ['contains', 'notContains', 'is', 'isNot', 'isEmpty', 'isNotEmpty'],
  number: ['is', 'isNot', 'gt', 'lt', 'gte', 'lte', 'isEmpty', 'isNotEmpty'],
  option: ['is', 'isNot', 'isEmpty', 'isNotEmpty'],
  options: ['contains', 'notContains', 'isEmpty', 'isNotEmpty'],
  date: ['is', 'before', 'after', 'isEmpty', 'isNotEmpty'],
  checkbox: ['is'],
}

export const opsFor = (type: PropertyType) => OPS_BY_KIND[kindOf(type)]
export const filterKind = kindOf

export const opNames: Record<FilterOp, string> = {
  contains: 'contains',
  notContains: 'does not contain',
  is: 'is',
  isNot: 'is not',
  isEmpty: 'is empty',
  isNotEmpty: 'is not empty',
  gt: '>',
  lt: '<',
  gte: '≥',
  lte: '≤',
  before: 'is before',
  after: 'is after',
}

/** Whether the condition needs a value (not "is empty"). */
export const needsValue = (op: FilterOp) => op !== 'isEmpty' && op !== 'isNotEmpty'

function isEmpty(type: PropertyType, value: PropValue | undefined) {
  const kind = kindOf(type)
  if (kind === 'number') return valueAs('number', value) === null
  if (kind === 'options') return !(valueAs('multiSelect', value) as string[]).length
  if (kind === 'date') return !valueAs('date', value)
  if (kind === 'checkbox') return !value
  return !(valueAs('text', value) as string).trim()
}

function meets(filter: Filter, property: Property, row: PageRow): boolean {
  const value = rawValue(property, row)
  if (filter.op === 'isEmpty') return isEmpty(property.type, value)
  if (filter.op === 'isNotEmpty') return !isEmpty(property.type, value)
  const target = filter.value
  // A condition still without a value doesn't hide anything, as in Notion.
  if (target === undefined || target === '') return kindOf(property.type) === 'checkbox' ? !value : true
  switch (kindOf(property.type)) {
    case 'number': {
      const n = valueAs('number', value) as number | null
      const t = Number(target)
      if (n === null) return filter.op === 'isNot'
      return { is: n === t, isNot: n !== t, gt: n > t, lt: n < t, gte: n >= t, lte: n <= t }[filter.op as 'is'] ?? true
    }
    case 'option': {
      const id = valueAs('select', value) as string
      return filter.op === 'isNot' ? id !== target : id === target
    }
    case 'options': {
      const has = (valueAs('multiSelect', value) as string[]).includes(String(target))
      return filter.op === 'notContains' ? !has : has
    }
    case 'date': {
      const date = valueAs('date', value) as DateValue | null
      if (!date) return false
      const day = date.start
      return filter.op === 'before' ? day < String(target) : filter.op === 'after' ? day > String(target) : day === target
    }
    case 'checkbox':
      return (value === true) === (target === true)
    default: {
      const text = (valueAs('text', value) as string).toLowerCase()
      const t = String(target).toLowerCase()
      return { contains: text.includes(t), notContains: !text.includes(t), is: text === t, isNot: text !== t }[filter.op as 'is'] ?? true
    }
  }
}

/** A value to compare rows by; empty values sort last either way (`null`). */
function sortKey(property: Property, row: PageRow): string | number | null {
  const value = rawValue(property, row)
  if (isEmpty(property.type, value)) return null
  switch (kindOf(property.type)) {
    case 'number':
      return valueAs('number', value) as number
    case 'option': {
      const index = (property.options ?? []).findIndex((o) => o.id === value)
      return index < 0 ? null : index
    }
    case 'options': {
      const ids = valueAs('multiSelect', value) as string[]
      const index = Math.min(...ids.map((id) => (property.options ?? []).findIndex((o) => o.id === id)).filter((i) => i >= 0))
      return Number.isFinite(index) ? index : null
    }
    case 'date':
      return (valueAs('date', value) as DateValue).start
    case 'checkbox':
      return value === true ? 1 : 0
    default:
      return (valueAs('text', value) as string).toLowerCase()
  }
}

/** The rows the view shows, in its order (the rows' own order when it has no sort). */
export function viewRows(view: View, properties: Property[], rows: PageRow[]): PageRow[] {
  const byId = new Map(properties.map((p) => [p.id, p]))
  const filters = (view.filters ?? []).filter((f) => byId.has(f.propertyId))
  let list = filters.length ? rows.filter((row) => filters.every((f) => meets(f, byId.get(f.propertyId)!, row))) : rows
  const sorts = (view.sorts ?? []).filter((s) => byId.has(s.propertyId))
  if (sorts.length) {
    list = [...list].sort((a, b) => {
      for (const sort of sorts) {
        const property = byId.get(sort.propertyId)!
        const x = sortKey(property, a)
        const y = sortKey(property, b)
        if (x === y) continue
        if (x === null) return 1
        if (y === null) return -1
        const order = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'en', { numeric: true })
        if (order) return sort.direction === 'asc' ? order : -order
      }
      return 0
    })
  }
  return list
}

export interface Group {
  /** An option id, `checked` / `unchecked`, or '' for rows without a value. */
  key: string
  /** The option shown as the group's name, if any. */
  option?: SelectOption
  label: string
  rows: PageRow[]
}

/** The view's rows in groups, every option in its order (empty groups too), "No …" last. */
export function groupRows(property: Property, rows: PageRow[]): Group[] {
  if (property.type === 'checkbox') {
    return [
      { key: 'checked', label: 'Checked', rows: rows.filter((r) => r.props?.[property.id] === true) },
      { key: 'unchecked', label: 'Unchecked', rows: rows.filter((r) => r.props?.[property.id] !== true) },
    ]
  }
  const options = property.options ?? []
  const idsOf = (row: PageRow) => {
    const value = rawValue(property, row)
    return property.type === 'multiSelect' ? (valueAs('multiSelect', value) as string[]) : [valueAs('select', value) as string].filter(Boolean)
  }
  const known = new Set(options.map((o) => o.id))
  const groups: Group[] = options.map((option) => ({ key: option.id, option, label: option.name, rows: rows.filter((r) => idsOf(r).includes(option.id)) }))
  groups.push({ key: '', label: `No ${property.name}`, rows: rows.filter((r) => !idsOf(r).some((id) => known.has(id))) })
  return groups
}

/**
 * The values a new row gets so it shows where it was added: its group's value, and what the
 * view's filters ask for when that is one clear value (as Notion does).
 */
export function valuesForNewRow(view: View, properties: Property[], groupBy?: Property, groupKey?: string): Record<string, PropValue> {
  const values: Record<string, PropValue> = {}
  const byId = new Map(properties.map((p) => [p.id, p]))
  for (const filter of view.filters ?? []) {
    const property = byId.get(filter.propertyId)
    if (!property || property.id === 'title' || filter.value === undefined || filter.value === '') continue
    const kind = kindOf(property.type)
    if (filter.op === 'is' && kind === 'option') values[property.id] = String(filter.value)
    else if (filter.op === 'contains' && kind === 'options') values[property.id] = [String(filter.value)]
    else if (filter.op === 'is' && kind === 'checkbox') values[property.id] = filter.value === true
    else if (filter.op === 'is' && kind === 'number') values[property.id] = Number(filter.value)
    else if (filter.op === 'is' && kind === 'date') values[property.id] = { start: String(filter.value) }
    else if ((filter.op === 'is' || filter.op === 'contains') && kind === 'text') values[property.id] = String(filter.value)
  }
  if (groupBy && groupKey !== undefined) {
    if (groupBy.type === 'checkbox') values[groupBy.id] = groupKey === 'checked'
    else if (!groupKey) delete values[groupBy.id]
    else values[groupBy.id] = groupBy.type === 'multiSelect' ? [groupKey] : groupKey
  }
  return values
}

/** The value a row gets when it is moved to another group (board drag). */
export function valueForGroup(groupBy: Property, row: PageRow, from: string, to: string): PropValue {
  if (groupBy.type === 'checkbox') return to === 'checked'
  if (groupBy.type !== 'multiSelect') return to || null
  const ids = (valueAs('multiSelect', rawValue(groupBy, row)) as string[]).filter((id) => id !== from)
  return to && !ids.includes(to) ? [...ids, to] : ids
}
