import { registerSW } from 'virtual:pwa-register'
import { showToast } from './components/overlays'
import { saveAllNow } from './db/docs'

// Updates in the background (docs/roadmap.md, Phase 4). A new version is downloaded while
// the app is used, then applied when the app is hidden (switching apps, locking the phone),
// after every change is saved: the page never reloads under someone writing.

const CHECK_EVERY_MS = 60 * 60 * 1000
const VERSION_KEY = 'anota.version'

let waiting = false

const applyUpdate = registerSW({
  onNeedRefresh() {
    waiting = true
  },
  onRegisteredSW(_url, registration) {
    if (!registration) return
    const check = () => {
      if (navigator.onLine) void registration.update().catch(() => {})
    }
    setInterval(check, CHECK_EVERY_MS)
    window.addEventListener('online', check)
  },
})

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'hidden' || !waiting) return
  waiting = false
  void saveAllNow().then(() => applyUpdate(true))
})

/** After an update, says so once. */
export function announceUpdate() {
  const before = localStorage.getItem(VERSION_KEY)
  localStorage.setItem(VERSION_KEY, __APP__.version)
  if (before && before !== __APP__.version) showToast(`${__APP__.name} was updated to ${__APP__.version}`)
}
