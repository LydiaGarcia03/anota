import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Icon } from '../components/icons/Icon'
import type { PageRow } from '../db/database'
import { setRowValue } from '../db/databases'
import { TITLE_ID } from '../db/dbModel'
import { openPage } from '../router'
import { CellView } from './cells'
import { addDays, daysBetween, monthTitle, monthWeeks, rowSpan, spanValue, today, WEEKDAYS } from './dates'
import { dayOf, formatDay, isEmptyValue, rawValue } from './format'
import { NoDateButton } from './NoDateButton'
import { RowMenu } from './RowMenu'
import type { ViewProps } from './viewProps'

/** Pixels the pointer must move before a press on an event becomes a drag. */
const DRAG_START = 4

/**
 * A database as a month calendar (docs/mock/07-database-calendar.png): weeks from Monday,
 * each row on the days of its date. A row is dragged to another day with the mouse.
 */
export function CalendarView({ view, properties, rows, editable, onNewRow }: ViewProps) {
  const dateBy = properties.find((p) => p.id === view.dateBy && p.type === 'date')
  const [month, setMonth] = useState(() => {
    const now = today()
    return new Date(now.getFullYear(), now.getMonth(), 1)
  })
  const [newId, setNewId] = useState<string>()
  const [menu, setMenu] = useState<{ row: PageRow; at: { x: number; y: number } }>()
  /** While an event is dragged: the row, the day it was grabbed on and the day under the pointer. */
  const [drag, setDrag] = useState<{ rowId: string; from: string; over?: string }>()
  const dragged = useRef(false)

  if (!dateBy) return <p className="db-empty">Choose a date property for this calendar: open the view’s settings with a click on its tab.</p>

  const shown = properties.filter((p) => p.id !== TITLE_ID && p.id !== dateBy.id && !view.hidden?.includes(p.id))
  const placed = rows.flatMap((row) => {
    const span = rowSpan(dateBy, row)
    return span ? [{ row, ...span }] : []
  })
  const undated = rows.filter((row) => !rowSpan(dateBy, row))
  const now = dayOf(today())

  /** A press on an event: a drag with the mouse once it moves, otherwise a click. */
  const press = (event: ReactPointerEvent, row: PageRow, day: string) => {
    dragged.current = false
    if (!editable || event.pointerType !== 'mouse' || event.button !== 0) return
    const x = event.clientX
    const y = event.clientY
    let over: string | undefined
    const move = (e: PointerEvent) => {
      if (!dragged.current && Math.hypot(e.clientX - x, e.clientY - y) < DRAG_START) return
      dragged.current = true
      over = (document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-day]') as HTMLElement | null)?.dataset.day
      setDrag({ rowId: row.id, from: day, over })
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      setDrag(undefined)
      const span = rowSpan(dateBy, row)
      const fromDay = new Date(`${day}T00:00`)
      const toDay = over && new Date(`${over}T00:00`)
      if (!dragged.current || !span || !toDay) return
      const shift = daysBetween(fromDay, toDay)
      if (shift) void setRowValue(row.id, dateBy.id, spanValue(addDays(span.start, shift), addDays(span.end, shift)))
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  const shiftMonth = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1))

  return (
    <div className={`db-calendar${drag ? ' is-dragging' : ''}`}>
      <div className="db-calendar-head">
        <h2 className="db-calendar-title">{monthTitle(month)}</h2>
        <div className="db-calendar-nav">
          <NoDateButton rows={undated} />
          <button type="button" className="icon-button" aria-label="Previous month" title="Previous month" onClick={() => shiftMonth(-1)}>
            <Icon name="back" />
          </button>
          <button type="button" className="text-button db-tool" onClick={() => setMonth(new Date(today().getFullYear(), today().getMonth(), 1))}>
            Today
          </button>
          <button type="button" className="icon-button" aria-label="Next month" title="Next month" onClick={() => shiftMonth(1)}>
            <Icon name="chevron" />
          </button>
        </div>
      </div>
      <div className="db-month" role="grid" aria-label={monthTitle(month)}>
        <div className="db-month-week db-month-weekdays" role="row">
          {WEEKDAYS.map((name) => (
            <div key={name} className="db-weekday" role="columnheader">
              {name}
            </div>
          ))}
        </div>
        {monthWeeks(month).map((week, index) => (
          <div key={index} className="db-month-week" role="row">
            {week.map((date, i) => {
              if (!date) return <div key={i} className="db-day is-outside" role="gridcell" />
              const day = dayOf(date)
              const events = placed.filter((e) => e.start <= date && e.end >= date)
              return (
                <div key={i} className={`db-day${drag?.over === day ? ' is-drop' : ''}`} role="gridcell" data-day={day} aria-label={formatDay(day)}>
                  <div className="db-day-head">
                    <span className={`db-day-number${day === now ? ' is-today' : ''}`}>{date.getDate()}</span>
                    {editable && (
                      <button
                        type="button"
                        className="icon-button db-day-add"
                        aria-label={`New page on ${formatDay(day)}`}
                        title="New page"
                        onClick={() => void onNewRow(undefined, { [dateBy.id]: { start: day } }).then(setNewId)}
                      >
                        <Icon name="plus" size={14} />
                      </button>
                    )}
                  </div>
                  {events.map(({ row }) =>
                    row.id === newId ? (
                      <input
                        key={row.id}
                        className="db-event db-event-input"
                        aria-label="Title"
                        placeholder="Type a name…"
                        autoFocus
                        onBlur={(event) => {
                          setNewId(undefined)
                          if (event.target.value.trim()) void setRowValue(row.id, TITLE_ID, event.target.value.trim())
                        }}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') event.currentTarget.blur()
                          if (event.key === 'Escape') setNewId(undefined)
                        }}
                      />
                    ) : (
                      <button
                        key={row.id}
                        type="button"
                        className={`db-event${drag?.rowId === row.id ? ' is-dragged' : ''}`}
                        onPointerDown={(event) => press(event, row, day)}
                        onClick={() => !dragged.current && openPage(row.id)}
                        onContextMenu={(event) => {
                          if (!editable) return
                          event.preventDefault()
                          setMenu({ row, at: { x: event.clientX, y: event.clientY } })
                        }}
                      >
                        <span className={row.title ? 'db-event-title' : 'db-event-title is-untitled'}>{row.title || 'Untitled'}</span>
                        {shown
                          .filter((p) => !isEmptyValue(rawValue(p, row)))
                          .map((property) => (
                            <span key={property.id} className="db-event-prop">
                              <CellView property={property} row={row} />
                            </span>
                          ))}
                      </button>
                    ),
                  )}
                </div>
              )
            })}
          </div>
        ))}
      </div>
      {menu && <RowMenu row={menu.row} at={menu.at} onClose={() => setMenu(undefined)} />}
    </div>
  )
}
