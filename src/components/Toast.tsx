import { hideToast, toast } from './overlays'

/** The current short message, announced to screen readers. */
export function Toast() {
  const current = toast.use()
  return (
    <div className="toast-region" role="status" aria-live="polite">
      {current && (
        <div key={current.id} className="toast">
          <span>{current.text}</span>
          {current.action && (
            <button
              type="button"
              className="toast-action"
              onClick={() => {
                hideToast()
                current.action?.onClick()
              }}
            >
              {current.action.label}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
