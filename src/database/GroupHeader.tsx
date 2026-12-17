import { Icon } from '../components/icons/Icon'
import { Tag } from './cells'
import type { Group } from './query'

/** A group's name (its option as a tag) and how many rows it has, with a fold toggle. */
export function GroupHeader({ group, collapsed, onToggle }: { group: Group; collapsed?: boolean; onToggle?: () => void }) {
  const name = group.option ? <Tag option={group.option} /> : <span className="db-group-name">{group.label}</span>
  return (
    <div className="db-group-head">
      {onToggle ? (
        <button type="button" className="db-group-toggle" aria-expanded={!collapsed} aria-label={`${collapsed ? 'Show' : 'Hide'} ${group.label}`} onClick={onToggle}>
          <Icon name="chevron" size={14} className={collapsed ? undefined : 'is-open'} />
          {name}
        </button>
      ) : (
        name
      )}
      <span className="db-group-count">{group.rows.length}</span>
    </div>
  )
}
