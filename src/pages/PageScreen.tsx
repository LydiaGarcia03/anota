import { useCallback, useRef, useState } from 'react'
import type * as Y from 'yjs'
import { Icon, PageIcon } from '../components/icons/Icon'
import { IconPicker } from '../components/IconPicker'
import { confirmDeleteForever, restoreFromTrash } from '../components/pageActions'
import { usePageDoc, usePageMeta } from '../db/hooks'
import { writeMeta } from '../db/pageMeta'
import { ancestorsOf } from '../db/tree'
import { DatabaseView } from '../database/DatabaseView'
import { RowProperties } from '../database/RowProperties'
import { usePages } from '../pagesContext'
import { openHome } from '../router'
import { PageEditor } from '../editor/PageEditor'
import type { AnotaEditor } from '../editor/schema'
import { useIsDark } from '../theme'
import { randomGalleryCover } from './coverGallery'
import { PageCover } from './PageCover'

interface PageScreenProps {
  pageId: string
  blockId?: string
  /** In the trash (itself or a page around it): read only, with a banner to restore it. */
  inTrash: boolean
}

/** The banner of a page in the trash, as in Notion. */
function TrashBanner({ pageId }: { pageId: string }) {
  const tree = usePages()
  // The page in the trash may be this one or a page around it.
  const trashed = [tree.byId.get(pageId), ...ancestorsOf(tree, pageId).reverse()].find((row) => row?.trashedAt)
  if (!trashed) return null
  const isThis = trashed.id === pageId
  return (
    <div className="trash-banner" role="status">
      <span>{isThis ? 'This page is in Trash.' : `This page is inside “${trashed.title || 'Untitled'}”, which is in Trash.`}</span>
      <button type="button" className="banner-button" onClick={() => void restoreFromTrash(trashed.id)}>
        <Icon name="restore" />
        Restore page
      </button>
      <button type="button" className="banner-button" onClick={() => confirmDeleteForever(trashed.id, trashed.title, openHome)}>
        <Icon name="trash" />
        Delete forever
      </button>
    </div>
  )
}

function PageBody({ pageId, blockId, doc, inTrash }: PageScreenProps & { doc: Y.Doc }) {
  const meta = usePageMeta(doc)
  const tree = usePages()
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

  const hasCover = !!meta.cover
  const isDatabase = meta.kind === 'database'
  const inDatabase = tree.byId.get(meta.parentId)?.kind === 'database'
  return (
    <>
      {hasCover && <PageCover doc={doc} cover={meta.cover} coverY={meta.coverY} editable={!inTrash} />}
    <article className={`page${hasCover ? ' has-cover' : ''}${isDatabase ? ' is-database' : ''}`}>
      <div className="page-header">
        {meta.icon && (
          <button type="button" className="page-icon-button" aria-label="Change icon" disabled={inTrash} onClick={(event) => setIconAnchor(event.currentTarget)}>
            <PageIcon icon={meta.icon} size={56} />
          </button>
        )}
        {/* Shown on hover above the title, as in Notion. */}
        {!inTrash && (!meta.icon || !hasCover) && (
          <div className="page-header-actions">
            {!meta.icon && (
              <button type="button" className="add-icon-button" onClick={(event) => setIconAnchor(event.currentTarget)}>
                <Icon name="smile" />
                Add icon
              </button>
            )}
            {!hasCover && (
              <button type="button" className="add-icon-button" onClick={() => writeMeta(doc, { cover: randomGalleryCover(), coverY: 50 })}>
                <Icon name="image" />
                Add cover
              </button>
            )}
          </div>
        )}
        <textarea
          className="page-title"
          aria-label="Page title"
          placeholder="Untitled"
          rows={1}
          value={meta.title}
          readOnly={inTrash}
          // A new page starts in its title.
          autoFocus={!meta.title && !blockId && !inTrash}
          onChange={(event) => writeMeta(doc, { title: event.target.value.replace(/\n/g, ' ') })}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || (event.key === 'ArrowDown' && event.currentTarget.selectionStart === event.currentTarget.value.length)) {
              event.preventDefault()
              focusEditor()
            }
          }}
        />
      </div>
      {isDatabase ? (
        <DatabaseView databaseId={pageId} database={doc} editable={!inTrash} />
      ) : (
        <>
          {inDatabase && <RowProperties pageId={pageId} databaseId={meta.parentId} editable={!inTrash} />}
          <PageEditor key={pageId} pageId={pageId} doc={doc} theme={isDark ? 'dark' : 'light'} blockId={blockId} editable={!inTrash} onReady={onReady} />
        </>
      )}
      {iconAnchor && (
        <IconPicker anchor={iconAnchor} icon={meta.icon} onChange={(icon) => writeMeta(doc, { icon })} onClose={() => setIconAnchor(undefined)} />
      )}
    </article>
    </>
  )
}

/** A page: icon, title and blocks. Only shown for a page that exists in the index. */
export function PageScreen({ pageId, blockId, inTrash }: PageScreenProps) {
  const doc = usePageDoc(pageId)
  return (
    <>
      {inTrash && <TrashBanner pageId={pageId} />}
      {doc ? <PageBody pageId={pageId} blockId={blockId} doc={doc} inTrash={inTrash} /> : <p className="page-loading">Loading…</p>}
    </>
  )
}
