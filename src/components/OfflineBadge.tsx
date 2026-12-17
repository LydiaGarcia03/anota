import { useOnline } from '../network'
import { Icon } from './icons/Icon'

/** Shown while there is no internet; everything but sync keeps working. */
export function OfflineBadge() {
  const online = useOnline()
  if (online) return null
  return (
    <span className="offline-badge" role="status" title="You’re offline. Changes are saved on this device.">
      <Icon name="offline" size={14} />
      Offline
    </span>
  )
}
