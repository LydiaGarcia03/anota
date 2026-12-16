import type { Placement } from '../../db/pages'
import { isInside, type PageTree } from '../../db/tree'

// Dragging pages in the sidebar tree: dropping on the top quarter of a row puts the page
// before it, on the bottom quarter after it, and in the middle inside it.

export type DropZone = 'before' | 'inside' | 'after'

let draggingId: string | undefined

export const startDrag = (pageId: string) => (draggingId = pageId)
export const endDrag = () => (draggingId = undefined)
export const currentDrag = () => draggingId

export function dropZone(event: { clientY: number; currentTarget: Element }): DropZone {
  const rect = event.currentTarget.getBoundingClientRect()
  const y = (event.clientY - rect.top) / rect.height
  return y < 0.25 ? 'before' : y > 0.75 ? 'after' : 'inside'
}

/** Where the dragged page goes, or undefined when it can't go there (into itself). */
export function dropPlacement(tree: PageTree, targetId: string, zone: DropZone): Placement | undefined {
  const dragged = draggingId
  if (!dragged || isInside(tree, targetId, dragged)) return undefined
  if (zone === 'inside') return { parentId: targetId }
  const parentId = tree.parentOf.get(targetId) ?? ''
  return zone === 'before' ? { parentId, before: targetId } : { parentId, after: targetId }
}
