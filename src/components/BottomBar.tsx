import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { canTurnInto, isCurrentType, turnInto, turnIntoOptions } from '../editor/blockActions'
import { KEEPS_EDITING, useActiveEditor, useEditing } from '../editor/activeEditor'
import { addBlock, addBlockItems, cursorBlockOf, normalizeLink, toggleTodo } from '../editor/phoneBlocks'
import type { AnotaEditor } from '../editor/schema'
import { SETTINGS_HREF } from '../router'
import { HeadingIcon, Icon } from './icons/Icon'
import type { UiIconName } from './icons/paths'
import { openSearch, showToast } from './overlays'
import { addPage } from './pageActions'
import { Sheet } from './Sheet'

// The phone's bottom bar (docs/mock/10-phone-home.png): home, search, new page, settings.
// While writing it becomes the formatting bar above the keyboard (docs/mock/11-phone-page.png).
// Hidden on the computer by CSS.

export function BottomBar({ screen }: { screen: 'home' | 'page' | 'settings' }) {
  const active = useActiveEditor()
  const editing = useEditing()
  if (editing && active) return <FormatBar editor={active.editor} pageId={active.pageId} />

  return (
    <nav className="bottom-bar" aria-label="App">
      <a className={screen === 'home' ? 'bottom-bar-button is-current' : 'bottom-bar-button'} href="#/" aria-label="Home" aria-current={screen === 'home' ? 'page' : undefined}>
        <Icon name="home" size={22} />
      </a>
      <button type="button" className="bottom-bar-button" aria-label="Search" onClick={openSearch}>
        <Icon name="search" size={22} />
      </button>
      <button type="button" className="bottom-bar-button" aria-label="New page" onClick={() => void addPage()}>
        <Icon name="plus" size={22} />
      </button>
      <a className={screen === 'settings' ? 'bottom-bar-button is-current' : 'bottom-bar-button'} href={SETTINGS_HREF} aria-label="Settings" aria-current={screen === 'settings' ? 'page' : undefined}>
        <Icon name="settings" size={22} />
      </a>
    </nav>
  )
}

/** Re-renders when the selection or the document changes, e.g. to show bold as on. */
function useEditorTick(editor: AnotaEditor) {
  const [, setTick] = useState(0)
  useEffect(() => {
    const bump = () => setTick((tick) => tick + 1)
    const offSelection = editor.onSelectionChange(bump)
    const offChange = editor.onChange(bump)
    return () => {
      offSelection?.()
      offChange?.()
    }
  }, [editor])
}

type SheetName = 'add' | 'turnInto' | 'link'

function FormatBar({ editor, pageId }: { editor: AnotaEditor; pageId: string }) {
  useEditorTick(editor)
  const [sheet, setSheet] = useState<SheetName>()
  const block = cursorBlockOf(editor)
  const bold = !!editor.getActiveStyles().bold

  /** Back to the text, keyboard up. */
  const close = () => {
    setSheet(undefined)
    editor.focus()
  }

  const button = (icon: UiIconName, label: string, onClick: () => void, pressed?: boolean, accent?: boolean): ReactNode => (
    <button
      type="button"
      className={accent ? 'format-bar-button is-accent' : 'format-bar-button'}
      aria-label={label}
      aria-pressed={pressed}
      // Keeps the cursor (and the keyboard) in the text.
      onPointerDown={(event) => event.preventDefault()}
      onClick={onClick}
    >
      <Icon name={icon} size={22} />
    </button>
  )

  return (
    <>
      <div className="bottom-bar format-bar" role="toolbar" aria-label="Formatting" {...{ [KEEPS_EDITING]: '' }}>
        {button('plus', 'Add block', () => setSheet('add'), undefined, true)}
        {button('turnInto', 'Turn into', () => (canTurnInto(block) ? setSheet('turnInto') : showToast('This block can’t be turned into another')))}
        {button('bold', 'Bold', () => editor.toggleStyles({ bold: true }), bold)}
        {button('checkbox', 'To-do', () => toggleTodo(editor) || showToast('This block can’t be a to-do'), block.type === 'checkListItem')}
        {button('image', 'Add photo', () => addBlock(editor, pageId, 'Image'))}
        {button('link', 'Link', () => setSheet('link'), !!editor.getSelectedLinkUrl())}
        {button('undo', 'Undo', () => editor.undo())}
      </div>

      {sheet === 'add' && (
        <Sheet title="Add block" onClose={close}>
          <div className="add-block-grid">
            {addBlockItems.map((item) => (
              <button
                key={item.label}
                type="button"
                className="add-block-item"
                onClick={() => {
                  setSheet(undefined)
                  addBlock(editor, pageId, item.slashTitle)
                }}
              >
                {item.level ? <HeadingIcon level={item.level} size={20} /> : <Icon name={item.icon} size={20} />}
                {item.label}
              </button>
            ))}
          </div>
        </Sheet>
      )}

      {sheet === 'turnInto' && (
        <Sheet title="Turn into" onClose={close}>
          <div className="sheet-list">
            {turnIntoOptions.map((option) => (
              <button
                key={option.label}
                type="button"
                className="sheet-list-item"
                aria-pressed={isCurrentType(block, option)}
                onClick={() => {
                  turnInto(editor, block, option)
                  close()
                }}
              >
                {option.level ? <HeadingIcon level={option.level} size={20} /> : <Icon name={option.icon ?? 'text'} size={20} />}
                <span>{option.label}</span>
                {isCurrentType(block, option) && <Icon name="check" size={18} />}
              </button>
            ))}
          </div>
        </Sheet>
      )}

      {sheet === 'link' && <LinkSheet editor={editor} onClose={close} />}
    </>
  )
}

/** Adds a link to the selected text, or a link as text where the cursor is. */
function LinkSheet({ editor, onClose }: { editor: AnotaEditor; onClose: () => void }) {
  const [value, setValue] = useState(() => editor.getSelectedLinkUrl() ?? '')
  const selected = editor.getSelectedText()

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    const url = normalizeLink(value)
    if (!url) return showToast('Use a web, email or phone link')
    editor.focus()
    if (selected) editor.createLink(url)
    else editor.createLink(url, value.trim())
    onClose()
  }

  return (
    <Sheet title={selected ? 'Link the selected text' : 'Add a link'} onClose={onClose}>
      <form className="link-sheet" onSubmit={onSubmit}>
        <input
          // Text, not "url": "example.com" is accepted and completed by normalizeLink.
          type="text"
          inputMode="url"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          className="link-sheet-input"
          placeholder="Paste or type a link"
          aria-label="Link"
          value={value}
          autoFocus
          onChange={(event) => setValue(event.target.value)}
        />
        <button type="submit" className="primary-button">
          {editor.getSelectedLinkUrl() ? 'Save' : 'Add link'}
        </button>
      </form>
    </Sheet>
  )
}
