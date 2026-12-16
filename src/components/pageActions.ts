import { createPage, deletePageForever, movePage, restorePage, trashPage } from '../db/pages'
import { isInside, type PageTree } from '../db/tree'
import { download } from '../download'
import { setExpanded } from '../prefs'
import { openPage, pageUrl } from '../router'
import { askConfirm, pickPage, showToast } from './overlays'

/** Downloads the page as a Markdown file. */
export async function exportPageMarkdown(pageId: string) {
  try {
    const { pageToMarkdown, markdownFileName } = await import('../editor/markdown')
    const { title, markdown } = await pageToMarkdown(pageId)
    download(new Blob([markdown], { type: 'text/markdown' }), markdownFileName(title))
  } catch (error) {
    console.error('Markdown export failed', error)
    showToast('Could not export the page')
  }
}

export async function copyPageLink(pageId: string) {
  try {
    await navigator.clipboard.writeText(pageUrl(pageId))
    showToast('Link copied')
  } catch {
    showToast('Could not copy the link')
  }
}

/** Moves a page to the trash, with "Undo" in the message. */
export async function moveToTrash(pageId: string) {
  await trashPage(pageId)
  showToast('Moved to Trash', { label: 'Undo', onClick: () => void restorePage(pageId) })
}

export async function restoreFromTrash(pageId: string) {
  await restorePage(pageId)
  showToast('Page restored')
}

/** Asks first, then deletes the page and the pages inside it for good. */
export function confirmDeleteForever(pageId: string, title: string, onDeleted?: () => void) {
  askConfirm({
    title: `Delete “${title || 'Untitled'}” forever?`,
    text: 'The page and the pages inside it will be deleted. This can’t be undone.',
    confirmLabel: 'Delete forever',
    onConfirm: () => {
      void deletePageForever(pageId).then(() => {
        showToast('Page deleted')
        onDeleted?.()
      })
    },
  })
}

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
