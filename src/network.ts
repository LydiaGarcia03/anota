import { useSyncExternalStore } from 'react'

// Whether the device is online (docs/roadmap.md, Phase 4: offline notice). Everything but
// sync works offline, so this only informs.

const subscribe = (onChange: () => void) => {
  window.addEventListener('online', onChange)
  window.addEventListener('offline', onChange)
  return () => {
    window.removeEventListener('online', onChange)
    window.removeEventListener('offline', onChange)
  }
}

export const useOnline = () => useSyncExternalStore(subscribe, () => navigator.onLine)
