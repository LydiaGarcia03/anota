import { useEffect, useMemo, useRef, useState } from 'react'
import { ancestorsOf, type PageTree } from '../db/tree'
import { usePages } from '../pagesContext'
import { Icon, PageIcon } from './icons/Icon'
import { closePagePicker, pagePicker, type PagePickerRequest } from './overlays'

const fold = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

interface Option {
  id: string
  title: string
  icon: string
  path: string
}

function optionsFor(tree: PageTree, request: PagePickerRequest, query: string): Option[] {
  const words = fold(query).split(/\s+/).filter(Boolean)
  const options: Option[] = []
  if (request.allowTopLevel && words.length === 0) options.push({ id: '', title: 'Top level', icon: '', path: '' })
  // Tree order: parents before their children.
  const visit = (parentId: string) => {
    for (const page of tree.childrenOf.get(parentId) ?? []) {
      const title = page.title || 'Untitled'
      if (!request.exclude?.(page) && words.every((word) => fold(title).includes(word))) {
        const path = ancestorsOf(tree, page.id).map((row) => row.title || 'Untitled').join(' / ')
        options.push({ id: page.id, title, icon: page.icon, path })
      }
      visit(page.id)
    }
  }
  visit('')
  return options.slice(0, 50)
}

function Picker({ request }: { request: PagePickerRequest }) {
  const tree = usePages()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(0)
  const listRef = useRef<HTMLUListElement>(null)
  const options = useMemo(() => optionsFor(tree, request, query), [tree, request, query])
  const active = Math.min(selected, options.length - 1)

  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const close = closePagePicker
  const pick = (option: Option | undefined) => {
    if (!option) return
    close()
    request.onPick(option.id)
  }

  return (
    <div className="overlay" onMouseDown={(event) => event.target === event.currentTarget && close()}>
      <div className="picker" role="dialog" aria-label={request.placeholder}>
        <div className="picker-input">
          <Icon name="search" size={18} />
          <input
            autoFocus
            role="combobox"
            aria-expanded="true"
            aria-controls="page-picker-list"
            aria-activedescendant={options[active] ? `page-option-${active}` : undefined}
            placeholder={request.placeholder}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setSelected(0)
            }}
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown') setSelected((active + 1) % Math.max(options.length, 1))
              else if (event.key === 'ArrowUp') setSelected((active - 1 + options.length) % Math.max(options.length, 1))
              else if (event.key === 'Enter') pick(options[active])
              else if (event.key === 'Escape') close()
              else return
              event.preventDefault()
            }}
          />
          <kbd>Esc</kbd>
        </div>
        <ul className="picker-list" id="page-picker-list" role="listbox" ref={listRef}>
          {options.map((option, index) => (
            <li
              key={option.id || 'top'}
              id={`page-option-${index}`}
              role="option"
              aria-selected={index === active}
              className="picker-option"
              onMouseMove={() => setSelected(index)}
              onClick={() => pick(option)}
            >
              {option.id ? <PageIcon icon={option.icon} size={18} /> : <Icon name="home" size={18} />}
              <span className="picker-option-text">
                <span className="picker-option-title">{option.title}</span>
                {option.path && <span className="picker-option-path">{option.path}</span>}
              </span>
            </li>
          ))}
          {options.length === 0 && <li className="picker-empty">No pages found</li>}
        </ul>
      </div>
    </div>
  )
}

/** The page picker of "Move to" and "Link to page". Esc or a click outside closes it. */
export function PagePicker() {
  const open = pagePicker.use()
  return open ? <Picker key={open.key} request={open.request} /> : null
}
