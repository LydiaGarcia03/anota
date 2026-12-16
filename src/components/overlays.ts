import { useSyncExternalStore } from 'react'
import type { PageRow } from '../db/database'

// App-wide overlays opened from anywhere (sidebar, editor menus): the page picker and toasts.

function createStore<T>(initial: T) {
  let value = initial
  const listeners = new Set<() => void>()
  const subscribe = (onChange: () => void) => {
    listeners.add(onChange)
    return () => listeners.delete(onChange)
  }
  return {
    get: () => value,
    set(next: T) {
      value = next
      listeners.forEach((listener) => listener())
    },
    use: () => useSyncExternalStore(subscribe, () => value),
  }
}

export interface PagePickerRequest {
  /** Shown as the input's placeholder, e.g. "Move to…". */
  placeholder: string
  /** Pages that can't be chosen are left out. */
  exclude?: (page: PageRow) => boolean
  /** Offers "Top level" first (moving a page out of every other page). */
  allowTopLevel?: boolean
  onPick: (pageId: string) => void
}

interface OpenPicker {
  request: PagePickerRequest
  /** Changes with each opening, so the picker starts fresh. */
  key: number
  /** Gets the focus back when the picker closes. */
  opener: HTMLElement | null
}

export const pagePicker = createStore<OpenPicker | undefined>(undefined)

/** Opens the page picker; it closes itself after a pick or Esc. */
export function pickPage(request: PagePickerRequest) {
  const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
  pagePicker.set({ request, key: Date.now(), opener })
}

/** Closes the picker and gives the focus back to what opened it. */
export function closePagePicker() {
  const open = pagePicker.get()
  pagePicker.set(undefined)
  if (open?.opener?.isConnected) open.opener.focus()
}

/** The search (Ctrl K). Holds what had the focus, to give it back on close. */
export const searchDialog = createStore<{ opener: HTMLElement | null } | undefined>(undefined)

export function openSearch() {
  if (searchDialog.get()) return
  const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
  searchDialog.set({ opener })
}

/** Closes the search; `restoreFocus` is false when it opened a page. */
export function closeSearch(restoreFocus = true) {
  const open = searchDialog.get()
  searchDialog.set(undefined)
  if (restoreFocus && open?.opener?.isConnected) open.opener.focus()
}

export interface Toast {
  id: number
  text: string
  /** A button in the message, e.g. "Undo". */
  action?: { label: string; onClick: () => void }
}

export const toast = createStore<Toast | undefined>(undefined)
let toastTimer: ReturnType<typeof setTimeout> | undefined

/** A short message at the bottom of the screen. With an action it stays longer. */
export function showToast(text: string, action?: Toast['action']) {
  if (toastTimer) clearTimeout(toastTimer)
  toast.set({ id: Date.now(), text, action })
  toastTimer = setTimeout(() => toast.set(undefined), action ? 6000 : 2500)
}

export function hideToast() {
  if (toastTimer) clearTimeout(toastTimer)
  toast.set(undefined)
}

/** A photo shown full screen (as Notion's image viewer). */
export const photoViewer = createStore<{ src: string; name: string; opener: HTMLElement | null } | undefined>(undefined)

export function openPhotoViewer(src: string, name: string) {
  const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
  photoViewer.set({ src, name, opener })
}

export function closePhotoViewer() {
  const open = photoViewer.get()
  photoViewer.set(undefined)
  if (open?.opener?.isConnected) open.opener.focus()
}

export interface ConfirmRequest {
  title: string
  text?: string
  /** The button that does it, e.g. "Delete forever". */
  confirmLabel: string
  /** Red, for what deletes (default). False for a safe action like "Import". */
  danger?: boolean
  onConfirm: () => void
}

export const confirmDialog = createStore<{ request: ConfirmRequest; opener: HTMLElement | null } | undefined>(undefined)

/** Asks before doing something that can't be undone. */
export function askConfirm(request: ConfirmRequest) {
  const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
  confirmDialog.set({ request, opener })
}

export function closeConfirm() {
  const open = confirmDialog.get()
  confirmDialog.set(undefined)
  if (open?.opener?.isConnected) open.opener.focus()
}
