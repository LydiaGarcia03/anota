import { appendBlocks, findBlockXml, hasPageLink, newBlockXml, removePageLinks } from './blocksXml'
import { db } from './database'
import { acquireDoc, changeDoc, createDoc, releaseDoc } from './docs'
import { orderBetween } from './order'
import { contentOf, writeMeta } from './pageMeta'
import { buildTree, isInside } from './tree'

// Everything that changes pages goes through here (components never call Dexie directly).

async function currentTree() {
  return buildTree(await db.pages.toArray())
}

/** Where a page goes among its new siblings. */
export type Placement = { parentId: string; before?: string; after?: string }

/** The order key for a page placed before or after a sibling (or last). */
async function orderFor({ parentId, before, after }: Placement, movingId?: string): Promise<string> {
  const tree = await currentTree()
  const siblings = (tree.childrenOf.get(parentId) ?? []).filter((row) => row.id !== movingId)
  const index = before
    ? siblings.findIndex((row) => row.id === before)
    : after
      ? siblings.findIndex((row) => row.id === after) + 1
      : siblings.length
  const at = index < 0 ? siblings.length : index
  return orderBetween(siblings[at - 1]?.order, siblings[at]?.order)
}

/**
 * Creates a page and returns its id. Inside a page, a link to it is added at the end of the
 * parent, unless `linkInParent` is false (the editor inserts the link where the cursor is).
 */
export async function createPage(placement: Placement, options: { linkInParent?: boolean; title?: string } = {}): Promise<string> {
  const id = crypto.randomUUID()
  const now = Date.now()
  const order = await orderFor(placement)
  await createDoc(id, (doc) => {
    writeMeta(doc, {
      title: options.title ?? '',
      icon: '',
      parentId: placement.parentId,
      order,
      kind: 'page',
      favorite: false,
      createdAt: now,
      movedAt: now,
      trashedAt: 0,
    })
    // The first block gets a random id: BlockNote would give every page the same one.
    appendBlocks(contentOf(doc), [newBlockXml('paragraph')])
  })
  if (placement.parentId && options.linkInParent !== false) {
    await changeDoc(placement.parentId, (doc) => appendBlocks(contentOf(doc), [newBlockXml('pageLink', { pageId: id })]))
  }
  return id
}

export function renamePage(id: string, title: string) {
  return changeDoc(id, (doc) => writeMeta(doc, { title }))
}

export function setPageIcon(id: string, icon: string) {
  return changeDoc(id, (doc) => writeMeta(doc, { icon }))
}

export function setFavorite(id: string, favorite: boolean) {
  return changeDoc(id, (doc) => writeMeta(doc, { favorite }))
}

/** Whether `id` can move into `parentId` (never into itself or a page inside it). */
export async function canMoveInto(id: string, parentId: string): Promise<boolean> {
  return !parentId || !isInside(await currentTree(), parentId, id)
}

/**
 * Moves a page. Changing parent also moves its link: removed from the old parent, added
 * at the end of the new one.
 */
export async function movePage(id: string, placement: Placement): Promise<boolean> {
  const tree = await currentTree()
  const row = tree.byId.get(id)
  if (!row || (placement.parentId && isInside(tree, placement.parentId, id))) return false
  const oldParentId = tree.parentOf.get(id) ?? ''
  const order = await orderFor(placement, id)
  await changeDoc(id, (doc) => writeMeta(doc, { parentId: placement.parentId, order, movedAt: Date.now() }))
  if (oldParentId !== placement.parentId) {
    if (oldParentId) await changeDoc(oldParentId, (doc) => removePageLinks(contentOf(doc), id))
    if (placement.parentId) {
      await changeDoc(placement.parentId, (doc) => {
        const content = contentOf(doc)
        if (!hasPageLink(content, id)) appendBlocks(content, [newBlockXml('pageLink', { pageId: id })])
      })
    }
  }
  return true
}

/**
 * Copies a block (with the blocks nested in it) to the end of another page and saves it
 * there. "Move to" removes the original only after this succeeds, so nothing is lost.
 */
export async function copyBlockToPage(fromPageId: string, blockId: string, toPageId: string): Promise<boolean> {
  if (fromPageId === toPageId) return false
  const from = await acquireDoc(fromPageId)
  try {
    const block = findBlockXml(contentOf(from), blockId)
    if (!block) return false
    const copy = block.clone()
    await changeDoc(toPageId, (to) => appendBlocks(contentOf(to), [copy]))
    return true
  } finally {
    await releaseDoc(fromPageId)
  }
}
