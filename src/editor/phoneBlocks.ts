import type { PageIconName, UiIconName } from '../components/icons/paths'
import { canTurnInto, turnInto, turnIntoOptions } from './blockActions'
import { getSlashItems } from './slashMenu'
import type { AnotaEditor } from './schema'

// What the phone's formatting bar adds and changes (docs/mock/11-phone-page.png and
// 12-phone-add-block.png). Blocks are added by the `/` menu's own items, so both behave
// the same: an empty text block becomes the new block, otherwise it goes after it.

export interface AddBlockItem {
  label: string
  icon: UiIconName | PageIconName
  /** The item of the `/` menu that adds it. */
  slashTitle: string
  /** A heading level, drawn on the icon. */
  level?: number
}

/** The mock's blocks first, then the rest of the `/` menu. Database and Columns come later. */
export const addBlockItems: AddBlockItem[] = [
  { label: 'Text', icon: 'text', slashTitle: 'Text' },
  { label: 'Heading', icon: 'heading', slashTitle: 'Heading 1' },
  { label: 'Toggle', icon: 'toggleList', slashTitle: 'Toggle list' },
  { label: 'To-do', icon: 'checkbox', slashTitle: 'To-do list' },
  { label: 'List', icon: 'bulletList', slashTitle: 'Bulleted list' },
  { label: 'Callout', icon: 'info', slashTitle: 'Callout' },
  { label: 'Photo', icon: 'image', slashTitle: 'Image' },
  { label: 'Code', icon: 'code', slashTitle: 'Code' },
  { label: 'Quote', icon: 'quote', slashTitle: 'Quote' },
  { label: 'Page', icon: 'page', slashTitle: 'Page' },
  { label: 'Heading 2', icon: 'heading', slashTitle: 'Heading 2', level: 2 },
  { label: 'Heading 3', icon: 'heading', slashTitle: 'Heading 3', level: 3 },
  { label: 'Toggle heading', icon: 'heading', slashTitle: 'Toggle heading 1', level: 1 },
  { label: 'Toggle heading 2', icon: 'heading', slashTitle: 'Toggle heading 2', level: 2 },
  { label: 'Numbered list', icon: 'numberedList', slashTitle: 'Numbered list' },
  { label: 'Divider', icon: 'divider', slashTitle: 'Divider' },
  { label: 'Table', icon: 'table', slashTitle: 'Table' },
  { label: 'Link to page', icon: 'pageLink', slashTitle: 'Link to page' },
]

export function addBlock(editor: AnotaEditor, pageId: string, slashTitle: string) {
  const item = getSlashItems(editor, pageId).find((candidate) => candidate.title === slashTitle)
  if (!item) return
  editor.focus()
  item.onItemClick()
}

/** The block the cursor is in. */
export const cursorBlockOf = (editor: AnotaEditor) => editor.getTextCursorPosition().block

/** The to-do button: the block becomes a to-do, or back to text. */
export function toggleTodo(editor: AnotaEditor): boolean {
  const block = cursorBlockOf(editor)
  if (!canTurnInto(block)) return false
  const option = turnIntoOptions.find((candidate) => candidate.label === (block.type === 'checkListItem' ? 'Text' : 'To-do list'))
  if (option) turnInto(editor, block, option)
  return true
}

/** "example.com" becomes "https://example.com". Only web, email and phone links: '' otherwise. */
export function normalizeLink(text: string): string {
  const link = text.trim()
  if (!link) return ''
  if (/^(https?:\/\/|mailto:|tel:)/i.test(link)) return link
  return /^[a-z][a-z0-9+.-]*:/i.test(link) && !/^[^:]+:\d/.test(link) ? '' : `https://${link}`
}
