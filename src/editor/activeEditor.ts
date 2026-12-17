import { useSyncExternalStore } from 'react'
import type { AnotaEditor } from './schema'

// The editor being written in, for the phone's formatting bar (docs/design.md, Layout:
// "While editing, the bar becomes the formatting bar").

let active: { editor: AnotaEditor; pageId: string } | undefined
let editing = false
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((listener) => listener())
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function setActiveEditor(editor: AnotaEditor, pageId: string) {
  active = { editor, pageId }
  notify()
}

export function clearActiveEditor(editor: AnotaEditor) {
  if (active?.editor !== editor) return
  active = undefined
  editing = false
  notify()
}

/** Whether the cursor is in the editor (the keyboard is up, on the phone). */
export function setEditing(value: boolean) {
  if (editing === value) return
  editing = value
  notify()
}

export const useActiveEditor = () => useSyncExternalStore(subscribe, () => active)
export const useEditing = () => useSyncExternalStore(subscribe, () => editing && !!active)

/** Marks what keeps the formatting bar while the editor is blurred: a sheet, the bar itself. */
export const KEEPS_EDITING = 'data-keeps-editing'
export const keepsEditing = (target: EventTarget | null) => target instanceof Element && !!target.closest(`[${KEEPS_EDITING}]`)
