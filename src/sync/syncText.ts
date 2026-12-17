import type { UiIconName } from '../components/icons/paths'
import type { SyncStatus } from './sync'

/** "just now", "5 min ago", "3 h ago", or the date. */
export function timeAgo(time: number, now = Date.now()): string {
  const minutes = Math.floor((now - time) / 60_000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes} min ago`
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)} h ago`
  return new Date(time).toLocaleDateString('en', { day: 'numeric', month: 'short' })
}

/** The one-line sync state, as the sidebar footer and Settings show it. */
export function syncLine(status: SyncStatus, online: boolean): { icon: UiIconName; text: string; tone: 'ok' | 'muted' | 'warn' } {
  if (!status.email) return { icon: 'cloud', text: 'Not synced', tone: 'muted' }
  if (status.phase === 'signin') return { icon: 'cloud', text: 'Sync paused · Sign in', tone: 'warn' }
  if (status.phase === 'error') return { icon: 'cloud', text: 'Sync failed · Try again', tone: 'warn' }
  if (status.phase === 'syncing') return { icon: 'sync', text: 'Syncing…', tone: 'muted' }
  if (!online) return { icon: 'offline', text: status.pending ? 'Offline · changes wait here' : 'Offline', tone: 'muted' }
  if (status.pending) return { icon: 'cloud', text: 'Changes waiting to sync', tone: 'muted' }
  return { icon: 'cloudCheck', text: 'Synced to Google Drive', tone: 'ok' }
}
