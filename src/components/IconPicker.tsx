import { loadFrimousseData, searchEmojis, type FrimousseEmojiData } from '@blocknote/core/emoji-data'
import { useEffect, useMemo, useState } from 'react'
import { Icon } from './icons/Icon'
import { iconColors, lineIcon, pageIcons, parseIcon, type IconColor, type PageIconName } from './icons/paths'
import { Popover } from './Popover'

interface IconPickerProps {
  anchor: HTMLElement
  icon: string
  onChange: (icon: string) => void
  onClose: () => void
}

const colorNames: Record<IconColor, string> = { muted: 'Gray', text: 'Default', accent: 'Amber', blue: 'Blue', green: 'Green', pink: 'Pink' }

function LineIcons({ icon, onPick }: { icon: string; onPick: (icon: string) => void }) {
  const current = parseIcon(icon)
  const [color, setColor] = useState<IconColor>(current.kind === 'line' ? current.color : 'accent')
  return (
    <>
      <div className="icon-colors" role="radiogroup" aria-label="Color">
        {iconColors.map((name) => (
          <button
            key={name}
            type="button"
            role="radio"
            aria-checked={color === name}
            aria-label={colorNames[name]}
            title={colorNames[name]}
            className="icon-color"
            style={{ color: `var(--${name})` }}
            onClick={() => setColor(name)}
          />
        ))}
      </div>
      <div className="icon-grid">
        {(Object.keys(pageIcons) as PageIconName[]).map((name) => (
          <button
            key={name}
            type="button"
            className="icon-cell"
            aria-label={name}
            title={name}
            style={{ color: `var(--${color})` }}
            aria-pressed={current.kind === 'line' && current.name === name && current.color === color}
            onClick={() => onPick(lineIcon(name, color))}
          >
            <Icon name={name} size={20} />
          </button>
        ))}
      </div>
    </>
  )
}

function Emojis({ onPick }: { onPick: (icon: string) => void }) {
  const [data, setData] = useState<FrimousseEmojiData>()
  const [query, setQuery] = useState('')
  useEffect(() => {
    let active = true
    // English only: the other languages' emoji names are never downloaded.
    void loadFrimousseData('en').then((loaded) => active && setData(loaded))
    return () => {
      active = false
    }
  }, [])
  const groups = useMemo(() => {
    if (!data) return []
    const found = query.trim() ? searchEmojis(data.emojis, query) : data.emojis
    if (query.trim()) return [{ label: 'Results', emojis: found }]
    return data.categories.map((category) => ({
      label: category.label,
      emojis: found.filter((emoji) => emoji.category === category.index),
    }))
  }, [data, query])

  return (
    <>
      <input
        className="icon-search"
        type="search"
        placeholder="Search emoji"
        aria-label="Search emoji"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <div className="emoji-scroll">
        {!data && <p className="icon-empty">Loading…</p>}
        {data && groups.every((group) => group.emojis.length === 0) && <p className="icon-empty">No emoji found</p>}
        {groups.map(
          (group) =>
            group.emojis.length > 0 && (
              <section key={group.label}>
                <h3 className="emoji-group">{group.label}</h3>
                <div className="emoji-grid">
                  {group.emojis.map((emoji) => (
                    <button key={emoji.emoji} type="button" className="emoji-cell" aria-label={emoji.label} title={emoji.label} onClick={() => onPick(emoji.emoji)}>
                      {emoji.emoji}
                    </button>
                  ))}
                </div>
              </section>
            ),
        )}
      </div>
    </>
  )
}

/** Chooses a page's icon: a line icon in a color, or an emoji. */
export function IconPicker({ anchor, icon, onChange, onClose }: IconPickerProps) {
  const [tab, setTab] = useState<'icons' | 'emoji'>(parseIcon(icon).kind === 'emoji' ? 'emoji' : 'icons')
  const pick = (value: string) => {
    onChange(value)
    onClose()
  }
  return (
    <Popover anchor={anchor} onClose={onClose} label="Page icon" className="icon-picker">
      <div className="icon-picker-head">
        <div className="tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === 'icons'} className="tab" onClick={() => setTab('icons')}>
            Icons
          </button>
          <button type="button" role="tab" aria-selected={tab === 'emoji'} className="tab" onClick={() => setTab('emoji')}>
            Emoji
          </button>
        </div>
        {icon && (
          <button type="button" className="text-button" onClick={() => pick('')}>
            Remove
          </button>
        )}
      </div>
      <div role="tabpanel" className="icon-picker-body">
        {tab === 'icons' ? <LineIcons icon={icon} onPick={pick} /> : <Emojis onPick={pick} />}
      </div>
    </Popover>
  )
}
