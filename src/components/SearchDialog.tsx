import { useEffect, useMemo, useRef, useState } from 'react'
import { search, type TextPart } from '../db/search'
import { usePages } from '../pagesContext'
import { openPage } from '../router'
import { BlockTypeIcon, Icon, PageIcon } from './icons/Icon'
import { closeSearch, searchDialog } from './overlays'
import { addPage } from './pageActions'

// Search (docs/mock/08-search.png): pages by title, then blocks inside pages, and
// "Create page" with what was typed.

type Option =
  | { kind: 'page'; id: string; icon: string; title: TextPart[]; path: string }
  | { kind: 'block'; id: string; pageId: string; type: string; text: TextPart[]; path: string }
  | { kind: 'create'; id: 'create' }

function Highlighted({ parts }: { parts: TextPart[] }) {
  return (
    <>
      {parts.map((part, index) => (part.match ? <mark key={index}>{part.text}</mark> : <span key={index}>{part.text}</span>))}
    </>
  )
}

function Search() {
  const tree = usePages()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)

  const options = useMemo<Option[]>(() => {
    const results = search(tree, query)
    const list: Option[] = [
      ...results.pages.map(({ page, title, path }) => ({ kind: 'page' as const, id: page.id, icon: page.icon, title, path })),
      ...results.blocks.map(({ page, block, text }) => ({
        kind: 'block' as const,
        id: `${page.id}/${block.id}`,
        pageId: page.id,
        type: block.type,
        text,
        path: page.title || 'Untitled',
      })),
    ]
    if (query.trim()) list.push({ kind: 'create', id: 'create' })
    return list
  }, [tree, query])

  const active = Math.min(selected, options.length - 1)
  const firstBlock = options.findIndex((option) => option.kind === 'block')
  const pageCount = options.filter((option) => option.kind === 'page').length

  useEffect(() => {
    listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const create = () => {
    closeSearch(false)
    void addPage('', query.trim())
  }

  const choose = (option: Option | undefined) => {
    if (!option) return
    if (option.kind === 'create') return create()
    closeSearch(false)
    if (option.kind === 'page') openPage(option.id)
    else openPage(option.pageId, option.id.split('/')[1])
  }

  const optionProps = (option: Option, index: number) => ({
    id: `search-option-${index}`,
    role: 'option',
    'aria-selected': index === active,
    onMouseMove: () => setSelected(index),
    onClick: () => choose(option),
  })

  return (
    <div className="overlay" onMouseDown={(event) => event.target === event.currentTarget && closeSearch()}>
      <div className="picker search" role="dialog" aria-label="Search">
        <div className="picker-input">
          <Icon name="search" size={18} />
          <input
            autoFocus
            role="combobox"
            aria-expanded="true"
            aria-controls="search-list"
            aria-activedescendant={options[active] ? `search-option-${active}` : undefined}
            placeholder="Search pages and notes…"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setSelected(0)
            }}
            onKeyDown={(event) => {
              const count = Math.max(options.length, 1)
              if (event.key === 'ArrowDown') setSelected((active + 1) % count)
              else if (event.key === 'ArrowUp') setSelected((active - 1 + count) % count)
              else if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                if (query.trim()) create()
              } else if (event.key === 'Enter') choose(options[active])
              else if (event.key === 'Escape') closeSearch()
              else return
              event.preventDefault()
            }}
          />
          <kbd>Esc</kbd>
        </div>

        {query.trim() && (
          <div className="picker-list" id="search-list" role="listbox" aria-label="Results" ref={listRef}>
            {pageCount > 0 && <div className="search-group">Pages</div>}
            {options.map((option, index) => {
              if (option.kind === 'page') {
                return (
                  <div key={option.id} className="picker-option" {...optionProps(option, index)}>
                    <PageIcon icon={option.icon} size={18} />
                    <span className="picker-option-text">
                      <span className="picker-option-title">
                        <Highlighted parts={option.title} />
                      </span>
                      {option.path && <span className="picker-option-path">{option.path}</span>}
                    </span>
                  </div>
                )
              }
              if (option.kind === 'block') {
                return (
                  <div key={option.id} className="search-block">
                    {index === firstBlock && <div className="search-group">Inside pages</div>}
                    <div className="picker-option" {...optionProps(option, index)}>
                      <span className="search-block-icon">
                        <BlockTypeIcon type={option.type} size={18} />
                      </span>
                      <span className="picker-option-text">
                        <span className="picker-option-title">
                          <Highlighted parts={option.text} />
                        </span>
                        <span className="picker-option-path">{option.path}</span>
                      </span>
                    </div>
                  </div>
                )
              }
              return (
                <div key="create" className="search-create">
                  {options.length === 1 && <div className="picker-empty">Nothing found</div>}
                  <div className="picker-option" {...optionProps(option, index)}>
                    <Icon name="plus" size={18} />
                    <span className="picker-option-title">Create page “{query.trim()}”</span>
                    <kbd>Ctrl Enter</kbd>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}

/** The search, opened with Ctrl K or the sidebar's Search. */
export function SearchDialog() {
  const open = searchDialog.use()
  return open ? <Search /> : null
}
