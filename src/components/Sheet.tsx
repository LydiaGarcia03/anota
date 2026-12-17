import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { KEEPS_EDITING } from '../editor/activeEditor'
import { Icon } from './icons/Icon'

interface SheetProps {
  title: string
  onClose: () => void
  children: ReactNode
}

/**
 * A panel that rises from the bottom of the phone (docs/mock/12-phone-add-block.png). Esc,
 * the close button and a tap above it close it. While it is open, the formatting bar stays.
 */
export function Sheet({ title, onClose, children }: SheetProps) {
  const ref = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  })

  useEffect(() => {
    // Unless a field in it took the focus (autoFocus).
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      closeRef.current()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [])

  return createPortal(
    <div className="sheet-layer" {...{ [KEEPS_EDITING]: '' }}>
      <button type="button" className="sheet-scrim" aria-label="Close" tabIndex={-1} onClick={onClose} />
      <div ref={ref} className="sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        <div className="sheet-head">
          <h2>{title}</h2>
          <button type="button" className="icon-button" aria-label="Close" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>,
    document.body,
  )
}
