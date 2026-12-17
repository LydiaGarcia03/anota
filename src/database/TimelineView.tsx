import { useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Icon } from '../components/icons/Icon'
import type { PageRow } from '../db/database'
import { setRowValue, updateView } from '../db/databases'
import { TITLE_ID, type TimelineScale } from '../db/dbModel'
import { openPage } from '../router'
import { CellView } from './cells'
import { addDays, daysBetween, rowSpan, SCALE_WIDTH, shiftSpan, spanValue, timelineRange, today, type DragMode } from './dates'
import { dayOf, isEmptyValue, rawValue } from './format'
import { NoDateButton } from './NoDateButton'
import { RowMenu } from './RowMenu'
import type { ViewProps } from './viewProps'

const SCALES: TimelineScale[] = ['week', 'month', 'year']
const scaleNames: Record<TimelineScale, string> = { week: 'Week', month: 'Month', year: 'Year' }

/**
 * A database as a timeline (Notion's Gantt): one lane per row with a bar from its start to its
 * end. With the mouse, a bar is dragged to move it and its edges to change its dates.
 */
export function TimelineView({ database, view, properties, rows, editable, onNewRow }: ViewProps) {
  const dateBy = properties.find((p) => p.id === view.dateBy && p.type === 'date')
  const scale = view.scale ?? 'month'
  const px = SCALE_WIDTH[scale]
  const scroller = useRef<HTMLDivElement>(null)
  const [drag, setDrag] = useState<{ rowId: string; mode: DragMode; delta: number }>()
  const [newId, setNewId] = useState<string>()
  const [menu, setMenu] = useState<{ row: PageRow; at: { x: number; y: number } }>()
  const dragged = useRef(false)

  const placed = dateBy
    ? rows.flatMap((row) => {
        const span = rowSpan(dateBy, row)
        return span ? [{ row, ...span }] : []
      })
    : []
  const { first, days } = timelineRange(placed, scale)
  const todayOffset = daysBetween(first, today())

  const scrollToToday = () => {
    const node = scroller.current
    if (node) node.scrollLeft = todayOffset * px - node.clientWidth / 3
  }
  // Opens on today, and again when the scale changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(scrollToToday, [scale])

  if (!dateBy) return <p className="db-empty">Choose a date property for this timeline: open the view’s settings with a click on its tab.</p>

  const shown = properties.filter((p) => p.id !== TITLE_ID && p.id !== dateBy.id && !view.hidden?.includes(p.id))
  const undated = rows.filter((row) => !rowSpan(dateBy, row))

  /** The span as it is drawn: moved or stretched while dragged. */
  const drawn = (rowId: string, start: Date, end: Date) => (drag?.rowId === rowId ? shiftSpan({ start, end }, drag.mode, drag.delta) : { start, end })

  const press = (event: ReactPointerEvent, row: PageRow, mode: DragMode) => {
    dragged.current = false
    if (!editable || event.pointerType !== 'mouse' || event.button !== 0) return
    event.stopPropagation()
    const x = event.clientX
    let delta = 0
    const move = (e: PointerEvent) => {
      delta = Math.round((e.clientX - x) / px)
      if (!dragged.current && Math.abs(e.clientX - x) < 4) return
      dragged.current = true
      setDrag({ rowId: row.id, mode, delta })
    }
    const up = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      setDrag(undefined)
      const span = rowSpan(dateBy, row)
      if (!dragged.current || !delta || !span) return
      const next = shiftSpan(span, mode, delta)
      void setRowValue(row.id, dateBy.id, spanValue(next.start, next.end))
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
  }

  // Each month's name stays in view while the month is (it sticks to the left edge).
  const months: { left: number; width: number; label: string }[] = []
  for (let day = new Date(first.getFullYear(), first.getMonth(), 1); daysBetween(first, day) < days; day = new Date(day.getFullYear(), day.getMonth() + 1, 1)) {
    const start = Math.max(0, daysBetween(first, day))
    const end = Math.min(days, daysBetween(first, new Date(day.getFullYear(), day.getMonth() + 1, 1)))
    months.push({ left: start * px, width: (end - start) * px, label: day.toLocaleDateString('en', { month: scale === 'year' ? 'short' : 'long', year: 'numeric' }) })
  }

  return (
    <div className={`db-timeline is-${scale}${drag ? ' is-dragging' : ''}`}>
      <div className="db-calendar-head">
        <div className="db-calendar-nav">
          <NoDateButton rows={undated} />
          <select className="db-scale" aria-label="Scale" value={scale} disabled={!editable} onChange={(event) => updateView(database, view.id, { scale: event.target.value as TimelineScale })}>
            {SCALES.map((s) => (
              <option key={s} value={s}>
                {scaleNames[s]}
              </option>
            ))}
          </select>
          <button type="button" className="text-button db-tool" onClick={scrollToToday}>
            Today
          </button>
        </div>
      </div>
      <div className="db-timeline-scroll" ref={scroller}>
        <div className="db-timeline-canvas" style={{ width: days * px, ['--day' as string]: `${px}px` }}>
          <div className="db-timeline-months" aria-hidden="true">
            {months.map((m) => (
              <div key={m.left} className="db-timeline-month" style={{ left: m.left, width: m.width }}>
                <span>{m.label}</span>
              </div>
            ))}
          </div>
          {scale !== 'year' && (
            <div className="db-timeline-days" aria-hidden="true">
              {Array.from({ length: days }, (_, i) => {
                const day = addDays(first, i)
                return (
                  <span key={i} style={{ left: i * px, width: px }} className={i === todayOffset ? 'is-today' : day.getDay() % 6 === 0 ? 'is-weekend' : undefined}>
                    {scale === 'week' ? `${day.toLocaleDateString('en', { weekday: 'short' })} ${day.getDate()}` : day.getDate()}
                  </span>
                )
              })}
            </div>
          )}
          <div className="db-lanes">
            <div className="db-today-line" style={{ left: (todayOffset + 0.5) * px }} aria-hidden="true" />
            {placed.map(({ row, start, end }) => {
              const span = drawn(row.id, start, end)
              const left = daysBetween(first, span.start) * px
              const width = (daysBetween(span.start, span.end) + 1) * px
              return (
                <div key={row.id} className="db-lane">
                  {row.id === newId ? (
                    <input
                      className="db-span db-span-input"
                      style={{ left, minWidth: Math.max(width, 160) }}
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
                    <div
                      className={`db-span${drag?.rowId === row.id ? ' is-dragged' : ''}`}
                      style={{ left, width }}
                      onContextMenu={(event) => {
                        if (!editable) return
                        event.preventDefault()
                        setMenu({ row, at: { x: event.clientX, y: event.clientY } })
                      }}
                    >
                      <button
                        type="button"
                        className="db-span-body"
                        title={row.title || 'Untitled'}
                        onPointerDown={(event) => press(event, row, 'move')}
                        onClick={() => !dragged.current && openPage(row.id)}
                      >
                        <span className={row.title ? 'db-span-title' : 'db-span-title is-untitled'}>{row.title || 'Untitled'}</span>
                        {shown
                          .filter((p) => !isEmptyValue(rawValue(p, row)))
                          .map((property) => (
                            <span key={property.id} className="db-span-prop">
                              <CellView property={property} row={row} />
                            </span>
                          ))}
                      </button>
                      {editable && (
                        <>
                          <span className="db-span-edge is-start" aria-hidden="true" onPointerDown={(event) => press(event, row, 'start')} />
                          <span className="db-span-edge is-end" aria-hidden="true" onPointerDown={(event) => press(event, row, 'end')} />
                        </>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </div>
      {editable && (
        <button type="button" className="db-new-row" onClick={() => void onNewRow(undefined, { [dateBy.id]: { start: dayOf(today()) } }).then(setNewId)}>
          <Icon name="plus" />
          New page
        </button>
      )}
      {menu && <RowMenu row={menu.row} at={menu.at} onClose={() => setMenu(undefined)} />}
    </div>
  )
}
