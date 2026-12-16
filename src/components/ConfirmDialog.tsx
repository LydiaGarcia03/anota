import { closeConfirm, confirmDialog } from './overlays'

/** A question before something that can't be undone: the "second tap" of docs/design.md. */
export function ConfirmDialog() {
  const open = confirmDialog.use()
  if (!open) return null
  const { request } = open
  return (
    <div className="overlay overlay-center" data-confirm onMouseDown={(event) => event.target === event.currentTarget && closeConfirm()}>
      <div
        className="confirm"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby={request.text ? 'confirm-text' : undefined}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.stopPropagation()
            closeConfirm()
          }
        }}
      >
        <h2 id="confirm-title">{request.title}</h2>
        {request.text && <p id="confirm-text">{request.text}</p>}
        <div className="confirm-buttons">
          <button
            type="button"
            className={request.danger === false ? 'primary-button' : 'danger-button'}
            onClick={() => {
              closeConfirm()
              request.onConfirm()
            }}
          >
            {request.confirmLabel}
          </button>
          {/* The safe choice has the focus. */}
          <button type="button" className="secondary-button" autoFocus onClick={closeConfirm}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}
