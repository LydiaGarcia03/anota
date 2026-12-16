import { createPage, movePage } from '../db/pages'
import { isInside, type PageTree } from '../db/tree'
import { setExpanded } from '../prefs'
import { openPage } from '../router'
import { pickPage, showToast } from './overlays'

// Page actions shared by the sidebar, the top bar and the home screen.

/** Creates a page (inside `parentId`, or at the top level) and opens it. */
export async function addPage(parentId = '', title?: string) {
  const id = await createPage({ parentId }, { title })
  if (parentId) setExpanded(parentId, true)
  openPage(id)
}

/** Opens the page picker and moves the page inside the chosen one (or to the top level). */
export function choosePageParent(tree: PageTree, pageId: string) {
  pickPage({
    placeholder: 'Move to…',
    allowTopLevel: true,
    exclude: (page) => isInside(tree, page.id, pageId) || page.id === tree.parentOf.get(pageId),
    onPick: (parentId) => {
      void movePage(pageId, { parentId }).then((moved) => {
        if (!moved) return showToast('Could not move the page')
        if (parentId) setExpanded(parentId, true)
        showToast('Page moved')
      })
    },
  })
}
