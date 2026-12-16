import { useRef, useState, type ReactNode } from 'react'
import { savePhoto, savePhotoFromLink } from '../db/photos'
import { photoErrorText } from '../editor/imageActions'
import { Popover } from './Popover'

// Where an image comes from, as in Notion: Upload (a file or, on the phone, the camera) or
// Link (copied to the device, so it shows offline). The cover adds its Gallery and Remove.
// Notion's Unsplash and GIPHY tabs are left out: they need paid or keyed services.

type Tab = 'gallery' | 'upload' | 'link'

interface ImageSourcePanelProps {
  anchor: HTMLElement
  label: string
  onClose: () => void
  /** Gets `photo:<id>` once the image is stored. */
  onPicked: (url: string) => void
  /** The cover's colors and gradients, shown as the first tab. */
  gallery?: ReactNode
  onRemove?: () => void
}

export function ImageSourcePanel({ anchor, label, onClose, onPicked, gallery, onRemove }: ImageSourcePanelProps) {
  const [tab, setTab] = useState<Tab>(gallery ? 'gallery' : 'upload')
  const [link, setLink] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)
  const cameraInput = useRef<HTMLInputElement>(null)

  const store = async (save: () => Promise<string>) => {
    setBusy(true)
    setError('')
    try {
      const url = await save()
      onClose()
      onPicked(url)
    } catch (failure) {
      setError(photoErrorText(failure))
    } finally {
      setBusy(false)
    }
  }

  const onFile = (file: File | undefined) => {
    if (file) void store(() => savePhoto(file))
  }

  const tabs: { id: Tab; label: string }[] = [
    ...(gallery ? [{ id: 'gallery' as const, label: 'Gallery' }] : []),
    { id: 'upload', label: 'Upload' },
    { id: 'link', label: 'Link' },
  ]

  return (
    <Popover anchor={anchor} label={label} onClose={onClose} className="image-source">
      <div className="image-source-tabs" role="tablist">
        {tabs.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className="image-source-tab"
            onClick={() => {
              setTab(item.id)
              setError('')
            }}
          >
            {item.label}
          </button>
        ))}
        {onRemove && (
          <button
            type="button"
            className="image-source-remove"
            onClick={() => {
              onClose()
              onRemove()
            }}
          >
            Remove
          </button>
        )}
      </div>

      <div className="image-source-body" role="tabpanel">
        {tab === 'gallery' && gallery}

        {tab === 'upload' && (
          <>
            <button type="button" className="secondary-button image-source-wide" disabled={busy} onClick={() => fileInput.current?.click()}>
              {busy ? 'Saving…' : 'Upload file'}
            </button>
            <button type="button" className="secondary-button image-source-wide only-touch" disabled={busy} onClick={() => cameraInput.current?.click()}>
              Take a photo
            </button>
            <p className="image-source-hint">Kept on this device and made smaller (2000 px at most).</p>
            <input ref={fileInput} type="file" accept="image/*" hidden onChange={(event) => onFile(event.target.files?.[0])} />
            <input ref={cameraInput} type="file" accept="image/*" capture="environment" hidden onChange={(event) => onFile(event.target.files?.[0])} />
          </>
        )}

        {tab === 'link' && (
          <form
            onSubmit={(event) => {
              event.preventDefault()
              if (link.trim()) void store(() => savePhotoFromLink(link.trim()))
            }}
          >
            <input
              className="image-source-input"
              type="url"
              placeholder="Paste the image link…"
              aria-label="Image link"
              value={link}
              autoFocus
              onChange={(event) => setLink(event.target.value)}
            />
            <button type="submit" className="primary-button image-source-wide" disabled={busy || !link.trim()}>
              {busy ? 'Copying…' : 'Add image'}
            </button>
            <p className="image-source-hint">The image is copied to this device, so it shows offline.</p>
          </form>
        )}

        {error && (
          <p className="image-source-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </Popover>
  )
}
