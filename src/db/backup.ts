import * as Y from 'yjs'
import { db } from './database'
import { changeDoc, saveAllNow } from './docs'
import { readMeta } from './pageMeta'

// One file with everything (docs/roadmap.md, Phase 2): every page's Y.Doc, the trash
// included. Importing merges with Yjs, so it never removes anything already on the device.

const FORMAT = 1

interface BackupFile {
  app: 'anota'
  format: number
  exportedAt: number
  pages: { id: string; update: string }[]
  /** Pages deleted forever, kept for sync. */
  deleted: { id: string; deletedAt: number }[]
  /** Photos come in Phase 3. */
  photos: unknown[]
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
  const [docs, deleted] = await Promise.all([db.docs.toArray(), db.deleted.toArray()])
  const file: BackupFile = {
    app: 'anota',
    format: FORMAT,
    exportedAt: Date.now(),
    pages: docs.map((doc) => ({ id: doc.pageId, update: toBase64(doc.update) })),
    deleted,
    photos: [],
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

  const existing = new Set(await db.docs.toCollection().primaryKeys())
  const merged = pages.filter((page) => existing.has(page.id)).length
  return { pages, added: pages.length - merged, merged, exportedAt: typeof data.exportedAt === 'number' ? data.exportedAt : 0 }
}

/**
 * Imports a checked backup. Each page is merged into the one on the device (or created),
 * through the same path as any edit, so open pages update too.
 */
export async function importBackup(plan: BackupPlan): Promise<void> {
  for (const page of plan.pages) {
    await changeDoc(page.id, (doc) => Y.applyUpdate(doc, page.update))
  }
  // A page deleted forever here and imported again is back: sync must not delete it.
  await db.deleted.bulkDelete(plan.pages.map((page) => page.id))
}
