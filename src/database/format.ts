import type { UiIconName } from '../components/icons/paths'
import type { PageRow } from '../db/database'
import { TITLE_ID, valueAs, type DateValue, type Property, type PropertyType, type PropValue, type SelectOption, type ViewType } from '../db/dbModel'

// How database values look (no components here: they are in cells.tsx).

export const typeIcons: Record<PropertyType, UiIconName> = {
  title: 'propTitle',
  text: 'propText',
  number: 'propNumber',
  select: 'propSelect',
  multiSelect: 'propMulti',
  status: 'propStatus',
  date: 'propDate',
  checkbox: 'checkbox',
  url: 'link',
  email: 'propEmail',
  phone: 'propPhone',
}

export const viewIcons: Record<ViewType, UiIconName> = { table: 'table', board: 'board', list: 'propMulti', calendar: 'propDate', timeline: 'timeline' }

/** `YYYY-MM-DD` as a local date. */
export function parseDay(day: string): Date | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day)
  if (!match) return undefined
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return Number.isNaN(date.getTime()) ? undefined : date
}

export function dayOf(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

/** "Mar 12", with the year when it isn't this year. */
export function formatDay(day: string, now = new Date()): string {
  const date = parseDay(day)
  if (!date) return day
  const options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }
  if (date.getFullYear() !== now.getFullYear()) options.year = 'numeric'
  return date.toLocaleDateString('en', options)
}

export function formatDate(value: DateValue): string {
  return value.end ? `${formatDay(value.start)} → ${formatDay(value.end)}` : formatDay(value.start)
}

export function formatNumber(value: number): string {
  return value.toLocaleString('en', { maximumFractionDigits: 10 })
}

/** A link that opens safely: web addresses get `https://` when they have no scheme. */
export function hrefOf(type: PropertyType, text: string): string | undefined {
  const value = text.trim()
  if (!value) return undefined
  if (type === 'email') return `mailto:${value}`
  if (type === 'phone') return `tel:${value.replace(/[^\d+]/g, '')}`
  if (type === 'url') return /^https?:\/\//i.test(value) ? value : `https://${value}`
  return undefined
}

/** A row's value of a property (the title is the page's title). */
export const rawValue = (property: Property, row: PageRow) => (property.id === TITLE_ID ? row.title : row.props?.[property.id])

/** The chosen options of a select, multi-select or status value, in the property's order. */
export function chosenOptions(property: Property, row: PageRow): SelectOption[] {
  const value = rawValue(property, row)
  const ids = property.type === 'multiSelect' ? (valueAs('multiSelect', value) as string[]) : [valueAs('select', value) as string]
  return (property.options ?? []).filter((o) => ids.includes(o.id))
}

export function isEmptyValue(value: PropValue | undefined): boolean {
  return value === undefined || value === null || value === '' || value === false || (Array.isArray(value) && value.length === 0)
}
