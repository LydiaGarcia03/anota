import * as Y from 'yjs'
import type { PageKind, PageRow, SearchBlock } from './database'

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
}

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
          const text = textOf(content).trim()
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

export function pageRowOf(id: string, doc: Y.Doc, updatedAt: number): PageRow {
  return { id, ...readMeta(doc), updatedAt, blocks: contentBlocks(doc) }
}
