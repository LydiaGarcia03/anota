import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { Icon } from '../components/icons/Icon'
import { ImageSourcePanel } from '../components/ImageSourcePanel'
import { openPhotoViewer } from '../components/overlays'
import { Menu, Popover } from '../components/Popover'
import { photoIdOf } from '../db/pageMeta'
import { resolvePhotoUrl, savePhotoFromLink } from '../db/photos'
import { downloadImage, takeImagePanelRequest, useIsSaving } from './imageActions'

// The image block, as in Notion: hovering shows handles on both sides to resize it and a
// toolbar (align, caption, full screen, download, more); the caption is written under it.

type Alignment = 'left' | 'center' | 'right' | 'justify'

export interface ImageProps {
  textAlignment: Alignment
  name: string
  url: string
  caption: string
  previewWidth?: number
}

interface ImageViewProps {
  block: { id: string; props: ImageProps }
  editor: {
    isEditable: boolean
    updateBlock: (block: { id: string }, update: { props: Partial<ImageProps> }) => unknown
    removeBlocks: (blocks: { id: string }[]) => unknown
  }
}

const MIN_WIDTH = 64

/** Links already tried and refused (e.g. the site blocks copying), not tried again this session. */
const refusedLinks = new Set<string>()

export function ImageView({ block, editor }: ImageViewProps) {
  const { url, caption, name, previewWidth, textAlignment } = block.props
  const editable = editor.isEditable
  const saving = useIsSaving(block.id)
  const figureRef = useRef<HTMLElement>(null)
  const [resolved, setResolved] = useState<{ url: string; src?: string }>()
  const [brokenSrc, setBrokenSrc] = useState<string>()
  const [panelAnchor, setPanelAnchor] = useState<HTMLElement>()
  const [menu, setMenu] = useState<{ kind: 'align' | 'more' | 'alt'; anchor: HTMLElement }>()
  const [editingCaption, setEditingCaption] = useState(false)
  const [liveWidth, setLiveWidth] = useState<number>()
  const placeholderRef = useRef<HTMLButtonElement>(null)
  const isPhoto = !!photoIdOf(url)

  const update = (props: Partial<ImageProps>) => editor.updateBlock(block, { props })

  // The address the <img> can show: an object URL for a stored photo.
  useEffect(() => {
    if (!url) return
    let current = true
    void resolvePhotoUrl(url).then((src) => current && setResolved({ url, src }))
    return () => {
      current = false
    }
  }, [url])
  const isResolved = resolved?.url === url
  const src = isResolved ? resolved.src : undefined
  const failed = (isResolved && !src) || (!!src && brokenSrc === src)

  // An image from the web (pasted, or from Markdown) is copied into the device.
  useEffect(() => {
    if (!editable || !url || isPhoto || refusedLinks.has(url)) return
    let current = true
    savePhotoFromLink(url)
      .then((stored) => current && update({ url: stored }))
      .catch(() => refusedLinks.add(url))
    return () => {
      current = false
    }
    // `update` changes each render; the copy depends only on the link.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, isPhoto, editable])

  // Opened from the `/` menu: show where the image comes from at once.
  useEffect(() => {
    if (!url && editable && placeholderRef.current && takeImagePanelRequest(block.id)) setPanelAnchor(placeholderRef.current)
  }, [url, editable, block.id])

  const startResize = (side: 'left' | 'right') => (event: ReactPointerEvent) => {
    const figure = figureRef.current
    const column = figure?.parentElement
    if (!figure || !column) return
    event.preventDefault()
    event.stopPropagation()
    const startX = event.clientX
    const startWidth = figure.getBoundingClientRect().width
    const max = column.clientWidth
    // A centered image grows on both sides, so the pointer moves half as far.
    const factor = textAlignment === 'center' ? 2 : 1
    let width = startWidth
    const onMove = (move: PointerEvent) => {
      const delta = (side === 'right' ? move.clientX - startX : startX - move.clientX) * factor
      width = Math.round(Math.min(max, Math.max(MIN_WIDTH, startWidth + delta)))
      setLiveWidth(width)
    }
    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      setLiveWidth(undefined)
      if (width !== startWidth) update({ previewWidth: width })
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  const showFull = () => src && openPhotoViewer(src, name || 'Image')
  const openCaption = () => setEditingCaption(true)

  if (!url) {
    if (saving) {
      return (
        <div className="image-empty is-saving" role="status">
          <Icon name="image" />
          Saving image…
        </div>
      )
    }
    return (
      <>
        <button
          ref={placeholderRef}
          type="button"
          className="image-empty"
          disabled={!editable}
          onClick={(event) => setPanelAnchor(event.currentTarget)}
        >
          <Icon name="image" />
          Add an image
        </button>
        {panelAnchor && (
          <ImageSourcePanel
            anchor={panelAnchor}
            label="Add an image"
            onClose={() => setPanelAnchor(undefined)}
            onPicked={(picked) => update({ url: picked, textAlignment: 'center' })}
          />
        )}
      </>
    )
  }

  const width = liveWidth ?? previewWidth
  const alignment = textAlignment === 'justify' ? 'left' : textAlignment
  const showCaption = editable ? !!caption || editingCaption : !!caption

  const alignLabels = { left: 'Left', center: 'Center', right: 'Right' } as const
  const alignIcons = { left: 'alignLeft', center: 'alignCenter', right: 'alignRight' } as const

  return (
    <div className={`image-block align-${alignment}`}>
      <figure ref={figureRef} className={menu || liveWidth ? 'image-figure is-active' : 'image-figure'} style={width ? { width } : undefined}>
        <div className="image-frame">
          {src && !failed ? (
            <img src={src} alt={name} draggable={false} onError={() => setBrokenSrc(src)} onDoubleClick={showFull} />
          ) : !isResolved ? (
            <div className="image-loading" />
          ) : (
            <div className="image-missing">
              <Icon name="image" />
              <span>{isPhoto ? 'This image isn’t on this device yet.' : 'This image needs the internet.'}</span>
              {!isPhoto && (
                <a href={url} target="_blank" rel="noreferrer">
                  {url}
                </a>
              )}
            </div>
          )}

          {editable && (
            <>
              <span className="image-handle is-left" aria-hidden="true" onPointerDown={startResize('left')} />
              <span className="image-handle is-right" aria-hidden="true" onPointerDown={startResize('right')} />
            </>
          )}

          <div className="image-toolbar">
            {editable && (
              <>
                <button type="button" className="icon-button" aria-label="Align" title="Align" onClick={(event) => setMenu({ kind: 'align', anchor: event.currentTarget })}>
                  <Icon name={alignIcons[alignment]} />
                </button>
                <button type="button" className="icon-button" aria-label="Caption" title="Caption" onClick={openCaption}>
                  <Icon name="caption" />
                </button>
              </>
            )}
            <button type="button" className="icon-button" aria-label="Full screen" title="Full screen" disabled={!src || failed} onClick={showFull}>
              <Icon name="expand" />
            </button>
            {isPhoto && (
              <button type="button" className="icon-button" aria-label="Download" title="Download" onClick={() => void downloadImage(url, name)}>
                <Icon name="download" />
              </button>
            )}
            {editable && (
              <button type="button" className="icon-button" aria-label="More actions" title="More actions" onClick={(event) => setMenu({ kind: 'more', anchor: event.currentTarget })}>
                <Icon name="more" />
              </button>
            )}
          </div>
        </div>

        {showCaption && (
          <figcaption>
            {editable ? (
              <textarea
                className="image-caption"
                aria-label="Caption"
                placeholder="Write a caption…"
                rows={1}
                value={caption}
                autoFocus={editingCaption && !caption}
                onChange={(event) => update({ caption: event.target.value.replace(/\n/g, ' ') })}
                onBlur={() => setEditingCaption(false)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === 'Escape') {
                    event.preventDefault()
                    event.currentTarget.blur()
                  }
                }}
              />
            ) : (
              <span className="image-caption">{caption}</span>
            )}
          </figcaption>
        )}
      </figure>

      {menu?.kind === 'align' && (
        <Menu
          anchor={menu.anchor}
          label="Align"
          onClose={() => setMenu(undefined)}
          actions={(['left', 'center', 'right'] as const).map((side) => ({
            label: alignLabels[side],
            icon: <Icon name={side === alignment ? 'check' : alignIcons[side]} />,
            onSelect: () => update({ textAlignment: side }),
          }))}
        />
      )}

      {menu?.kind === 'more' && (
        <Menu
          anchor={menu.anchor}
          label="Image actions"
          onClose={() => setMenu(undefined)}
          actions={[
            { label: 'Replace', icon: <Icon name="upload" />, onSelect: () => setPanelAnchor(figureRef.current ?? undefined) },
            { label: 'Caption', icon: <Icon name="caption" />, onSelect: openCaption },
            { label: 'Alt text', icon: <Icon name="altText" />, onSelect: () => figureRef.current && setMenu({ kind: 'alt', anchor: figureRef.current }) },
            { label: 'Full screen', icon: <Icon name="expand" />, onSelect: showFull },
            ...(isPhoto ? [{ label: 'Download', icon: <Icon name="download" />, onSelect: () => void downloadImage(url, name) }] : []),
            ...(previewWidth ? [{ label: 'Original size', icon: <Icon name="image" />, onSelect: () => update({ previewWidth: undefined }) }] : []),
            { label: 'Delete', icon: <Icon name="trash" />, onSelect: () => editor.removeBlocks([block]) },
          ]}
        />
      )}

      {menu?.kind === 'alt' && (
        <Popover anchor={menu.anchor} label="Alt text" onClose={() => setMenu(undefined)} className="alt-text">
          <form
            onSubmit={(event) => {
              event.preventDefault()
              setMenu(undefined)
            }}
          >
            <label className="alt-text-label" htmlFor={`alt-${block.id}`}>
              Alt text
            </label>
            <input
              id={`alt-${block.id}`}
              className="image-source-input"
              value={name}
              placeholder="Describe the image"
              autoFocus
              onChange={(event) => update({ name: event.target.value })}
            />
          </form>
        </Popover>
      )}

      {panelAnchor && (
        <ImageSourcePanel
          anchor={panelAnchor}
          label="Replace image"
          onClose={() => setPanelAnchor(undefined)}
          onPicked={(picked) => update({ url: picked })}
        />
      )}
    </div>
  )
}
