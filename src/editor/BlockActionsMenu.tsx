import { SideMenuExtension } from '@blocknote/core/extensions'
import {
  BlockColorsItem,
  DragHandleMenu,
  RemoveBlockItem,
  useBlockNoteEditor,
  useComponentsContext,
  useExtensionState,
  usePortalElement,
} from '@blocknote/react'
import { HeadingIcon, Icon } from '../components/icons/Icon'
import {
  blockLabel,
  canTurnInto,
  copyBlockLink,
  duplicateBlock,
  isCurrentType,
  moveBlockTo,
  turnInto,
  turnIntoOptions,
  useEditorPageId,
} from './blockActions'
import type { AnotaEditor } from './schema'

/** The menu of the block handle (docs/mock/04-block-actions-menu.png). */
export function BlockActionsMenu() {
  const Components = useComponentsContext()!
  const portalElement = usePortalElement()
  const editor = useBlockNoteEditor() as AnotaEditor
  const pageId = useEditorPageId()
  const blockId = useExtensionState(SideMenuExtension, { editor, selector: (state) => state?.blockId })
  const block = blockId ? editor.getBlock(blockId) : undefined
  if (!block) return null
  const Menu = Components.Generic.Menu

  return (
    <DragHandleMenu>
      <Menu.Label>{blockLabel(block)}</Menu.Label>
      {canTurnInto(block) && (
        <Menu.Root sub position="right" portalElement={portalElement}>
          <Menu.Trigger sub>
            <Menu.Item className="bn-menu-item" subTrigger icon={<Icon name="turnInto" />}>
              Turn into
            </Menu.Item>
          </Menu.Trigger>
          <Menu.Dropdown sub className="bn-menu-dropdown turn-into-menu">
            {turnIntoOptions.map((option) => (
              <Menu.Item
                key={option.label}
                className="bn-menu-item"
                icon={option.level ? <HeadingIcon level={option.level} /> : <Icon name={option.icon ?? 'text'} />}
                checked={isCurrentType(block, option)}
                onClick={() => turnInto(editor, block, option)}
              >
                {option.label}
              </Menu.Item>
            ))}
          </Menu.Dropdown>
        </Menu.Root>
      )}
      <BlockColorsItem>
        <span className="menu-item-with-icon">
          <Icon name="droplet" />
          Color
        </span>
      </BlockColorsItem>
      <Menu.Divider />
      <Menu.Item className="bn-menu-item" icon={<Icon name="link" />} onClick={() => void copyBlockLink(pageId, block)}>
        <span className="menu-item-row">
          Copy link to block<kbd>Alt Shift L</kbd>
        </span>
      </Menu.Item>
      <Menu.Item className="bn-menu-item" icon={<Icon name="duplicate" />} onClick={() => duplicateBlock(editor, block)}>
        <span className="menu-item-row">
          Duplicate<kbd>Ctrl D</kbd>
        </span>
      </Menu.Item>
      <Menu.Item className="bn-menu-item" icon={<Icon name="arrowRight" />} onClick={() => moveBlockTo(editor, pageId, block)}>
        <span className="menu-item-row">
          Move to<kbd>Ctrl Shift P</kbd>
        </span>
      </Menu.Item>
      <RemoveBlockItem>
        <span className="menu-item-with-icon">
          <Icon name="trash" />
          Delete
        </span>
      </RemoveBlockItem>
    </DragHandleMenu>
  )
}
