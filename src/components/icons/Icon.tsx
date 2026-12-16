import { pageIcons, parseIcon, uiIcons, type PageIconName, type UiIconName } from './paths'

interface IconProps {
  name: UiIconName | PageIconName
  size?: number
  className?: string
}

/** A line icon. Decorative: the button or text around it carries the name. */
export function Icon({ name, size = 16, className }: IconProps) {
  const d = name in uiIcons ? uiIcons[name as UiIconName] : pageIcons[name as PageIconName]
  return (
    <svg
      className={className ? `icon ${className}` : 'icon'}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  )
}

/** "H" with the level, for headings in menus. */
export function HeadingIcon({ level, size = 16 }: { level: number; size?: number }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" aria-hidden="true">
      <path d="M3 6v12M12 6v12M3 12h9" />
      <text x="15.5" y="19" fontSize="10" fontWeight="600" fill="currentColor" stroke="none">
        {level}
      </text>
    </svg>
  )
}

const blockTypeIcons: Record<string, UiIconName> = {
  heading: 'heading',
  bulletListItem: 'bulletList',
  numberedListItem: 'numberedList',
  checkListItem: 'checkbox',
  toggleListItem: 'toggleList',
  callout: 'info',
  quote: 'quote',
  codeBlock: 'code',
  table: 'table',
  pageLink: 'pageLink',
}

/** The icon of a kind of block (stored type name, e.g. `checkListItem`). */
export function BlockTypeIcon({ type, size = 16 }: { type: string; size?: number }) {
  return <Icon name={blockTypeIcons[type] ?? 'text'} size={size} />
}

/**
 * A page's icon: a line icon in its color, an emoji, or (none chosen) a gray page.
 * `size` is the box; an emoji is drawn a little smaller to look the same size.
 */
export function PageIcon({ icon, size = 16 }: { icon: string; size?: number }) {
  const parsed = parseIcon(icon)
  if (parsed.kind === 'emoji') {
    return (
      <span className="page-icon page-icon-emoji" style={{ width: size, height: size, fontSize: size * 0.85 }} aria-hidden="true">
        {parsed.emoji}
      </span>
    )
  }
  const name = parsed.kind === 'line' ? parsed.name : 'page'
  const color = parsed.kind === 'line' ? parsed.color : 'muted'
  return (
    <span className="page-icon" style={{ color: `var(--${color})` }} aria-hidden="true">
      <Icon name={name} size={size} />
    </span>
  )
}
