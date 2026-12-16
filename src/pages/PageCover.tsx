import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import type * as Y from 'yjs'
import { ImageSourcePanel } from '../components/ImageSourcePanel'
import { photoIdOf, writeMeta } from '../db/pageMeta'
import { resolvePhotoUrl } from '../db/photos'
import { downloadImage } from '../editor/imageActions'
import { coverGallery, GALLERY_PREFIX, galleryBackground } from './coverGallery'

// The page cover (docs/roadmap.md, Phase 3), as in Notion: across the whole page above the
// title; hovering shows "Change cover" and, for a photo, "Reposition" (drag it up or down,
// then "Save position") and download.

interface PageCoverProps {
  doc: Y.Doc
  cover: string
  /** 0 (top) to 100 (bottom). */
  coverY: number
  editable: boolean
}

export function PageCover({ doc, cover, coverY, editable }: PageCoverProps) {
  const [panelAnchor, setPanelAnchor] = useState<HTMLElement>()
  const [resolved, setResolved] = useState<{ cover: string; src?: string }>()
  const [draftY, setDraftY] = useState<number>()
  const coverRef = useRef<HTMLDivElement>(null)
  const isPhoto = !!photoIdOf(cover)
  const gallery = galleryBackground(cover)

  useEffect(() => {
    if (!isPhoto) return
    let current = true
    void resolvePhotoUrl(cover).then((src) => current && setResolved({ cover, src }))
    return () => {
      current = false
    }
  }, [cover, isPhoto])
  const src = resolved?.cover === cover ? resolved.src : undefined

  const repositioning = draftY !== undefined
  const y = draftY ?? coverY

  /** Dragging moves the photo with the pointer, as in Notion. */
  const onDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const box = coverRef.current
    const image = box?.querySelector('img')
    if (!repositioning || !box || !image || (event.target as Element).closest('button')) return
    event.preventDefault()
    const startY = event.clientY
    const startValue = y
    // How far the photo can move: the part of it hidden by the cover.
    const hidden = Math.max(1, (box.clientWidth / (image.naturalWidth || 1)) * (image.naturalHeight || 1) - box.clientHeight)
    const onMove = (move: PointerEvent) => {
      const delta = ((startY - move.clientY) / hidden) * 100
      setDraftY(Math.round(Math.min(100, Math.max(0, startValue + delta))))
    }
    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  return (
    <div ref={coverRef} className={repositioning ? 'page-cover is-repositioning' : 'page-cover'} onPointerDown={onDrag}>
      {gallery ? (
        <div className="page-cover-fill" style={{ background: gallery }} />
      ) : src ? (
        <img src={src} alt="" draggable={false} style={{ objectPosition: `50% ${y}%` }} />
      ) : (
        <div className="page-cover-fill" />
      )}

      {repositioning && <span className="page-cover-hint">Drag image to reposition</span>}

      {editable && (
        <div className="page-cover-actions">
          {repositioning ? (
            <>
              <button
                type="button"
                className="page-cover-button"
                onClick={() => {
                  writeMeta(doc, { coverY: y })
                  setDraftY(undefined)
                }}
              >
                Save position
              </button>
              <button type="button" className="page-cover-button" onClick={() => setDraftY(undefined)}>
                Cancel
              </button>
            </>
          ) : (
            <>
              <button type="button" className="page-cover-button" onClick={(event) => setPanelAnchor(event.currentTarget)}>
                Change cover
              </button>
              {isPhoto && (
                <>
                  <button type="button" className="page-cover-button" onClick={() => setDraftY(coverY)}>
                    Reposition
                  </button>
                  <button type="button" className="page-cover-button" onClick={() => void downloadImage(cover, 'cover')}>
                    Download
                  </button>
                </>
              )}
            </>
          )}
        </div>
      )}

      {panelAnchor && (
        <ImageSourcePanel
          anchor={panelAnchor}
          label="Change cover"
          onClose={() => setPanelAnchor(undefined)}
          onPicked={(url) => writeMeta(doc, { cover: url, coverY: 50 })}
          onRemove={() => writeMeta(doc, { cover: '' })}
          gallery={
            <div className="cover-gallery">
              <p className="cover-gallery-title">Color and gradient</p>
              <div className="cover-gallery-grid">
                {coverGallery.map((item) => (
                  <button
                    key={item.name}
                    type="button"
                    className={cover === GALLERY_PREFIX + item.name ? 'cover-gallery-item is-current' : 'cover-gallery-item'}
                    aria-label={item.label}
                    title={item.label}
                    style={{ background: `var(--cover-${item.name})` }}
                    onClick={() => {
                      setPanelAnchor(undefined)
                      writeMeta(doc, { cover: GALLERY_PREFIX + item.name })
                    }}
                  />
                ))}
              </div>
            </div>
          }
        />
      )}
    </div>
  )
}
