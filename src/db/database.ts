import Dexie, { type EntityTable } from 'dexie'
import type { PropValue } from './dbModel'

// docs/architecture.md. Every schema change goes in a new version with its upgrade; never
// edit a version that may already exist on a device (.claude/rules/data.md).

/** One Y.Doc per page, encoded as a single update. The source of truth. */
export interface StoredDoc {
  pageId: string
  update: Uint8Array
  updatedAt: number
}

export type PageKind = 'page' | 'database'

/** Index derived from a page's Y.Doc `meta` and content. Never written on its own. */
export interface PageRow {
  id: string
  title: string
  /** '' (none), an emoji, or `icon:<name>:<color>` for a line icon. */
  icon: string
  /** '' at the top level. */
  parentId: string
  order: string
  kind: PageKind
  favorite: boolean
  createdAt: number
  /** When the page last changed parent or position: breaks a cycle made by two devices. */
  movedAt: number
  /** 0 while not in the trash. */
  trashedAt: number
  updatedAt: number
  /** The text of each block, for search. Missing in rows saved before it existed. */
  blocks?: SearchBlock[]
  /** Ids of the photos the page shows (blocks and cover). Missing in rows saved before photos. */
  photos?: string[]
  /** A database row's property values (src/db/dbModel.ts). Missing or empty for other pages. */
  props?: Record<string, PropValue>
}

/** A photo, compressed on the device. It never changes: a new photo gets a new id. */
export interface StoredPhoto {
  id: string
  blob: Blob
  /** MIME type, e.g. `image/webp`. */
  type: string
  width: number
  height: number
  size: number
  createdAt: number
}

/** A block with text, as the search sees it. Nested blocks are listed after their parent. */
export interface SearchBlock {
  id: string
  /** The block's type, e.g. `heading` or `checkListItem`. */
  type: string
  text: string
}

/** A page deleted forever: sync (Phase 5) deletes it on the other devices from this list. */
export interface DeletedPage {
  id: string
  deletedAt: number
}

/** What this device last synced of one Drive file (src/sync/sync.ts). */
export interface SyncRecord {
  /** e.g. `page-<id>.bin`, `photo-<id>.webp`, `deleted.json`. */
  fileName: string
  fileId: string
  /** The Drive file's MD5 when last synced: a different one means another device changed it. */
  md5: string
  /** A page's `docs.updatedAt` when last synced: a different one means it changed here. */
  localUpdatedAt?: number
}

export const db = new Dexie('anota') as Dexie & {
  docs: EntityTable<StoredDoc, 'pageId'>
  pages: EntityTable<PageRow, 'id'>
  deleted: EntityTable<DeletedPage, 'id'>
  photos: EntityTable<StoredPhoto, 'id'>
  sync: EntityTable<SyncRecord, 'fileName'>
}

db.version(1).stores({
  docs: 'pageId',
  pages: 'id, parentId, updatedAt',
})

// Adds the list of pages deleted forever. Nothing to move: the table starts empty.
db.version(2).stores({
  deleted: 'id',
})

// Adds photos (Phase 3). Nothing to move: the table starts empty, and rows without
// `photos` get it from repairIndex at startup.
db.version(3).stores({
  photos: 'id',
})

// Adds what Drive sync (Phase 5) remembers per file. Nothing to move: the table starts
// empty, and the first sync compares every page.
db.version(4).stores({
  sync: 'fileName',
})
