import { useEffect, useState } from 'react'
import type { AnotaBlock, AnotaEditor } from './schema'
import { blockElement, showBlock } from './scrollToBlock'

// The floating outline of the page's headings (docs/mock/01-page-toggles.png): one dash per
// heading at the right edge, the current one in the accent. As in Notion, hovering shows
// their names, and a click scrolls there.

interface Heading {
  id: string
  level: number
  text: string
}

/** Headings in page order, nested ones included (e.g. inside a toggle). */
function headingsOf(blocks: AnotaBlock[], list: Heading[] = []): Heading[] {
  for (const block of blocks) {
    if (block.type === 'heading' && Array.isArray(block.content)) {
      const text = block.content.map((part) => ('text' in part ? part.text : '')).join('').trim()
      if (text) list.push({ id: block.id, level: block.props.level, text })
    }
    headingsOf(block.children, list)
  }
  return list
}

const sameHeadings = (a: Heading[], b: Heading[]) =>
  a.length === b.length && a.every((heading, i) => heading.id === b[i].id && heading.text === b[i].text && heading.level === b[i].level)

/** Shown from two headings on. */
const MIN_HEADINGS = 2
/** A heading counts as current once it is this close to the top of the page area. */
const TOP_OFFSET = 120

export function Outline({ editor }: { editor: AnotaEditor }) {
  const [headings, setHeadings] = useState<Heading[]>(() => headingsOf(editor.document))
  const [current, setCurrent] = useState<string>()

  useEffect(() => {
    const update = () => setHeadings((previous) => {
      const next = headingsOf(editor.document)
      return sameHeadings(previous, next) ? previous : next
    })
    update()
    return editor.onChange(update)
  }, [editor])

  // The current heading: the last one above the top of the page area.
  useEffect(() => {
    const scroller = document.querySelector('.main')
    if (!scroller || headings.length < MIN_HEADINGS) return
    let frame = 0
    const measure = () => {
      frame = 0
      const top = scroller.getBoundingClientRect().top + TOP_OFFSET
      let found = headings[0]?.id
      for (const heading of headings) {
        const element = blockElement(heading.id)
        // Hidden in a closed toggle: skip it.
        if (!element || element.offsetParent === null) continue
        if (element.getBoundingClientRect().top <= top) found = heading.id
        else break
      }
      setCurrent(found)
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure)
    }
    measure()
    scroller.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      scroller.removeEventListener('scroll', onScroll)
      cancelAnimationFrame(frame)
    }
  }, [headings])

  if (headings.length < MIN_HEADINGS) return null

  return (
    <nav className="outline" aria-label="Outline">
      <div className="outline-dashes" aria-hidden="true">
        {headings.map((heading) => (
          <span key={heading.id} className={`outline-dash level-${heading.level}${heading.id === current ? ' is-current' : ''}`} />
        ))}
      </div>
      <ul className="outline-panel">
        {headings.map((heading) => (
          <li key={heading.id}>
            <button
              type="button"
              className={`outline-item level-${heading.level}`}
              aria-current={heading.id === current ? 'location' : undefined}
              onClick={() => showBlock(heading.id, { flash: false, block: 'start' })}
            >
              {heading.text}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}
