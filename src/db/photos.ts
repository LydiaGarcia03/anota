import { db, type StoredPhoto } from './database'
import { PHOTO_PREFIX, photoIdOf } from './pageMeta'

// Photos (docs/architecture.md): compressed on the device, stored once in IndexedDB and shown
// offline. A page points to one as `photo:<id>`; a photo never changes.

/** Longest side after compression, in pixels. */
const MAX_SIDE = 2000
const QUALITY = 0.85
/** Kept as they are (animation, vector), so they get a size limit instead. */
const KEEP_AS_IS = ['image/gif', 'image/svg+xml']
const MAX_KEPT_SIZE = 25 * 1024 * 1024

export class PhotoError extends Error {}

/** Width and height of an image the canvas can't decode (e.g. SVG). */
function measure(blob: Blob): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob)
    const image = new Image()
    const done = () => {
      URL.revokeObjectURL(url)
      resolve({ width: image.naturalWidth, height: image.naturalHeight })
    }
    image.onload = done
    image.onerror = done
    image.src = url
  })
}

async function compress(file: Blob): Promise<Pick<StoredPhoto, 'blob' | 'type' | 'width' | 'height'>> {
  if (KEEP_AS_IS.includes(file.type)) {
    if (file.size > MAX_KEPT_SIZE) throw new PhotoError('This image is too large (25 MB at most).')
    return { blob: file, type: file.type, ...(await measure(file)) }
  }
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new PhotoError('This file isn’t an image Anota can open.')
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const width = Math.max(1, Math.round(bitmap.width * scale))
  const height = Math.max(1, Math.round(bitmap.height * scale))
  const canvas = new OffscreenCanvas(width, height)
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, width, height)
  bitmap.close()
  let blob = await canvas.convertToBlob({ type: 'image/webp', quality: QUALITY })
  if (blob.type !== 'image/webp') blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: QUALITY })
  // A small photo may already be smaller than its compressed copy.
  if (scale === 1 && file.size <= blob.size && ['image/jpeg', 'image/webp', 'image/png'].includes(file.type)) blob = file
  return { blob, type: blob.type, width, height }
}

/** Compresses and stores an image; returns what a page stores to show it (`photo:<id>`). */
export async function savePhoto(file: Blob): Promise<string> {
  const photo = await compress(file)
  const id = crypto.randomUUID()
  await db.photos.put({ id, ...photo, size: photo.blob.size, createdAt: Date.now() })
  return PHOTO_PREFIX + id
}

/** Copies an image from the web into the device, so it shows offline. */
export async function savePhotoFromLink(link: string): Promise<string> {
  let response: Response
  try {
    const url = new URL(link)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('Not a web address')
    response = await fetch(url)
  } catch {
    throw new PhotoError('Could not get this image. If the site blocks copying, download it and upload the file.')
  }
  if (!response.ok) throw new PhotoError('Could not get this image (the link answered with an error).')
  const blob = await response.blob()
  if (!blob.type.startsWith('image/')) throw new PhotoError('This link isn’t an image.')
  return savePhoto(blob)
}

const objectUrls = new Map<string, Promise<string | undefined>>()

/** A URL the page can show for `photo:<id>` (an object URL, kept while the app is open). */
export function resolvePhotoUrl(url: string): Promise<string | undefined> {
  const id = photoIdOf(url)
  if (!id) return Promise.resolve(url || undefined)
  let resolved = objectUrls.get(id)
  if (!resolved) {
    resolved = db.photos.get(id).then((photo) => (photo ? URL.createObjectURL(photo.blob) : undefined))
    objectUrls.set(id, resolved)
    // Not found yet (e.g. still syncing): try again next time.
    void resolved.then((value) => value ?? objectUrls.delete(id))
  }
  return resolved
}

export const getPhoto = (url: string) => {
  const id = photoIdOf(url)
  return id ? db.photos.get(id) : Promise.resolve(undefined)
}

/** Unused photos younger than this are kept: an open page may still undo their removal. */
const GRACE = 24 * 60 * 60 * 1000

/**
 * Removes photos no page shows: not in a block nor a cover of any page, the trash included,
 * so a photo goes only after its page is deleted forever. Run at startup, after the index
 * is repaired (every row then lists its photos).
 */
export async function removeUnusedPhotos(now = Date.now()): Promise<number> {
  return db.transaction('rw', db.pages, db.photos, async () => {
    const rows = await db.pages.toArray()
    // An index row without its photo list: the list is unknown, so keep everything.
    if (rows.some((row) => !row.photos)) return 0
    const used = new Set(rows.flatMap((row) => row.photos ?? []))
    const unused = await db.photos.filter((photo) => !used.has(photo.id) && now - photo.createdAt > GRACE).primaryKeys()
    await db.photos.bulkDelete(unused)
    return unused.length
  })
}
