import { useState } from 'react'
import { Icon, PageIcon } from '../components/icons/Icon'
import type { PageRow } from '../db/database'
import { updateView } from '../db/databases'
import { TITLE_ID } from '../db/dbModel'
import { openPage } from '../router'
import { CellView } from './cells'
import { isEmptyValue, rawValue } from './format'
import { GroupHeader } from './GroupHeader'
import { groupRows, type Group } from './query'
import { RowMenu } from './RowMenu'
import type { ViewProps } from './viewProps'

/** A database as a list: one line per row, its title on the left and the shown properties on the right. */
export function ListView({ database, view, properties, rows, editable, onNewRow }: ViewProps) {
  const [menu, setMenu] = useState<{ row: PageRow; at: { x: number; y: number } }>()
  const groupBy = view.groupBy ? properties.find((p) => p.id === view.groupBy) : undefined
  const shown = properties.filter((p) => p.id !== TITLE_ID && p.type !== 'checkbox' && !view.hidden?.includes(p.id))
  const groups: Group[] = groupBy ? groupRows(groupBy, rows) : [{ key: '', label: '', rows }]
  const collapsed = new Set(view.collapsed ?? [])

  const list = (group: Group) => (
    <ul className="db-list">
      {group.rows.map((row) => (
        <li
          key={row.id}
          onContextMenu={(event) => {
            if (!editable) return
            event.preventDefault()
            setMenu({ row, at: { x: event.clientX, y: event.clientY } })
          }}
        >
          <button type="button" className="db-list-row" onClick={() => openPage(row.id)}>
            <PageIcon icon={row.icon} />
            <span className={row.title ? 'db-list-title' : 'db-list-title is-untitled'}>{row.title || 'Untitled'}</span>
            <span className="db-list-props">
              {shown
                .filter((p) => !isEmptyValue(rawValue(p, row)))
                .map((property) => (
                  <CellView key={property.id} property={property} row={row} />
                ))}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )

  const newRow = (group: Group) =>
    editable && (
      <button type="button" className="db-new-row" onClick={() => void onNewRow(groupBy ? group.key : undefined).then(openPage)}>
        <Icon name="plus" />
        New page
      </button>
    )

  return (
    <div className="db-list-view">
      {groupBy
        ? groups.map((group) => {
            const toggle = () => {
              const next = new Set(collapsed)
              if (next.has(group.key)) next.delete(group.key)
              else next.add(group.key)
              updateView(database, view.id, { collapsed: [...next] })
            }
            return (
              <section key={group.key} className="db-group" aria-label={group.label}>
                <GroupHeader group={group} collapsed={collapsed.has(group.key)} onToggle={toggle} />
                {!collapsed.has(group.key) && (
                  <>
                    {list(group)}
                    {newRow(group)}
                  </>
                )}
              </section>
            )
          })
        : (
            <>
              {list(groups[0])}
              {newRow(groups[0])}
            </>
          )}
      {menu && <RowMenu row={menu.row} at={menu.at} onClose={() => setMenu(undefined)} />}
    </div>
  )
}
