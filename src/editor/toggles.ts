import { defaultToggledState } from '@blocknote/core'
import { openToggles } from '../prefs'

// BlockNote keeps whether each toggle is open in localStorage as `toggle-<blockId>`. Anota
// shares its origin with Tabi, so every key must start with `anota.` (CLAUDE.md). BlockNote
// reads this object everywhere (the frame and the keyboard rules), so replacing its two
// functions moves all of it to one list under `anota.openToggles`.

let open = new Set(openToggles.get())

defaultToggledState.get = (block) => open.has(block.id)

defaultToggledState.set = (block, isOpen) => {
  if (open.has(block.id) === isOpen) return
  open = new Set(open)
  if (isOpen) open.add(block.id)
  else open.delete(block.id)
  openToggles.set([...open])
}
