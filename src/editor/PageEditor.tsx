import '@blocknote/core/fonts/inter.css'
import '@blocknote/mantine/style.css'
import { filterSuggestionItems } from '@blocknote/core'
import { withCollaboration } from '@blocknote/core/yjs'
import { BlockNoteView } from '@blocknote/mantine'
import { SideMenu, SideMenuController, SuggestionMenuController, useCreateBlockNote } from '@blocknote/react'
import { useEffect, type KeyboardEvent } from 'react'
import type * as Y from 'yjs'
import { contentOf } from '../db/pageMeta'
import { BlockActionsMenu } from './BlockActionsMenu'
import { copyBlockLink, cursorBlock, duplicateBlock, EditorPageContext, moveBlockTo } from './blockActions'
import { schema, type AnotaEditor } from './schema'
import { getSlashItems } from './slashMenu'

interface PageEditorProps {
  pageId: string
  doc: Y.Doc
  theme: 'light' | 'dark'
  /** A block to scroll to and highlight (from a block link). */
  blockId?: string
  /** False for a page in the trash. */
  editable?: boolean
  /** Gets the editor, e.g. so the title can move the cursor into it. */
  onReady?: (editor: AnotaEditor) => void
}

/** Opens the closed toggles around a block, so it can be seen. */
function openTogglesAround(element: HTMLElement) {
  for (let outer = element.parentElement?.closest('.bn-block-outer'); outer; outer = outer.parentElement?.closest('.bn-block-outer')) {
    const button = [...outer.querySelectorAll<HTMLButtonElement>('.bn-toggle-button')].find(
      (candidate) => candidate.closest('.bn-block-outer') === outer,
    )
    if (button?.getAttribute('aria-expanded') === 'false') button.click()
  }
}

/** Scrolls to a block and highlights it for a moment. */
function showBlock(blockId: string) {
  const element = document.querySelector<HTMLElement>(`.bn-block-outer[data-id="${CSS.escape(blockId)}"]`)
  if (!element) return
  openTogglesAround(element)
  element.scrollIntoView({ block: 'center' })
  element.classList.add('is-flashing')
  setTimeout(() => element.classList.remove('is-flashing'), 1600)
}

/** Puts the cursor in an empty text block at the end, adding one if the last block isn't. */
function writeAtEnd(editor: AnotaEditor) {
  const last = editor.document.at(-1)
  if (!last) return
  const isEmptyText = last.type === 'paragraph' && Array.isArray(last.content) && last.content.length === 0 && last.children.length === 0
  const target = isEmptyText ? last : editor.insertBlocks([{ type: 'paragraph' }], last, 'after')[0]
  editor.setTextCursorPosition(target, 'end')
  editor.focus()
}

/** BlockNote bound to the page's Y.Doc: its `content` fragment is the source of truth. */
export function PageEditor({ pageId, doc, theme, blockId, editable = true, onReady }: PageEditorProps) {
  const editor = useCreateBlockNote(
    withCollaboration({
      schema,
      collaboration: {
        fragment: contentOf(doc),
        // Only shown to other people editing at the same time, which Anota doesn't have.
        user: { name: 'User', color: 'var(--accent)' },
      },
    }),
    [doc],
  ) as AnotaEditor

  useEffect(() => {
    onReady?.(editor)
  }, [editor, onReady])

  useEffect(() => {
    if (!blockId) return
    // After the blocks are drawn.
    const frame = requestAnimationFrame(() => showBlock(blockId))
    return () => cancelAnimationFrame(frame)
  }, [editor, blockId])

  // Shortcuts of the block menu, for the block the cursor is in.
  const onKeyDown = (event: KeyboardEvent) => {
    const key = event.key.toLowerCase()
    const ctrl = event.ctrlKey || event.metaKey
    if (ctrl && !event.shiftKey && !event.altKey && key === 'd') duplicateBlock(editor, cursorBlock(editor))
    else if (ctrl && event.shiftKey && key === 'p') moveBlockTo(editor, pageId, cursorBlock(editor))
    else if (event.altKey && event.shiftKey && key === 'l') void copyBlockLink(pageId, cursorBlock(editor))
    else return
    event.preventDefault()
  }

  return (
    <EditorPageContext.Provider value={pageId}>
      <BlockNoteView
        editor={editor}
        theme={theme}
        editable={editable}
        className="page-editor"
        slashMenu={false}
        sideMenu={false}
        onKeyDownCapture={onKeyDown}
      >
        <SuggestionMenuController
          triggerCharacter="/"
          getItems={async (query) => filterSuggestionItems(getSlashItems(editor, pageId), query)}
        />
        <SideMenuController sideMenu={(props) => <SideMenu {...props} dragHandleMenu={BlockActionsMenu} />} />
      </BlockNoteView>
      {/* Clicking below the last block writes after it, as in Notion. */}
      {editable && <div className="editor-tail" aria-hidden="true" onClick={() => writeAtEnd(editor)} />}
    </EditorPageContext.Provider>
  )
}
