// The cover gallery: colors and gradients drawn by the app (tokens `--cover-<name>` in
// base.css), so they work offline and need no picture from anyone else. A page stores
// `gallery:<name>`; never rename one.

export const coverGallery = [
  { name: 'red', label: 'Red' },
  { name: 'yellow', label: 'Yellow' },
  { name: 'blue', label: 'Blue' },
  { name: 'sand', label: 'Sand' },
  { name: 'teal', label: 'Teal gradient' },
  { name: 'pink', label: 'Pink gradient' },
  { name: 'sunset', label: 'Sunset gradient' },
  { name: 'dawn', label: 'Dawn gradient' },
  { name: 'dusk', label: 'Dusk gradient' },
  { name: 'plum', label: 'Plum gradient' },
  { name: 'ocean', label: 'Ocean gradient' },
] as const

export const GALLERY_PREFIX = 'gallery:'

/** The CSS background of a gallery cover, or undefined for a photo. */
export function galleryBackground(cover: string): string | undefined {
  if (!cover.startsWith(GALLERY_PREFIX)) return undefined
  const name = cover.slice(GALLERY_PREFIX.length)
  return coverGallery.some((item) => item.name === name) ? `var(--cover-${name})` : 'var(--hover)'
}

/** As in Notion, "Add cover" starts with one from the gallery, chosen at random. */
export const randomGalleryCover = () => GALLERY_PREFIX + coverGallery[Math.floor(Math.random() * coverGallery.length)].name
