import { defaultProps } from '@blocknote/core'
import { createReactBlockSpec } from '@blocknote/react'
import { Icon } from '../components/icons/Icon'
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
