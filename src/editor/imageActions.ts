import { useSyncExternalStore } from 'react'
import { showToast } from '../components/overlays'
import { getPhoto, PhotoError, savePhoto } from '../db/photos'
import { download } from '../download'

// What the image block and the editor do with photos (docs/roadmap.md, Phase 3).

/** Image blocks whose photo is being compressed and stored. */
const saving = new Set<string>()
const listeners = new Set<() => void>()
let version = 0
const changed = () => {
  version++
  listeners.forEach((listener) => listener())
}

export function useIsSaving(blockId: string): boolean {
  useSyncExternalStore(
    (onChange) => {
      listeners.add(onChange)
      return () => listeners.delete(onChange)
    },
    () => version,
  )
  return saving.has(blockId)
}

/** An image block added from the `/` menu opens its "Add an image" panel once. */
let panelRequest: string | undefined

export function requestImagePanel(blockId: string) {
  panelRequest = blockId
}

export function takeImagePanelRequest(blockId: string): boolean {
  if (panelRequest !== blockId) return false
  panelRequest = undefined
  return true
}

/** Explains why a photo wasn't added. */
export function photoErrorText(error: unknown): string {
  if (error instanceof PhotoError) return error.message
  console.error('Saving the photo failed', error)
  return 'Could not add the image'
}

/**
 * BlockNote's `uploadFile`: called for a file chosen, pasted or dropped, after it has put an
 * empty image block in place. The photo is stored on the device, never sent anywhere.
 */
export async function storeImageFile(file: File, blockId?: string): Promise<Record<string, unknown>> {
  if (blockId) {
    saving.add(blockId)
    changed()
  }
  try {
    const url = await savePhoto(file)
    // As in Notion, a new image is centered.
    return { props: { url, name: file.name, textAlignment: 'center' } }
  } catch (error) {
    showToast(photoErrorText(error))
    throw error
  } finally {
    if (blockId) {
      saving.delete(blockId)
      changed()
    }
  }
}

/** Saves the photo as a file, in the type it is stored in. */
export async function downloadImage(url: string, name: string) {
  const photo = await getPhoto(url)
  if (!photo) return showToast('This image isn’t on this device')
  const extension = photo.type.split('/')[1]?.replace('svg+xml', 'svg') ?? 'img'
  const base = name.replace(/\.[a-z0-9]{2,5}$/i, '').trim() || 'image'
  download(photo.blob, `${base}.${extension}`)
}
