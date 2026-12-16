import { PageIcon } from '../components/icons/Icon'
import { usePages } from '../pagesContext'
import { openPage, pageHref } from '../router'

/** The `pageLink` block: the linked page's current icon and title. */
export function PageLinkView({ pageId }: { pageId: string }) {
  const page = usePages().byId.get(pageId)
  const missing = !page
  // A page moved to the trash hides its link (CSS), which comes back where it was on restore.
  const trashed = !!page?.trashedAt
  return (
    <a
      className={trashed ? 'page-link-block is-trashed' : 'page-link-block'}
      href={pageHref(pageId)}
      contentEditable={false}
      draggable={false}
      onClick={(event) => {
        event.preventDefault()
        if (!missing && !trashed) openPage(pageId)
      }}
    >
      <PageIcon icon={page?.icon ?? ''} size={18} />
      <span className={missing ? 'page-link-title is-missing' : 'page-link-title'}>
        {missing ? 'Page not found' : page.title || 'Untitled'}
      </span>
    </a>
  )
}
