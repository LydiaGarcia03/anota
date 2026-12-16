import { createContext, useContext } from 'react'
import { pickPage, showToast } from '../components/overlays'
import { copyBlockToPage } from '../db/pages'
import { pageUrl } from '../router'
import type { AnotaBlock, AnotaEditor, AnotaPartialBlock } from './schema'

// What the block handle menu does (docs/mock/04-block-actions-menu.png), also by keyboard.

/** The page the editor shows, for actions that need it. */
export const EditorPageContext = createContext('')
export const useEditorPageId = () => useContext(EditorPageContext)

export interface TurnIntoOption {
  label: string
  /** For HeadingIcon, or a line icon name. */
  level?: number
  icon?: 'text' | 'bulletList' | 'numberedList' | 'checkbox' | 'toggleList' | 'info' | 'quote' | 'code'
  block: AnotaPartialBlock
}

export const turnIntoOptions: TurnIntoOption[] = [
  { label: 'Text', icon: 'text', block: { type: 'paragraph' } },
  ...[1, 2, 3, 4].map((level) => ({
    label: `Heading ${level}`,
    level,
    block: { type: 'heading', props: { level, isToggleable: false } } as AnotaPartialBlock,
  })),
  ...[1, 2, 3].map((level) => ({
    label: `Toggle heading ${level}`,
    level,
    block: { type: 'heading', props: { level, isToggleable: true } } as AnotaPartialBlock,
  })),
  { label: 'Bulleted list', icon: 'bulletList', block: { type: 'bulletListItem' } },
  { label: 'Numbered list', icon: 'numberedList', block: { type: 'numberedListItem' } },
  { label: 'To-do list', icon: 'checkbox', block: { type: 'checkListItem' } },
  { label: 'Toggle list', icon: 'toggleList', block: { type: 'toggleListItem' } },
  { label: 'Callout', icon: 'info', block: { type: 'callout' } },
  { label: 'Quote', icon: 'quote', block: { type: 'quote' } },
  { label: 'Code', icon: 'code', block: { type: 'codeBlock' } },
]

/** Blocks whose text can become another kind of block. */
const textBlocks = new Set(['paragraph', 'heading', 'bulletListItem', 'numberedListItem', 'checkListItem', 'toggleListItem', 'callout', 'quote', 'codeBlock'])
export const canTurnInto = (block: AnotaBlock) => textBlocks.has(block.type)

/** Whether `option` is what the block already is. */
export function isCurrentType(block: AnotaBlock, option: TurnIntoOption): boolean {
  if (block.type !== option.block.type) return false
  if (block.type !== 'heading') return true
  const props = option.block.props as { level: number; isToggleable: boolean }
  return block.props.level === props.level && !!block.props.isToggleable === props.isToggleable
}

/** The name shown at the top of the menu, e.g. "Toggle heading 2". */
export function blockLabel(block: AnotaBlock): string {
  const option = turnIntoOptions.find((candidate) => isCurrentType(block, candidate))
  if (option) return option.label
  const names: Record<string, string> = { table: 'Table', divider: 'Divider', pageLink: 'Link to page', heading: `Heading ${'level' in block.props ? block.props.level : ''}` }
  return names[block.type] ?? 'Block'
}

export function turnInto(editor: AnotaEditor, block: AnotaBlock, option: TurnIntoOption) {
  editor.updateBlock(block, option.block)
}

/** A copy of the block (and its nested blocks) without ids, so the editor gives new ones. */
function withoutIds(block: AnotaBlock): AnotaPartialBlock {
  const { id: _id, children, ...rest } = block
  return { ...rest, children: children.map(withoutIds) } as AnotaPartialBlock
}

export function duplicateBlock(editor: AnotaEditor, block: AnotaBlock) {
  const [copy] = editor.insertBlocks([withoutIds(block)], block, 'after')
  if (copy) editor.setTextCursorPosition(copy, 'end')
}

export async function copyBlockLink(pageId: string, block: AnotaBlock) {
  try {
    await navigator.clipboard.writeText(pageUrl(pageId, block.id))
    showToast('Link copied')
  } catch {
    showToast('Could not copy the link')
  }
}

/** Opens the page picker, then moves the block to the end of the chosen page. */
export function moveBlockTo(editor: AnotaEditor, pageId: string, block: AnotaBlock) {
  pickPage({
    placeholder: 'Move to…',
    exclude: (page) => page.id === pageId,
    onPick: (targetId) => {
      void copyBlockToPage(pageId, block.id, targetId).then((copied) => {
        if (!copied) return showToast('Could not move the block')
        // Only after the copy is saved in the other page.
        if (editor.getBlock(block.id)) editor.removeBlocks([block.id])
        showToast('Block moved')
      })
    },
  })
}

/** The block the cursor is in, for keyboard shortcuts. */
export const cursorBlock = (editor: AnotaEditor) => editor.getTextCursorPosition().block
