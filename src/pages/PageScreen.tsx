import { useCallback, useRef, useState } from 'react'
import type * as Y from 'yjs'
import { Icon, PageIcon } from '../components/icons/Icon'
import { IconPicker } from '../components/IconPicker'
import { usePageDoc, usePageMeta } from '../db/hooks'
import { writeMeta } from '../db/pageMeta'
import { PageEditor } from '../editor/PageEditor'
import type { AnotaEditor } from '../editor/schema'
import { useIsDark } from '../theme'

interface PageScreenProps {
  pageId: string
  blockId?: string
}

function PageBody({ pageId, blockId, doc }: PageScreenProps & { doc: Y.Doc }) {
  const meta = usePageMeta(doc)
  const isDark = useIsDark()
  const editorRef = useRef<AnotaEditor>(undefined)
  const [iconAnchor, setIconAnchor] = useState<HTMLElement>()
  const onReady = useCallback((editor: AnotaEditor) => {
    editorRef.current = editor
  }, [])

  /** Puts the cursor at the start of the first block. */
  const focusEditor = () => {
    const editor = editorRef.current
    const first = editor?.document[0]
    if (!editor || !first) return
    editor.setTextCursorPosition(first, 'start')
    editor.focus()
  }

  return (
    <article className="page">
      <div className="page-header">
        {meta.icon ? (
          <button type="button" className="page-icon-button" aria-label="Change icon" onClick={(event) => setIconAnchor(event.currentTarget)}>
            <PageIcon icon={meta.icon} size={56} />
          </button>
        ) : (
          <button type="button" className="add-icon-button" onClick={(event) => setIconAnchor(event.currentTarget)}>
            <Icon name="smile" />
            Add icon
          </button>
        )}
        <textarea
          className="page-title"
          aria-label="Page title"
          placeholder="Untitled"
          rows={1}
          value={meta.title}
          // A new page starts in its title.
          autoFocus={!meta.title && !blockId}
          onChange={(event) => writeMeta(doc, { title: event.target.value.replace(/\n/g, ' ') })}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || (event.key === 'ArrowDown' && event.currentTarget.selectionStart === event.currentTarget.value.length)) {
              event.preventDefault()
              focusEditor()
            }
          }}
        />
      </div>
      <PageEditor key={pageId} pageId={pageId} doc={doc} theme={isDark ? 'dark' : 'light'} blockId={blockId} onReady={onReady} />
      {iconAnchor && (
        <IconPicker anchor={iconAnchor} icon={meta.icon} onChange={(icon) => writeMeta(doc, { icon })} onClose={() => setIconAnchor(undefined)} />
      )}
    </article>
  )
}

/** A page: icon, title and blocks. Only shown for a page that exists in the index. */
export function PageScreen({ pageId, blockId }: PageScreenProps) {
  const doc = usePageDoc(pageId)
  if (!doc) return <p className="page-loading">Loading…</p>
  return <PageBody pageId={pageId} blockId={blockId} doc={doc} />
}
