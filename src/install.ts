import { useSyncExternalStore } from 'react'

// Installing the app (docs/roadmap.md, Phase 4). Chrome fires `beforeinstallprompt` when it
// considers the app installable; the event is kept so Settings can show Chrome's dialog.
// Imported by main.tsx: the event can fire before anything renders.

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export type InstallState = 'installed' | 'ready' | 'unavailable'

let promptEvent: InstallPromptEvent | undefined
let installed = window.matchMedia('(display-mode: standalone)').matches
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((listener) => listener())

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  promptEvent = event as InstallPromptEvent
  notify()
})

window.addEventListener('appinstalled', () => {
  installed = true
  promptEvent = undefined
  notify()
})

const getState = (): InstallState => (installed ? 'installed' : promptEvent ? 'ready' : 'unavailable')

export const useInstallState = () =>
  useSyncExternalStore((onChange) => {
    listeners.add(onChange)
    return () => listeners.delete(onChange)
  }, getState)

/** Shows Chrome's install dialog (only when the state is "ready"). */
export async function installApp(): Promise<void> {
  if (!promptEvent) return
  const event = promptEvent
  promptEvent = undefined
  await event.prompt()
  await event.userChoice
  notify()
}
