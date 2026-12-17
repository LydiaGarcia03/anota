import { useState } from 'react'
import { PageIcon } from '../components/icons/Icon'
import { Popover } from '../components/Popover'
import type { PageRow } from '../db/database'
import { openPage } from '../router'

/** "No date (n)": the rows a calendar or timeline can't place, as in Notion. */
export function NoDateButton({ rows }: { rows: PageRow[] }) {
  const [anchor, setAnchor] = useState<HTMLElement>()
  if (!rows.length) return null
  return (
    <>
      <button type="button" className="text-button db-tool" aria-haspopup="menu" onClick={(event) => setAnchor(event.currentTarget)}>
        No date ({rows.length})
      </button>
      {anchor && (
        <Popover anchor={anchor} label="Pages without a date" className="menu" onClose={() => setAnchor(undefined)}>
          <div className="menu-label">Without a date</div>
          {rows.map((row) => (
            <button key={row.id} type="button" className="menu-item" onClick={() => openPage(row.id)}>
              <PageIcon icon={row.icon} />
              <span className={row.title ? undefined : 'is-untitled'}>{row.title || 'Untitled'}</span>
            </button>
          ))}
        </Popover>
      )}
    </>
  )
}
