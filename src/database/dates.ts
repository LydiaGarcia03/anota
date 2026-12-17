import type { PageRow } from '../db/database'
import { valueAs, type DateValue, type Property, type TimelineScale } from '../db/dbModel'
import { dayOf, parseDay } from './format'

// Days for the calendar and the timeline. Days are local dates at midnight; `YYYY-MM-DD` in the data.

const DAY = 86_400_000

export function addDays(date: Date, days: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + days)
  return next
}

/** Whole days from `a` to `b` (rounded, so a change of daylight saving time doesn't count). */
export const daysBetween = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / DAY)

export const today = () => {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate())
}

/** The Monday on or before a day (weeks start on Monday, as in docs/mock/07-database-calendar.png). */
export const startOfWeek = (date: Date) => addDays(date, -((date.getDay() + 6) % 7))

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** The weeks of a month, Monday first; days of the other months are `undefined`. */
export function monthWeeks(month: Date): (Date | undefined)[][] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1)
  const weeks: (Date | undefined)[][] = []
  for (let start = startOfWeek(first); start.getMonth() === month.getMonth() || start < first; start = addDays(start, 7)) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDays(start, i)).map((day) => (day.getMonth() === month.getMonth() ? day : undefined)))
  }
  return weeks
}

export const monthTitle = (month: Date) => month.toLocaleDateString('en', { month: 'long', year: 'numeric' })

/** A row's dates in a property: start and end (the start when it has none, never before it). */
export function rowSpan(property: Property, row: PageRow): { start: Date; end: Date } | undefined {
  const value = valueAs('date', row.props?.[property.id]) as DateValue | null
  const start = value && parseDay(value.start)
  if (!start) return undefined
  const end = (value.end && parseDay(value.end)) || start
  return { start, end: end < start ? start : end }
}

/** The value of a span moved or resized: no end when it is one day. */
export function spanValue(start: Date, end: Date): DateValue {
  return end > start ? { start: dayOf(start), end: dayOf(end) } : { start: dayOf(start) }
}

export type DragMode = 'move' | 'start' | 'end'

/** A span moved by `delta` days, or one of its ends moved (never past the other). */
export function shiftSpan(span: { start: Date; end: Date }, mode: DragMode, delta: number) {
  if (!delta) return span
  if (mode === 'move') return { start: addDays(span.start, delta), end: addDays(span.end, delta) }
  if (mode === 'start') {
    const next = addDays(span.start, delta)
    return { start: next > span.end ? span.end : next, end: span.end }
  }
  const next = addDays(span.end, delta)
  return { start: span.start, end: next < span.start ? span.start : next }
}

/** Pixels per day of each timeline scale. */
export const SCALE_WIDTH: Record<TimelineScale, number> = { week: 56, month: 24, year: 4 }

/** Days shown before and after the rows' dates (and today). */
const SCALE_PAD: Record<TimelineScale, number> = { week: 21, month: 45, year: 180 }

/** The first and last day a timeline shows: every row's dates and today, with room around. */
export function timelineRange(spans: { start: Date; end: Date }[], scale: TimelineScale): { first: Date; days: number } {
  const now = today()
  let min = now
  let max = now
  for (const span of spans) {
    if (span.start < min) min = span.start
    if (span.end > max) max = span.end
  }
  const first = startOfWeek(addDays(min, -SCALE_PAD[scale]))
  return { first, days: daysBetween(first, addDays(max, SCALE_PAD[scale])) + 1 }
}
