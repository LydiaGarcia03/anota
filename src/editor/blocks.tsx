import { defaultProps } from '@blocknote/core'
import { createReactBlockSpec } from '@blocknote/react'
import { Icon } from '../components/icons/Icon'
import { ImageView } from './ImageView'
import { PageLinkView } from './PageLinkView'

// Anota's own blocks. Their names are stored in every page: never rename them.

/** A highlighted note with an icon. Amber unless a color is chosen. */
export const createCallout = createReactBlockSpec(
  {
    type: 'callout',
    propSchema: {
      textColor: defaultProps.textColor,
      backgroundColor: defaultProps.backgroundColor,
    },
    content: 'inline',
  },
  {
    render: ({ contentRef }) => (
      <div className="callout">
        <span className="callout-icon" contentEditable={false}>
          <Icon name="info" size={18} />
        </span>
        <div className="callout-content" ref={contentRef} />
      </div>
    ),
  },
)

/**
 * A photo stored on the device (`url` is `photo:<id>`), or briefly a web address while it is
 * copied. Same name and props as BlockNote's image block, so its Markdown and HTML
 * converters keep working.
 */
export const createImage = createReactBlockSpec(
  {
    type: 'image',
    propSchema: {
      textAlignment: defaultProps.textAlignment,
      backgroundColor: defaultProps.backgroundColor,
      name: { default: '' },
      url: { default: '' },
      caption: { default: '' },
      previewWidth: { default: undefined, type: 'number' },
    },
    content: 'none',
  },
  {
    meta: { fileBlockAccept: ['image/*'] },
    render: ({ block, editor }) => <ImageView block={block} editor={editor} />,
    // An <img> pasted from a web page or read from Markdown.
    parse: (element) => {
      const image = element.tagName === 'IMG' ? element : element.tagName === 'FIGURE' ? element.querySelector('img') : null
      const src = image?.getAttribute('src')
      if (!image || !src || !/^https?:/i.test(src)) return undefined
      return {
        url: src,
        name: image.getAttribute('alt') ?? '',
        caption: element.querySelector('figcaption')?.textContent?.trim() ?? '',
      }
    },
    // Outside Anota a stored photo has no address: only its caption and alt text go.
    toExternalHTML: ({ block }) => (
      <figure>
        {block.props.url.startsWith('http') && <img src={block.props.url} alt={block.props.name} />}
        {block.props.caption && <figcaption>{block.props.caption}</figcaption>}
      </figure>
    ),
  },
)

/** A link to another page, shown with its current icon and title. */
export const createPageLink = createReactBlockSpec(
  {
    type: 'pageLink',
    propSchema: { pageId: { default: '' } },
    content: 'none',
  },
  {
    render: ({ block }) => <PageLinkView pageId={block.props.pageId} />,
  },
)
