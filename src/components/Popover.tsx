import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface PopoverProps {
  /** The element it opens from: it is placed below it and gets the focus back on close. */
  anchor: HTMLElement | { x: number; y: number }
  onClose: () => void
  label: string
  className?: string
  role?: 'dialog' | 'menu'
  children: ReactNode
}

const MARGIN = 8

/**
 * A floating panel next to an anchor. Esc and a click outside close it, and the focus goes
 * back to the anchor (docs/design.md, Interaction).
 */
export function Popover({ anchor, onClose, label, className, role = 'dialog', children }: PopoverProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<{ left: number; top: number }>()
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  })

  // Below the anchor, kept inside the window.
  useLayoutEffect(() => {
    const panel = ref.current
    if (!panel) return
    const rect = anchor instanceof HTMLElement ? anchor.getBoundingClientRect() : { left: anchor.x, bottom: anchor.y, top: anchor.y }
    const width = panel.offsetWidth
    const height = panel.offsetHeight
    let top = rect.bottom + 4
    if (top + height > window.innerHeight - MARGIN) top = Math.max(MARGIN, rect.top - height - 4)
    const left = Math.min(Math.max(MARGIN, rect.left), window.innerWidth - width - MARGIN)
    setPosition({ left, top })
  }, [anchor])

  // The focus goes in once the panel is placed: a hidden element can't take it.
  const focused = useRef(false)
  useEffect(() => {
    if (!position || focused.current) return
    focused.current = true
    const panel = ref.current
    if (panel?.contains(document.activeElement)) return
    // A text field first (e.g. a search above a list of buttons), then a choice, then the first control.
    const first =
      panel?.querySelector<HTMLElement>('input:not([type="checkbox"]):not([disabled]), textarea') ??
      panel?.querySelector<HTMLElement>('select') ??
      panel?.querySelector<HTMLElement>('button, input, [tabindex="0"]')
    ;(first ?? panel)?.focus()
  }, [position])

  useEffect(() => {
    const panel = ref.current
    const returnTo = anchor instanceof HTMLElement ? anchor : (document.activeElement as HTMLElement | null)
    /** A popover opened from this one (e.g. an option's menu) sits after it in the page. */
    const isTopmost = () => {
      const all = document.querySelectorAll('.popover')
      return all[all.length - 1] === panel
    }
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element
      // A confirmation asked from inside the popover doesn't close it, nor a click in a popover opened from it.
      const inner = target.closest?.('.popover')
      const opened = !!inner && inner !== panel && !!panel && !!(panel.compareDocumentPosition(inner) & Node.DOCUMENT_POSITION_FOLLOWING)
      if (!panel?.contains(target) && !target.closest?.('[data-confirm]') && !opened) closeRef.current()
    }
    // Esc also works when the focus stayed outside (e.g. after a right click); it closes only the top one.
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && isTopmost() && !document.querySelector('[data-confirm]')) {
        event.preventDefault()
        closeRef.current()
      }
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown)
      // Unless something else took the focus (e.g. a dialog opened from this menu).
      const active = document.activeElement
      const lost = !active || active === document.body || !!panel?.contains(active)
      if (lost && returnTo?.isConnected) returnTo.focus()
    }
  }, [anchor])

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.stopPropagation()
      onClose()
    }
  }

  return createPortal(
    <div
      ref={ref}
      className={className ? `popover ${className}` : 'popover'}
      role={role}
      aria-label={label}
      tabIndex={-1}
      style={position ?? { visibility: 'hidden', left: 0, top: 0 }}
      onKeyDown={onKeyDown}
    >
      {children}
    </div>,
    document.body,
  )
}

export interface MenuAction {
  label: string
  icon?: ReactNode
  onSelect: () => void
}

/** A list of actions in a popover, used with the arrow keys or the pointer. */
export function Menu({ actions, ...popover }: Omit<PopoverProps, 'children' | 'role'> & { actions: MenuAction[] }) {
  const moveFocus = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const items = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]')]
    const index = items.indexOf(document.activeElement as HTMLElement)
    const next = event.key === 'ArrowDown' ? index + 1 : index - 1
    items[(next + items.length) % items.length]?.focus()
  }
  return (
    <Popover {...popover} role="menu" className="menu">
      <div onKeyDown={moveFocus}>
        {actions.map((action) => (
          <button
            key={action.label}
            type="button"
            role="menuitem"
            className="menu-item"
            onClick={() => {
              popover.onClose()
              action.onSelect()
            }}
          >
            {action.icon}
            {action.label}
          </button>
        ))}
      </div>
    </Popover>
  )
}
