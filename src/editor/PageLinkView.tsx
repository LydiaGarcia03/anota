import { useEffect, useRef, useState } from 'react'
import { PageIcon } from '../components/icons/Icon'
import { usePages } from '../pagesContext'
import { openPage, pageHref } from '../router'
import { PageLinkPreview } from './PageLinkPreview'

/** How long the mouse rests on a link before its preview shows, in ms. */
const PREVIEW_DELAY = 450

/** The `pageLink` block: the linked page's current icon and title. */
export function PageLinkView({ pageId }: { pageId: string }) {
  const page = usePages().byId.get(pageId)
  const missing = !page
  // A page moved to the trash hides its link (CSS), which comes back where it was on restore.
  const trashed = !!page?.trashedAt
  const timer = useRef(0)
  const [previewAnchor, setPreviewAnchor] = useState<HTMLElement>()

  useEffect(() => () => clearTimeout(timer.current), [])

  const hidePreview = () => {
    clearTimeout(timer.current)
    setPreviewAnchor(undefined)
  }

  return (
    <a
      className={trashed ? 'page-link-block is-trashed' : 'page-link-block'}
      href={pageHref(pageId)}
      contentEditable={false}
      draggable={false}
      onPointerEnter={(event) => {
        // Only a mouse rests on a link; a touch would open the page anyway.
        if (event.pointerType !== 'mouse' || missing || trashed) return
        const link = event.currentTarget
        clearTimeout(timer.current)
        timer.current = window.setTimeout(() => setPreviewAnchor(link), PREVIEW_DELAY)
      }}
      onPointerLeave={hidePreview}
      onPointerDown={hidePreview}
      onClick={(event) => {
        event.preventDefault()
        if (!missing && !trashed) openPage(pageId)
      }}
    >
      <PageIcon icon={page?.icon ?? ''} size={18} />
      <span className={missing ? 'page-link-title is-missing' : 'page-link-title'}>
        {missing ? 'Page not found' : page.title || 'Untitled'}
      </span>
      {previewAnchor && page && <PageLinkPreview page={page} anchor={previewAnchor} />}
    </a>
  )
}
