import * as Y from 'yjs'
import { db, type PageRow, type SearchBlock } from './database'
import { pageRowOf } from './pageMeta'
import { ancestorsOf, shownPages, type PageTree } from './tree'

// Search (Ctrl K) over the `pages` index: titles first, then the text of the blocks.
// Accents and case are ignored, and every word typed must appear.

/** A piece of text and whether it matched, for highlighting. */
export interface TextPart {
  text: string
  match: boolean
}

export interface PageResult {
  page: PageRow
  title: TextPart[]
  /** Titles of the ancestors, e.g. "Academic / Computer Science". */
  path: string
}

export interface BlockResult {
  page: PageRow
  block: SearchBlock
  text: TextPart[]
}

export interface SearchResults {
  pages: PageResult[]
  blocks: BlockResult[]
}

const MAX_PAGES = 8
const MAX_BLOCKS = 20
/** Characters kept before the first match of a long block. */
const LEAD = 30

const foldChar = (char: string) => char.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

/** The text folded, and for each folded character the index of the original one. */
function foldWithMap(text: string): { folded: string; map: number[] } {
  let folded = ''
  const map: number[] = []
  let index = 0
  for (const char of text) {
    const piece = foldChar(char)
    folded += piece
    for (let i = 0; i < piece.length; i++) map.push(index)
    index += char.length
  }
  map.push(index)
  return { folded, map }
}

export const queryWords = (query: string) => foldChar(query).split(/\s+/).filter(Boolean)

/**
 * The text split into matched and unmatched parts, or undefined when some word is missing.
 * A long text is cut to start a little before the first match.
 */
export function matchText(text: string, words: string[]): TextPart[] | undefined {
  const { folded, map } = foldWithMap(text)
  const ranges: [number, number][] = []
  for (const word of words) {
    let at = folded.indexOf(word)
    if (at < 0) return undefined
    while (at >= 0) {
      ranges.push([map[at], map[at + word.length]])
      at = folded.indexOf(word, at + word.length)
    }
  }
  ranges.sort((a, b) => a[0] - b[0])

  let start = 0
  const first = ranges[0]?.[0] ?? 0
  if (first > LEAD * 2) {
    start = text.lastIndexOf(' ', first - LEAD) + 1 || first - LEAD
  }
  const parts: TextPart[] = start > 0 ? [{ text: '…', match: false }] : []
  let cursor = start
  for (const [from, to] of ranges) {
    if (to <= cursor) continue
    const begin = Math.max(from, cursor)
    if (begin > cursor) parts.push({ text: text.slice(cursor, begin), match: false })
    parts.push({ text: text.slice(begin, to), match: true })
    cursor = to
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor), match: false })
  return parts
}

/** Pages whose title has every word, then blocks that have them. Pages in the trash are left out. */
export function search(tree: PageTree, query: string): SearchResults {
  const words = queryWords(query)
  const results: SearchResults = { pages: [], blocks: [] }
  if (!words.length) return results

  const visible = shownPages(tree)
  const pathOf = (page: PageRow) =>
    ancestorsOf(tree, page.id)
      .map((row) => row.title || 'Untitled')
      .join(' / ')

  const titled: (PageResult & { rank: number })[] = []
  for (const page of visible) {
    const title = page.title || 'Untitled'
    const parts = matchText(title, words)
    if (!parts) continue
    // A title that starts with the query comes first, then the most recently edited.
    const rank = foldChar(title).startsWith(words[0]) ? 0 : 1
    titled.push({ page, title: parts, path: pathOf(page), rank })
  }
  titled.sort((a, b) => a.rank - b.rank || b.page.updatedAt - a.page.updatedAt)
  results.pages = titled.slice(0, MAX_PAGES)

  const byRecent = [...visible].sort((a, b) => b.updatedAt - a.updatedAt)
  for (const page of byRecent) {
    for (const block of page.blocks ?? []) {
      const parts = matchText(block.text, words)
      if (!parts) continue
      results.blocks.push({ page, block, text: parts })
      if (results.blocks.length >= MAX_BLOCKS) return results
    }
  }
  return results
}

/**
 * Rebuilds the index rows that are missing or older than the search text, from the stored
 * Y.Docs: a doc without a row would be a note nobody can see (docs/architecture.md: `pages`
 * can always be rebuilt from `docs`).
 */
export async function repairIndex(): Promise<void> {
  const [docIds, rows] = await Promise.all([db.docs.toCollection().primaryKeys(), db.pages.toArray()])
  const isComplete = (row: PageRow | undefined) => !!row?.blocks && !!row.photos
  const complete = new Set(rows.filter(isComplete).map((row) => row.id))
  for (const id of docIds.filter((docId) => !complete.has(docId))) {
    await db.transaction('rw', db.docs, db.pages, async () => {
      const stored = await db.docs.get(id)
      const row = await db.pages.get(id)
      if (!stored || isComplete(row)) return
      const doc = new Y.Doc()
      Y.applyUpdate(doc, stored.update)
      await db.pages.put(pageRowOf(id, doc, row?.updatedAt ?? stored.updatedAt))
      doc.destroy()
    })
  }
}
