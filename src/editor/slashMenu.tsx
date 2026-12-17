import { getDefaultSlashMenuItems, insertOrUpdateBlockForSlashMenu } from '@blocknote/core'
import type { DefaultSuggestionItem } from '@blocknote/core/extensions'
import type { DefaultReactSuggestionItem } from '@blocknote/react'
import type { JSX } from 'react'
import { HeadingIcon, Icon } from '../components/icons/Icon'
import { pickPage } from '../components/overlays'
import { createDatabase } from '../db/databases'
import { createPage } from '../db/pages'
import { openPage } from '../router'
import { requestImagePanel } from './imageActions'
import type { AnotaEditor } from './schema'

// The `/` menu (docs/mock/02-blocks-slash-menu.png), with Anota's names and icons. Badges
// show the Markdown shortcut of each block.

const BASIC = 'Basic blocks'
const PAGES = 'Pages'
const MEDIA = 'Media and data'

type Key = DefaultSuggestionItem['key']

/** How each of BlockNote's items shows here, in menu order. Items not listed are left out. */
const defaults: Partial<Record<Key, { title: string; icon: JSX.Element; badge?: string; group: string; aliases?: string[] }>> = {
  paragraph: { title: 'Text', icon: <Icon name="text" />, group: BASIC, aliases: ['paragraph', 'p'] },
  heading: { title: 'Heading 1', icon: <HeadingIcon level={1} />, badge: '#', group: BASIC, aliases: ['h1', 'title'] },
  heading_2: { title: 'Heading 2', icon: <HeadingIcon level={2} />, badge: '##', group: BASIC, aliases: ['h2', 'subtitle'] },
  heading_3: { title: 'Heading 3', icon: <HeadingIcon level={3} />, badge: '###', group: BASIC, aliases: ['h3'] },
  heading_4: { title: 'Heading 4', icon: <HeadingIcon level={4} />, badge: '####', group: BASIC, aliases: ['h4'] },
  toggle_heading: { title: 'Toggle heading 1', icon: <HeadingIcon level={1} />, group: BASIC, aliases: ['collapsible', 'th1'] },
  toggle_heading_2: { title: 'Toggle heading 2', icon: <HeadingIcon level={2} />, group: BASIC, aliases: ['collapsible', 'th2'] },
  toggle_heading_3: { title: 'Toggle heading 3', icon: <HeadingIcon level={3} />, group: BASIC, aliases: ['collapsible', 'th3'] },
  bullet_list: { title: 'Bulleted list', icon: <Icon name="bulletList" />, badge: '-', group: BASIC, aliases: ['ul', 'bullet'] },
  numbered_list: { title: 'Numbered list', icon: <Icon name="numberedList" />, badge: '1.', group: BASIC, aliases: ['ol', 'number'] },
  check_list: { title: 'To-do list', icon: <Icon name="checkbox" />, badge: '[]', group: BASIC, aliases: ['todo', 'task', 'checkbox'] },
  toggle_list: { title: 'Toggle list', icon: <Icon name="toggleList" />, group: BASIC, aliases: ['toggle', 'collapsible'] },
  quote: { title: 'Quote', icon: <Icon name="quote" />, badge: '>', group: BASIC, aliases: ['blockquote', 'citation'] },
  divider: { title: 'Divider', icon: <Icon name="divider" />, badge: '---', group: BASIC, aliases: ['hr', 'line', 'separator'] },
  code_block: { title: 'Code', icon: <Icon name="code" />, badge: '```', group: MEDIA, aliases: ['code', 'snippet'] },
  table: { title: 'Table', icon: <Icon name="table" />, group: MEDIA, aliases: ['grid'] },
}

export function getSlashItems(editor: AnotaEditor, pageId: string): DefaultReactSuggestionItem[] {
  const byKey = new Map(getDefaultSlashMenuItems(editor).map((item) => [item.key, item]))
  const item = (key: Key): DefaultReactSuggestionItem[] => {
    const original = byKey.get(key)
    const look = defaults[key]
    if (!original || !look) return []
    return [{ onItemClick: original.onItemClick, subtext: undefined, ...look }]
  }

  const callout: DefaultReactSuggestionItem = {
    title: 'Callout',
    icon: <Icon name="info" />,
    group: BASIC,
    aliases: ['note', 'info', 'tip'],
    onItemClick: () => insertOrUpdateBlockForSlashMenu(editor, { type: 'callout' }),
  }

  const newPage: DefaultReactSuggestionItem = {
    title: 'Page',
    icon: <Icon name="page" />,
    group: PAGES,
    aliases: ['subpage', 'new page'],
    onItemClick: () => {
      void createPage({ parentId: pageId }, { linkInParent: false }).then((id) => {
        insertOrUpdateBlockForSlashMenu(editor, { type: 'pageLink', props: { pageId: id } })
        openPage(id)
      })
    },
  }

  const database: DefaultReactSuggestionItem = {
    title: 'Database',
    icon: <Icon name="table" />,
    group: PAGES,
    aliases: ['table view', 'db', 'collection', 'full page database'],
    onItemClick: () => {
      void createDatabase({ parentId: pageId }, { linkInParent: false }).then((id) => {
        insertOrUpdateBlockForSlashMenu(editor, { type: 'pageLink', props: { pageId: id } })
        openPage(id)
      })
    },
  }

  const linkToPage: DefaultReactSuggestionItem = {
    title: 'Link to page',
    icon: <Icon name="pageLink" />,
    group: PAGES,
    aliases: ['link', 'mention', 'reference'],
    onItemClick: () =>
      pickPage({
        placeholder: 'Link to page…',
        exclude: (page) => page.id === pageId,
        onPick: (id) => {
          editor.focus()
          insertOrUpdateBlockForSlashMenu(editor, { type: 'pageLink', props: { pageId: id } })
        },
      }),
  }

  const image: DefaultReactSuggestionItem = {
    title: 'Image',
    icon: <Icon name="image" />,
    group: MEDIA,
    aliases: ['photo', 'picture', 'img', 'upload', 'camera'],
    onItemClick: () => {
      const block = insertOrUpdateBlockForSlashMenu(editor, { type: 'image' })
      requestImagePanel(block.id)
    },
  }

  return [
    ...(['paragraph', 'heading', 'heading_2', 'heading_3', 'heading_4'] as const).flatMap(item),
    ...(['toggle_heading', 'toggle_heading_2', 'toggle_heading_3'] as const).flatMap(item),
    ...(['bullet_list', 'numbered_list', 'check_list', 'toggle_list'] as const).flatMap(item),
    callout,
    ...item('quote'),
    ...item('divider'),
    newPage,
    database,
    linkToPage,
    image,
    ...item('code_block'),
    ...item('table'),
  ]
}
