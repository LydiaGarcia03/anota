import { useOnline } from '../network'
import { syncNow, useSyncStatus } from '../sync/sync'
import { syncLine } from '../sync/syncText'
import { Icon } from './icons/Icon'

/**
 * The sync state at the foot of the sidebar (docs/mock/09-settings-sync.png). A tap syncs now,
 * which also opens Google's window when the access expired. Off: a link to Settings.
 */
export function SyncStatusLine({ settingsHref }: { settingsHref: string }) {
  const status = useSyncStatus()
  const online = useOnline()
  const line = syncLine(status, online)
  const className = `sync-line is-${line.tone}`
  if (!status.email) {
    return (
      <a className={className} href={settingsHref} draggable={false}>
        <Icon name={line.icon} size={16} />
        <span>{line.text}</span>
      </a>
    )
  }
  return (
    <button
      type="button"
      className={className}
      disabled={status.phase === 'syncing' || !online}
      title={status.error}
      onClick={() => void syncNow(true)}
    >
      <Icon name={line.icon} size={16} />
      <span>{line.text}</span>
    </button>
  )
}
