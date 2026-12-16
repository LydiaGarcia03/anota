import * as Y from 'yjs'
import { db, type StoredPhoto } from './database'
import { changeDoc, saveAllNow } from './docs'
import { readMeta } from './pageMeta'

// One file with everything (docs/roadmap.md, Phase 2): every page's Y.Doc, the trash
// included, and every photo. Importing merges with Yjs, so it never removes anything already on the device.

/** 2: photos are included (format 1 had none). */
const FORMAT = 2

interface BackupPhoto {
  id: string
  type: string
  width: number
  height: number
  createdAt: number
  /** The image file, in base64. */
  data: string
}

interface BackupFile {
  app: 'anota'
  format: number
  exportedAt: number
  pages: { id: string; update: string }[]
  /** Pages deleted forever, kept for sync. */
  deleted: { id: string; deletedAt: number }[]
  photos: BackupPhoto[]
}

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  const CHUNK = 0x8000
  for (let i = 0; i < bytes.length; i += CHUNK) binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK))
  return btoa(binary)
}

function fromBase64(text: string): Uint8Array {
  const binary = atob(text)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

/** The backup as a file, after saving what is pending. */
export async function exportBackup(): Promise<Blob> {
  await saveAllNow()
  const [docs, deleted, stored] = await Promise.all([db.docs.toArray(), db.deleted.toArray(), db.photos.toArray()])
  const photos: BackupPhoto[] = []
  for (const photo of stored) {
    const data = toBase64(new Uint8Array(await photo.blob.arrayBuffer()))
    photos.push({ id: photo.id, type: photo.type, width: photo.width, height: photo.height, createdAt: photo.createdAt, data })
  }
  const file: BackupFile = {
    app: 'anota',
    format: FORMAT,
    exportedAt: Date.now(),
    pages: docs.map((doc) => ({ id: doc.pageId, update: toBase64(doc.update) })),
    deleted,
    photos,
  }
  return new Blob([JSON.stringify(file)], { type: 'application/json' })
}

export const backupFileName = (date = new Date()) => {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `anota-backup-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.json`
}

/** A backup read and checked, ready to import. */
export interface BackupPlan {
  pages: { id: string; update: Uint8Array }[]
  /** Photos not on this device yet (a photo never changes, so one already here is skipped). */
  photos: StoredPhoto[]
  /** Pages not on this device. */
  added: number
  /** Pages on this device too: they are merged. */
  merged: number
  exportedAt: number
}

export class BackupError extends Error {}

const ID = /^[\w-]{1,64}$/
const NOT_A_BACKUP = 'This file isn’t an Anota backup.'

/** Reads a backup file and compares it with this device. Throws BackupError if it isn't one. */
export async function readBackup(file: File): Promise<BackupPlan> {
  let data: Partial<BackupFile>
  try {
    data = JSON.parse(await file.text()) as Partial<BackupFile>
  } catch {
    throw new BackupError(NOT_A_BACKUP)
  }
  if (data?.app !== 'anota' || !Array.isArray(data.pages)) throw new BackupError(NOT_A_BACKUP)
  if (typeof data.format !== 'number' || data.format > FORMAT) {
    throw new BackupError('This backup was made by a newer version of Anota. Update the app first.')
  }

  const pages: BackupPlan['pages'] = []
  for (const entry of data.pages) {
    if (typeof entry?.id !== 'string' || !ID.test(entry.id) || typeof entry.update !== 'string') {
      throw new BackupError('The backup is damaged: nothing was imported.')
    }
    try {
      const update = fromBase64(entry.update)
      // Check it opens before touching anything on the device.
      const doc = new Y.Doc()
      Y.applyUpdate(doc, update)
      readMeta(doc)
      doc.destroy()
      pages.push({ id: entry.id, update })
    } catch {
      throw new BackupError('The backup is damaged: nothing was imported.')
    }
  }

  const storedPhotos = new Set(await db.photos.toCollection().primaryKeys())
  const photos: StoredPhoto[] = []
  for (const entry of Array.isArray(data.photos) ? data.photos : []) {
    const valid =
      typeof entry?.id === 'string' && ID.test(entry.id) && typeof entry.type === 'string' && entry.type.startsWith('image/') && typeof entry.data === 'string'
    if (!valid) throw new BackupError('The backup is damaged: nothing was imported.')
    if (storedPhotos.has(entry.id)) continue
    let bytes: Uint8Array
    try {
      bytes = fromBase64(entry.data)
    } catch {
      throw new BackupError('The backup is damaged: nothing was imported.')
    }
    const blob = new Blob([bytes as BlobPart], { type: entry.type })
    const num = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : 0)
    photos.push({ id: entry.id, blob, type: entry.type, width: num(entry.width), height: num(entry.height), size: blob.size, createdAt: num(entry.createdAt) || Date.now() })
  }

  const existing = new Set(await db.docs.toCollection().primaryKeys())
  const merged = pages.filter((page) => existing.has(page.id)).length
  return { pages, photos, added: pages.length - merged, merged, exportedAt: typeof data.exportedAt === 'number' ? data.exportedAt : 0 }
}

/**
 * Imports a checked backup. Each page is merged into the one on the device (or created),
 * through the same path as any edit, so open pages update too.
 */
export async function importBackup(plan: BackupPlan): Promise<void> {
  // Photos first, so no imported page points to a photo that isn't here yet.
  await db.photos.bulkPut(plan.photos)
  for (const page of plan.pages) {
    await changeDoc(page.id, (doc) => Y.applyUpdate(doc, page.update))
  }
  // A page deleted forever here and imported again is back: sync must not delete it.
  await db.deleted.bulkDelete(plan.pages.map((page) => page.id))
}
