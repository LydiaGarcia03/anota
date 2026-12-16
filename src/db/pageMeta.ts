import * as Y from 'yjs'
import type { PageKind, PageRow } from './database'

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

/** Plain text of the blocks, one line per block, for search. */
export function contentText(doc: Y.Doc): string {
  const lines: string[] = []
  const walk = (node: Y.XmlElement | Y.XmlFragment) => {
    for (const child of node.toArray()) {
      if (child instanceof Y.XmlText) {
        const line = (child.toDelta() as { insert: unknown }[])
          .map((op) => (typeof op.insert === 'string' ? op.insert : ''))
          .join('')
        if (line) lines.push(line)
      } else if (child instanceof Y.XmlElement) {
        walk(child)
      }
    }
  }
  walk(contentOf(doc))
  return lines.join('\n')
}

export function pageRowOf(id: string, doc: Y.Doc, updatedAt: number): PageRow {
  return { id, ...readMeta(doc), updatedAt, text: contentText(doc) }
}
