import '@blocknote/core/fonts/inter.css'
import '@blocknote/mantine/style.css'
import { filterSuggestionItems } from '@blocknote/core'
import { withCollaboration } from '@blocknote/core/yjs'
import { BlockNoteView } from '@blocknote/mantine'
import {
  FormattingToolbar,
  FormattingToolbarController,
  SideMenu,
  SideMenuController,
  SuggestionMenuController,
  useCreateBlockNote,
  useSelectedBlocks,
  type FormattingToolbarProps,
} from '@blocknote/react'
import { useEffect, type ClipboardEvent, type DragEvent, type KeyboardEvent } from 'react'
import type * as Y from 'yjs'
import { openPhotoViewer, showToast } from '../components/overlays'
import { contentOf } from '../db/pageMeta'
import { resolvePhotoUrl } from '../db/photos'
import { clearActiveEditor, keepsEditing, setActiveEditor, setEditing } from './activeEditor'
import { BlockActionsMenu } from './BlockActionsMenu'
import { copyBlockLink, cursorBlock, duplicateBlock, EditorPageContext, moveBlockTo } from './blockActions'
import { storeImageFile } from './imageActions'
import { Outline } from './Outline'
import { schema, type AnotaEditor } from './schema'
import { showBlock } from './scrollToBlock'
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

/** Puts the cursor in an empty text block at the end, adding one if the last block isn't. */
function writeAtEnd(editor: AnotaEditor) {
  const last = editor.document.at(-1)
  if (!last) return
  const isEmptyText = last.type === 'paragraph' && Array.isArray(last.content) && last.content.length === 0 && last.children.length === 0
  const target = isEmptyText ? last : editor.insertBlocks([{ type: 'paragraph' }], last, 'after')[0]
  editor.setTextCursorPosition(target, 'end')
  editor.focus()
}

/** The text formatting bar; an image has its own toolbar instead. */
function TextToolbar(props: FormattingToolbarProps) {
  const selected = useSelectedBlocks()
  if (selected.some((block) => block.type === 'image')) return null
  return <FormattingToolbar {...props} />
}

/** Only images can be added as files: anything else is refused before BlockNote sees it. */
function refuseOtherFiles(event: ClipboardEvent | DragEvent) {
  const data = 'clipboardData' in event ? event.clipboardData : event.dataTransfer
  const files = [...(data?.files ?? [])]
  if (!files.length || files.every((file) => file.type.startsWith('image/'))) return
  event.preventDefault()
  event.stopPropagation()
  showToast('Only images can be added to a page')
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
      // Photos are stored on the device (src/db/photos.ts), never uploaded.
      uploadFile: storeImageFile,
      resolveFileUrl: async (url) => (await resolvePhotoUrl(url)) ?? url,
    }),
    [doc],
  ) as AnotaEditor

  useEffect(() => {
    onReady?.(editor)
  }, [editor, onReady])

  // The phone's formatting bar works on this editor while the cursor is in it.
  useEffect(() => {
    if (!editable) return
    setActiveEditor(editor, pageId)
    return () => clearActiveEditor(editor)
  }, [editor, pageId, editable])

  /** After the focus settles: still in the text, or in a sheet or bar that keeps it. */
  const onBlur = () =>
    setTimeout(() => {
      const focused = document.activeElement
      setEditing(!!focused && (keepsEditing(focused) || !!focused.closest('.page-editor')))
    })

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
    // As in Notion, Space opens a selected image full screen.
    else if (key === ' ' && !ctrl && !event.altKey && cursorBlock(editor).type === 'image') {
      const image = document.querySelector<HTMLImageElement>(`.bn-block-outer[data-id="${CSS.escape(cursorBlock(editor).id)}"] .image-frame img`)
      if (!image) return
      openPhotoViewer(image.src, image.alt || 'Image')
    } else return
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
        formattingToolbar={false}
        filePanel={false}
        onKeyDownCapture={onKeyDown}
        onFocus={() => editable && setEditing(true)}
        onBlur={onBlur}
        onPasteCapture={refuseOtherFiles}
        onDropCapture={refuseOtherFiles}
      >
        <FormattingToolbarController formattingToolbar={TextToolbar} />
        <SuggestionMenuController
          triggerCharacter="/"
          getItems={async (query) => filterSuggestionItems(getSlashItems(editor, pageId), query)}
        />
        <SideMenuController sideMenu={(props) => <SideMenu {...props} dragHandleMenu={BlockActionsMenu} />} />
      </BlockNoteView>
      {/* Clicking below the last block writes after it, as in Notion. */}
      {editable && <div className="editor-tail" aria-hidden="true" onClick={() => writeAtEnd(editor)} />}
      <Outline editor={editor} />
    </EditorPageContext.Provider>
  )
}
