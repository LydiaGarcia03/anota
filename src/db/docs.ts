import * as Y from 'yjs'
import { notifyLocalChange } from './changes'
import { db } from './database'
import { pageRowOf } from './pageMeta'

// Every open page has one Y.Doc in memory, shared by the editor, the title and the sidebar.
// Changes are saved about 500 ms after the last one, and at once when the app is hidden
// (docs/architecture.md, "Saving"). Other tabs of this browser receive each change.

const SAVE_DELAY_MS = 500
/** Updates that are already stored: they don't need saving again. */
const FROM_STORAGE = Symbol('anota.fromStorage')
/** Updates from another tab: that tab saves them. */
const FROM_TAB = Symbol('anota.fromTab')

interface Entry {
  doc: Y.Doc
  refs: number
  ready: Promise<void>
  dirty: boolean
  timer?: ReturnType<typeof setTimeout>
  saving: Promise<void>
  /** Deleted forever: never saved again. */
  forgotten?: boolean
}

type TabMessage = { pageId: string; update: Uint8Array } | { forget: string[] }

const entries = new Map<string, Entry>()
const channel = 'BroadcastChannel' in window ? new BroadcastChannel('anota.docs') : undefined

channel?.addEventListener('message', (event: MessageEvent<TabMessage>) => {
  if ('forget' in event.data) return forgetHere(event.data.forget)
  const entry = entries.get(event.data.pageId)
  if (entry) Y.applyUpdate(entry.doc, event.data.update, FROM_TAB)
})

/** Returns the saves that were running, to wait for before deleting. */
function forgetHere(pageIds: string[]): Promise<void>[] {
  const running: Promise<void>[] = []
  for (const pageId of pageIds) {
    const entry = entries.get(pageId)
    if (!entry) continue
    if (entry.timer) clearTimeout(entry.timer)
    entry.forgotten = true
    entry.dirty = false
    entries.delete(pageId)
    running.push(entry.saving)
  }
  return running
}

/**
 * Drops pages about to be deleted forever from memory, in this tab and the others, so no
 * save brings them back. Resolves when this tab's running saves are done.
 */
export async function forgetDocs(pageIds: string[]): Promise<void> {
  channel?.postMessage({ forget: pageIds } satisfies TabMessage)
  await Promise.all(forgetHere(pageIds))
}

function createEntry(pageId: string, load: boolean): Entry {
  const doc = new Y.Doc()
  const entry: Entry = { doc, refs: 0, ready: Promise.resolve(), dirty: false, saving: Promise.resolve() }
  if (load) {
    entry.ready = db.docs.get(pageId).then((stored) => {
      if (stored) Y.applyUpdate(doc, stored.update, FROM_STORAGE)
    })
  }
  doc.on('update', (update: Uint8Array, origin: unknown) => {
    if (origin === FROM_STORAGE || origin === FROM_TAB || entry.forgotten) return
    channel?.postMessage({ pageId, update } satisfies TabMessage)
    entry.dirty = true
    if (entry.timer) clearTimeout(entry.timer)
    entry.timer = setTimeout(() => void save(pageId, entry), SAVE_DELAY_MS)
  })
  entries.set(pageId, entry)
  return entry
}

/** Writes the Y.Doc, then the `pages` index derived from it, in one transaction. */
function save(pageId: string, entry: Entry): Promise<void> {
  if (entry.timer) clearTimeout(entry.timer)
  entry.timer = undefined
  if (!entry.dirty || entry.forgotten) return entry.saving
  entry.dirty = false
  // Chained, so two saves of the same page never overlap.
  entry.saving = entry.saving
    .then(() =>
      db.transaction('rw', db.docs, db.pages, async () => {
        // Deleted forever while this save was waiting.
        if (entry.forgotten) return
        // Merge what is stored first, so a save from another tab is never overwritten.
        const stored = await db.docs.get(pageId)
        if (stored) Y.applyUpdate(entry.doc, stored.update, FROM_STORAGE)
        const now = Date.now()
        await db.docs.put({ pageId, update: Y.encodeStateAsUpdate(entry.doc), updatedAt: now })
        await db.pages.put(pageRowOf(pageId, entry.doc, now))
      }),
    )
    .then(notifyLocalChange)
    .catch((error: unknown) => {
      // The changes stay in memory and are saved with the next change or when the app is hidden.
      entry.dirty = true
      console.error('Saving a page failed', error)
    })
  return entry.saving
}

/** Opens a page's Y.Doc (shared while open). Call `releaseDoc` when done. */
export async function acquireDoc(pageId: string): Promise<Y.Doc> {
  const entry = entries.get(pageId) ?? createEntry(pageId, true)
  entry.refs++
  await entry.ready
  return entry.doc
}

/** Saves pending changes and, when nobody uses the page anymore, frees it. */
export async function releaseDoc(pageId: string): Promise<void> {
  const entry = entries.get(pageId)
  if (!entry) return
  entry.refs--
  await save(pageId, entry)
  // A page whose save failed stays in memory, to be saved with the others when the app is hidden.
  if (entry.refs <= 0 && !entry.dirty && entries.get(pageId) === entry) {
    entries.delete(pageId)
    entry.doc.destroy()
  }
}

/** Runs `change` on a page's Y.Doc, opening it if needed, and saves at once. */
export async function changeDoc(pageId: string, change: (doc: Y.Doc) => void): Promise<void> {
  const doc = await acquireDoc(pageId)
  try {
    change(doc)
  } finally {
    await releaseDoc(pageId)
  }
}

/** Creates a new page's Y.Doc, lets `init` fill it, and saves it at once. */
export async function createDoc(pageId: string, init: (doc: Y.Doc) => void): Promise<void> {
  const entry = createEntry(pageId, false)
  entry.refs++
  init(entry.doc)
  await releaseDoc(pageId)
}

function saveAll() {
  for (const [pageId, entry] of entries) void save(pageId, entry)
}

/** Saves every pending change now, e.g. before a backup reads the stored docs. */
export async function saveAllNow(): Promise<void> {
  await Promise.all([...entries].map(([pageId, entry]) => save(pageId, entry)))
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') saveAll()
})
window.addEventListener('pagehide', saveAll)
