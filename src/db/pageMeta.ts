import * as Y from 'yjs'
import type { PageKind, PageRow, SearchBlock } from './database'
import { readProps } from './dbModel'

// The page's Y.Doc has two parts (docs/architecture.md): `content` (the blocks) and `meta`.

export interface PageMeta {
  title: string
  icon: string
  parentId: string
  order: string
  kind: PageKind
  favorite: boolean
  createdAt: number
  movedAt: number
  trashedAt: number
  /** '' (none), `photo:<id>` or `gallery:<name>` (a color or gradient drawn by the app). */
  cover: string
  /** The cover's vertical position, 0 (top) to 100 (bottom). */
  coverY: number
}

/** How a block or the cover points to a stored photo. */
export const PHOTO_PREFIX = 'photo:'
export const photoIdOf = (url: unknown) =>
  typeof url === 'string' && url.startsWith(PHOTO_PREFIX) ? url.slice(PHOTO_PREFIX.length) : undefined

export const contentOf = (doc: Y.Doc) => doc.getXmlFragment('content')
export const metaOf = (doc: Y.Doc) => doc.getMap<unknown>('meta')

const text = (value: unknown) => (typeof value === 'string' ? value : '')
const num = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : 0)

/** Reads `meta`, with safe defaults for anything missing or of the wrong type. */
export function readMeta(doc: Y.Doc): PageMeta {
  const meta = metaOf(doc)
  return {
    title: text(meta.get('title')),
    icon: text(meta.get('icon')),
    parentId: text(meta.get('parentId')),
    order: text(meta.get('order')),
    kind: meta.get('kind') === 'database' ? 'database' : 'page',
    favorite: meta.get('favorite') === true,
    createdAt: num(meta.get('createdAt')),
    movedAt: num(meta.get('movedAt')),
    trashedAt: num(meta.get('trashedAt')),
    cover: text(meta.get('cover')),
    coverY: meta.has('coverY') ? Math.min(100, Math.max(0, num(meta.get('coverY')))) : 50,
  }
}

/** Sets the given fields in one transaction; unchanged values are not written again. */
export function writeMeta(doc: Y.Doc, patch: Partial<PageMeta>, origin?: unknown) {
  const meta = metaOf(doc)
  doc.transact(() => {
    for (const [key, value] of Object.entries(patch)) {
      if (value !== undefined && meta.get(key) !== value) meta.set(key, value)
    }
  }, origin)
}

/** The text inside a block's content node (table cells joined by spaces). */
function textOf(node: Y.XmlElement): string {
  const parts: string[] = []
  const walk = (current: Y.XmlElement) => {
    for (const child of current.toArray()) {
      if (child instanceof Y.XmlText) {
        const text = (child.toDelta() as { insert: unknown }[])
          .map((op) => (typeof op.insert === 'string' ? op.insert : ''))
          .join('')
        if (text) parts.push(text)
      } else if (child instanceof Y.XmlElement) {
        walk(child)
      }
    }
  }
  walk(node)
  return parts.join(' ')
}

/**
 * The text of each block, for search. Blocks are `blockContainer`s (attribute `id`) holding
 * their content node and, when nested, a `blockGroup` (see blocksXml.ts).
 */
export function contentBlocks(doc: Y.Doc): SearchBlock[] {
  const blocks: SearchBlock[] = []
  const walk = (node: Y.XmlElement | Y.XmlFragment) => {
    for (const child of node.toArray()) {
      if (!(child instanceof Y.XmlElement)) continue
      if (child.nodeName === 'blockContainer') {
        const content = child.get(0)
        const id = child.getAttribute('id')
        if (content instanceof Y.XmlElement && id) {
          // An image has no text inside: its caption is an attribute.
          const caption = content.getAttribute('caption')
          const text = (content.nodeName === 'image' ? (typeof caption === 'string' ? caption : '') : textOf(content)).trim()
          if (text) blocks.push({ id, type: content.nodeName, text })
        }
      }
      // Nested blocks sit in the container's blockGroup.
      walk(child)
    }
  }
  walk(contentOf(doc))
  return blocks
}

/** Ids of the photos a page shows: in image blocks and as its cover. */
export function photosOf(doc: Y.Doc): string[] {
  const ids = new Set<string>()
  const walk = (node: Y.XmlElement | Y.XmlFragment) => {
    for (const child of node.toArray()) {
      if (!(child instanceof Y.XmlElement)) continue
      const id = child.nodeName === 'image' ? photoIdOf(child.getAttribute('url')) : undefined
      if (id) ids.add(id)
      walk(child)
    }
  }
  walk(contentOf(doc))
  const cover = photoIdOf(metaOf(doc).get('cover'))
  if (cover) ids.add(cover)
  return [...ids]
}

export function pageRowOf(id: string, doc: Y.Doc, updatedAt: number): PageRow {
  const { cover: _cover, coverY: _coverY, ...indexed } = readMeta(doc)
  return { id, ...indexed, updatedAt, blocks: contentBlocks(doc), photos: photosOf(doc), props: readProps(doc) }
}
