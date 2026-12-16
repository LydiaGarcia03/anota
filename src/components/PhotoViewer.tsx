import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { download } from '../download'
import { Icon } from './icons/Icon'
import { closePhotoViewer, photoViewer } from './overlays'

// A photo full screen, as Notion's viewer: fitted to the screen, and on mouse move a bar with
// zoom out, the zoom, zoom in, download and close. Esc or a click outside the photo closes it.

const ZOOMS = [0.5, 0.75, 1, 1.5, 2, 3, 4]

function Viewer({ src, name }: { src: string; name: string }) {
  const [zoomIndex, setZoomIndex] = useState(ZOOMS.indexOf(1))
  const [barShown, setBarShown] = useState(true)
  const hideTimer = useRef(0)
  const closeRef = useRef<HTMLButtonElement>(null)
  const zoom = ZOOMS[zoomIndex]

  const showBar = () => {
    setBarShown(true)
    clearTimeout(hideTimer.current)
    hideTimer.current = window.setTimeout(() => setBarShown(false), 2500)
  }

  useEffect(() => {
    closeRef.current?.focus()
    hideTimer.current = window.setTimeout(() => setBarShown(false), 2500)
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === ' ') {
        event.preventDefault()
        closePhotoViewer()
      } else if (event.key === '+' || event.key === '=') setZoomIndex((index) => Math.min(ZOOMS.length - 1, index + 1))
      else if (event.key === '-') setZoomIndex((index) => Math.max(0, index - 1))
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      clearTimeout(hideTimer.current)
    }
  }, [])

  const save = async () => {
    const blob = await fetch(src).then((response) => response.blob())
    const extension = blob.type.split('/')[1]?.replace('svg+xml', 'svg') ?? 'img'
    download(blob, `${name.replace(/\.[a-z0-9]{2,5}$/i, '') || 'image'}.${extension}`)
  }

  return createPortal(
    <div className="photo-viewer" role="dialog" aria-modal="true" aria-label={name} onPointerMove={showBar}>
      <div
        className={zoom > 1 ? 'photo-viewer-stage is-zoomed' : 'photo-viewer-stage'}
        onClick={(event) => {
          if (event.target === event.currentTarget) closePhotoViewer()
        }}
      >
        <img src={src} alt={name} style={{ transform: `scale(${zoom})` }} draggable={false} />
      </div>
      <div className={barShown ? 'photo-viewer-bar' : 'photo-viewer-bar is-hidden'}>
        <button type="button" className="icon-button" aria-label="Zoom out" disabled={zoomIndex === 0} onClick={() => setZoomIndex(zoomIndex - 1)}>
          <Icon name="zoomOut" />
        </button>
        <span className="photo-viewer-zoom" aria-live="polite">
          {Math.round(zoom * 100)}%
        </span>
        <button type="button" className="icon-button" aria-label="Zoom in" disabled={zoomIndex === ZOOMS.length - 1} onClick={() => setZoomIndex(zoomIndex + 1)}>
          <Icon name="zoomIn" />
        </button>
        <button type="button" className="icon-button" aria-label="Download" onClick={() => void save()}>
          <Icon name="download" />
        </button>
        <button ref={closeRef} type="button" className="icon-button" aria-label="Close" onClick={closePhotoViewer}>
          <Icon name="close" />
        </button>
      </div>
    </div>,
    document.body,
  )
}

export function PhotoViewer() {
  const open = photoViewer.use()
  return open ? <Viewer key={open.src} src={open.src} name={open.name} /> : null
}
