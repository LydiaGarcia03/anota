import { BlockNoteEditor } from '@blocknote/core'
import { blocksToYXmlFragment, yXmlFragmentToBlocks } from '@blocknote/core/yjs'
import { db } from '../db/database'
import { acquireDoc, changeDoc, releaseDoc } from '../db/docs'
import { createPage } from '../db/pages'
import { contentOf, readMeta } from '../db/pageMeta'
import { pageUrl } from '../router'
import { schema, type AnotaBlock, type AnotaEditor, type AnotaPartialBlock } from './schema'

// Markdown in and out (docs/roadmap.md, Phase 2), through BlockNote's own converters and an
// editor that is never shown. Anota's own blocks only draw themselves on screen, so they
// become plain blocks first: a callout is a quote, a link to a page a text link.

let headless: AnotaEditor | undefined
const editor = () => (headless ??= BlockNoteEditor.create({ schema }) as unknown as AnotaEditor)

/** The page's blocks with Anota's own blocks turned into ones Markdown has. */
function toPlainBlocks(blocks: AnotaBlock[], titleOf: (pageId: string) => string): AnotaPartialBlock[] {
  return blocks.map((block): AnotaPartialBlock => {
    const children = toPlainBlocks(block.children, titleOf)
    if (block.type === 'callout') return { type: 'quote', content: block.content, children }
    // A photo stored on the device has no address outside Anota: its caption stays.
    if (block.type === 'image' && !/^https?:/i.test(block.props.url)) {
      const label = block.props.caption || block.props.name || 'image'
      return { type: 'paragraph', content: [{ type: 'text', text: `Image: ${label}`, styles: { italic: true } }], children }
    }
    if (block.type === 'pageLink') {
      const id = block.props.pageId
      return { type: 'paragraph', content: [{ type: 'link', href: pageUrl(id), content: titleOf(id) }], children }
    }
    return { ...block, children } as AnotaPartialBlock
  })
}

/** A page as Markdown: its title as `# Title`, then its blocks. */
export async function pageToMarkdown(pageId: string): Promise<{ title: string; markdown: string }> {
  const doc = await acquireDoc(pageId)
  try {
    const title = readMeta(doc).title || 'Untitled'
    const rows = new Map((await db.pages.toArray()).map((row) => [row.id, row.title || 'Untitled']))
    const blocks = yXmlFragmentToBlocks(editor(), contentOf(doc)) as AnotaBlock[]
    const body = editor().blocksToMarkdownLossy(toPlainBlocks(blocks, (id) => rows.get(id) ?? 'Page not found'))
    return { title, markdown: `# ${title}\n\n${body}`.trimEnd() + '\n' }
  } finally {
    await releaseDoc(pageId)
  }
}

/** A file name from a page title, safe on every system. */
export function markdownFileName(title: string): string {
  // Control characters (below a space) and the ones Windows forbids in names.
  const safe = [...title].map((char) => (char < ' ' || '\\/:*?"<>|'.includes(char) ? ' ' : char)).join('')
  return `${safe.replace(/\s+/g, ' ').trim().slice(0, 100) || 'Untitled'}.md`
}

const isEmptyParagraph = (block: AnotaBlock) =>
  block.type === 'paragraph' && Array.isArray(block.content) && block.content.length === 0 && block.children.length === 0

/**
 * Creates a page from a Markdown file, at the top level (as Notion's import does). A first
 * `# Heading` becomes the title; otherwise the file name does.
 */
export async function importMarkdown(fileName: string, markdown: string): Promise<string> {
  // An image from the web becomes an image block; it is copied to the device when shown.
  const blocks = editor().tryParseMarkdownToBlocks(markdown) as AnotaBlock[]
  let title = fileName.replace(/\.(md|markdown|txt)$/i, '').trim()
  const first = blocks[0]
  if (first?.type === 'heading' && first.props.level === 1 && !first.props.isToggleable && Array.isArray(first.content)) {
    const text = first.content.map((part) => ('text' in part ? part.text : '')).join('').trim()
    if (text) {
      title = text
      blocks.shift()
    }
  }
  while (blocks[0] && isEmptyParagraph(blocks[0])) blocks.shift()

  const id = await createPage({ parentId: '' }, { title })
  if (blocks.length) {
    await changeDoc(id, (doc) => {
      const fragment = contentOf(doc)
      // Replaces the empty first block every new page has.
      fragment.delete(0, fragment.length)
      blocksToYXmlFragment(editor(), blocks, fragment)
    })
  }
  return id
}
