// "Something changed on this device": a page saved, a page deleted forever, a photo added.
// Drive sync listens to send it (src/sync/sync.ts). Sync's own writes are marked, so they
// don't start another sync.

const listeners = new Set<() => void>()
let fromSync = 0

export function onLocalChange(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function notifyLocalChange() {
  if (fromSync) return
  listeners.forEach((listener) => listener())
}

/** Runs a write that comes from Drive: it isn't a change to send back. */
export async function writingFromSync<T>(write: () => Promise<T>): Promise<T> {
  fromSync++
  try {
    return await write()
  } finally {
    fromSync--
  }
}
