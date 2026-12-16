import type { PageRow } from './database'
import { compareOrder } from './order'

// The page tree, read from the `pages` index (docs/architecture.md):
// - a page whose parent is missing shows at the top level;
// - when two devices made a cycle, the page of the cycle moved last shows at the top level;
// - a page inside a page in the trash is hidden with it.

export interface PageTree {
  byId: Map<string, PageRow>
  /** Visible children of each page, sorted; '' holds the top level. */
  childrenOf: Map<string, PageRow[]>
  /** The parent each visible page is shown under ('' at the top level). */
  parentOf: Map<string, string>
}

function newer(a: PageRow, b: PageRow) {
  if (a.movedAt !== b.movedAt) return a.movedAt > b.movedAt ? a : b
  return a.id > b.id ? a : b
}

export function buildTree(rows: PageRow[]): PageTree {
  const byId = new Map(rows.map((row) => [row.id, row]))
  const parentOf = new Map(rows.map((row) => [row.id, byId.has(row.parentId) ? row.parentId : '']))

  // Break cycles: walk up from every page; meeting the current path again means a cycle.
  const state = new Map<string, 'visiting' | 'done'>()
  for (const row of rows) {
    const path: string[] = []
    let current = row.id
    while (current && state.get(current) !== 'done') {
      if (state.get(current) === 'visiting') {
        const cycle = path.slice(path.indexOf(current)).map((id) => byId.get(id)!)
        parentOf.set(cycle.reduce(newer).id, '')
        break
      }
      state.set(current, 'visiting')
      path.push(current)
      current = parentOf.get(current) ?? ''
    }
    for (const id of path) state.set(id, 'done')
  }

  const isVisible = (row: PageRow): boolean => {
    for (let current: PageRow | undefined = row; current; current = byId.get(parentOf.get(current.id) ?? '')) {
      if (current.trashedAt) return false
    }
    return true
  }

  const childrenOf = new Map<string, PageRow[]>()
  for (const row of rows) {
    if (!isVisible(row)) continue
    const parent = parentOf.get(row.id) ?? ''
    const list = childrenOf.get(parent)
    if (list) list.push(row)
    else childrenOf.set(parent, [row])
  }
  for (const list of childrenOf.values()) list.sort(compareOrder)

  return { byId, childrenOf, parentOf }
}

/** Every page shown in the tree: not in the trash, nor inside a page in the trash. */
export const shownPages = (tree: PageTree): PageRow[] => [...tree.childrenOf.values()].flat()

/** Whether the page is in the trash, itself or inside a page in the trash. */
export function isInTrash(tree: PageTree, id: string): boolean {
  for (let current: string | undefined = id; current; current = tree.parentOf.get(current)) {
    if (tree.byId.get(current)?.trashedAt) return true
  }
  return false
}

/** Pages in the trash, the most recently trashed first (pages inside them are not listed). */
export const trashedPages = (tree: PageTree): PageRow[] =>
  [...tree.byId.values()].filter((row) => row.trashedAt > 0).sort((a, b) => b.trashedAt - a.trashedAt)

/** The page's ancestors, from the top level down (not including the page). */
export function ancestorsOf(tree: PageTree, id: string): PageRow[] {
  const list: PageRow[] = []
  for (let parent = tree.parentOf.get(id); parent; parent = tree.parentOf.get(parent)) {
    const row = tree.byId.get(parent)
    if (!row) break
    list.unshift(row)
  }
  return list
}

/** Whether `id` is `ancestorId` or somewhere inside it. */
export function isInside(tree: PageTree, id: string, ancestorId: string): boolean {
  for (let current: string | undefined = id; current; current = tree.parentOf.get(current)) {
    if (current === ancestorId) return true
  }
  return false
}
