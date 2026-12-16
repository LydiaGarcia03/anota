import { toast } from './overlays'

/** The current short message, announced to screen readers. */
export function Toast() {
  const current = toast.use()
  return (
    <div className="toast-region" role="status" aria-live="polite">
      {current && (
        <div key={current.id} className="toast">
          {current.text}
        </div>
      )}
    </div>
  )
}
