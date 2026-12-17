import * as Y from 'yjs'
import { writingFromSync } from './changes'
import { db, type StoredPhoto, type SyncRecord } from './database'
import { changeDoc, forgetDocs, saveAllNow } from './docs'

// What Drive sync (src/sync/sync.ts) reads and writes on the device. Every write here is
// marked as coming from sync, so it doesn't start another one.

export interface LocalDocInfo {
  updatedAt: number
}

/** Saves pending edits, then lists every stored page with when it last changed. */
export async function localDocs(): Promise<Map<string, LocalDocInfo>> {
  await saveAllNow()
  const docs = new Map<string, LocalDocInfo>()
  await db.docs.each((doc) => docs.set(doc.pageId, { updatedAt: doc.updatedAt }))
  return docs
}

/** The page's stored Y.Doc as one update, with when it was saved. */
export async function readDoc(pageId: string) {
  const stored = await db.docs.get(pageId)
  return stored ? { update: stored.update, updatedAt: stored.updatedAt } : undefined
}

/**
 * Merges a page from Drive into this device (a new page is created). Yjs merges both sides,
 * so nothing written here is lost. Returns the page's `updatedAt` afterwards.
 */
export async function mergeFromDrive(pageId: string, update: Uint8Array): Promise<number> {
  // Checked first: a damaged file must not reach the page.
  Y.applyUpdate(new Y.Doc(), update)
  await writingFromSync(() => changeDoc(pageId, (doc) => Y.applyUpdate(doc, update)))
  return (await db.docs.get(pageId))?.updatedAt ?? 0
}

/** Deletes pages that another device deleted forever (the parent's link was removed there). */
export async function deleteFromDrive(pageIds: string[]): Promise<void> {
  if (!pageIds.length) return
  await forgetDocs(pageIds)
  const now = Date.now()
  await db.transaction('rw', db.docs, db.pages, db.deleted, async () => {
    await db.docs.bulkDelete(pageIds)
    await db.pages.bulkDelete(pageIds)
    await db.deleted.bulkPut(pageIds.map((id) => ({ id, deletedAt: now })))
  })
}

export const deletedPages = () => db.deleted.toArray()

export async function addDeleted(entries: { id: string; deletedAt: number }[]): Promise<void> {
  await db.deleted.bulkPut(entries)
}

/** A page deleted here came back from another device: it is no longer deleted. */
export async function forgetDeleted(pageIds: string[]): Promise<void> {
  await db.deleted.bulkDelete(pageIds)
}

/**
 * Ids of the photos the pages on this device show (Trash included). `complete` is false while
 * some row was saved before rows listed their photos: then no photo may be called unused.
 */
export async function usedPhotoIds(): Promise<{ used: Set<string>; complete: boolean }> {
  const used = new Set<string>()
  let complete = true
  await db.pages.each((row) => {
    if (!row.photos) complete = false
    row.photos?.forEach((id) => used.add(id))
  })
  return { used, complete }
}

export const photoIds = async () => new Set(await db.photos.toCollection().primaryKeys())
export const getPhoto = (id: string) => db.photos.get(id)

export async function putPhoto(photo: StoredPhoto): Promise<void> {
  await db.photos.put(photo)
}

export const syncRecords = async () => new Map((await db.sync.toArray()).map((record) => [record.fileName, record]))

export async function putSyncRecord(record: SyncRecord): Promise<void> {
  await db.sync.put(record)
}

export async function deleteSyncRecord(fileName: string): Promise<void> {
  await db.sync.delete(fileName)
}

/** Signed out, or another account: what was synced belongs to that account. */
export async function clearSyncRecords(): Promise<void> {
  await db.sync.clear()
}
