import { Icon } from '../components/icons/Icon'
import { moveToTrash } from '../components/pageActions'
import { Menu } from '../components/Popover'
import type { PageRow } from '../db/database'
import { openPage } from '../router'

/** Right click on a row or card: open it, add one below, move it to the trash. */
export function RowMenu({ row, at, onInsertBelow, onClose }: { row: PageRow; at: { x: number; y: number }; onInsertBelow?: () => void; onClose: () => void }) {
  return (
    <Menu
      anchor={at}
      label={`Actions for ${row.title || 'Untitled'}`}
      onClose={onClose}
      actions={[
        { label: 'Open', icon: <Icon name="openFull" />, onSelect: () => openPage(row.id) },
        ...(onInsertBelow ? [{ label: 'Insert below', icon: <Icon name="plus" />, onSelect: onInsertBelow }] : []),
        { label: 'Move to Trash', icon: <Icon name="trash" />, onSelect: () => void moveToTrash(row.id) },
      ]}
    />
  )
}
