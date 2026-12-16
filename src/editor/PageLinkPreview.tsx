import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { PageIcon } from '../components/icons/Icon'
import type { PageRow } from '../db/database'

// A card with the start of a linked page, shown while the mouse rests on the link (as in
// Notion). It reads the page index, so the page itself is not opened.

/** Lines of the page shown in the card. */
const MAX_LINES = 6
const WIDTH = 320
const GAP = 6

const lineClass: Record<string, string> = {
  heading: 'is-heading',
  bulletListItem: 'is-bullet',
  numberedListItem: 'is-bullet',
  checkListItem: 'is-check',
  quote: 'is-quote',
  callout: 'is-quote',
  codeBlock: 'is-code',
}

export function PageLinkPreview({ page, anchor }: { page: PageRow; anchor: HTMLElement }) {
  const ref = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<{ left: number; top: number }>()
  const lines = (page.blocks ?? []).filter((block) => block.text.trim()).slice(0, MAX_LINES)

  // Below the link, or above it when there is no room; always inside the window.
  useLayoutEffect(() => {
    const box = anchor.getBoundingClientRect()
    const height = ref.current?.offsetHeight ?? 0
    const below = box.bottom + GAP
    const top = below + height > window.innerHeight - 8 ? Math.max(8, box.top - GAP - height) : below
    const left = Math.min(Math.max(8, box.left), window.innerWidth - WIDTH - 8)
    setPosition({ left, top })
  }, [anchor, page])

  return createPortal(
    <div
      ref={ref}
      className="page-preview"
      role="tooltip"
      style={position ? { left: position.left, top: position.top } : { visibility: 'hidden' }}
    >
      <div className="page-preview-title">
        <PageIcon icon={page.icon} size={20} />
        <span>{page.title || 'Untitled'}</span>
      </div>
      {lines.length ? (
        <div className="page-preview-body">
          {lines.map((line) => (
            <div key={line.id} className={`page-preview-line ${lineClass[line.type] ?? ''}`}>
              {line.text}
            </div>
          ))}
        </div>
      ) : (
        <div className="page-preview-empty">Empty page</div>
      )}
    </div>,
    document.body,
  )
}
