import { type ReactNode, useEffect, useRef } from 'react'

interface ModalProps {
  labelledBy: string
  className: string
  onClose: () => void
  /** Only for dialogs without padding: a click on it would also count as outside. */
  closeOnBackdrop?: boolean
  children: ReactNode
}

/** Native modal dialog: focus trap, Escape and focus return come from the browser. */
export function Modal({ labelledBy, className, onClose, closeOnBackdrop, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null)
  // Selecting text and releasing outside must not close: the press has to start there too.
  const pressedBackdrop = useRef(false)

  useEffect(() => {
    const dialog = ref.current
    const trigger = document.activeElement
    dialog?.showModal()
    return () => {
      dialog?.close()
      if (trigger instanceof HTMLElement) trigger.focus()
    }
  }, [])

  return (
    <dialog
      ref={ref}
      className={className}
      aria-labelledby={labelledBy}
      onPointerDown={(event) => {
        pressedBackdrop.current = event.target === event.currentTarget
      }}
      onClick={(event) => {
        if (closeOnBackdrop && pressedBackdrop.current && event.target === event.currentTarget) onClose()
      }}
      onCancel={(event) => {
        // The parent decides: it may need to warn about unsaved changes.
        event.preventDefault()
        event.stopPropagation()
        onClose()
      }}
    >
      {children}
    </dialog>
  )
}

interface ConfirmDialogProps {
  title: string
  text: string
  confirmLabel: string
  dismissLabel?: string
  busy?: boolean
  onConfirm: () => void
  onDismiss: () => void
}

export function ConfirmDialog({
  title,
  text,
  confirmLabel,
  dismissLabel = 'Volver',
  busy = false,
  onConfirm,
  onDismiss,
}: ConfirmDialogProps) {
  return (
    <Modal
      className="confirm"
      labelledBy="confirm-title"
      onClose={() => {
        if (!busy) onDismiss()
      }}
    >
      <h2 id="confirm-title" className="confirm__title">
        {title}
      </h2>
      <p className="confirm__text">{text}</p>
      <div className="confirm__actions">
        <button type="button" className="btn btn--secondary" onClick={onDismiss} disabled={busy}>
          {dismissLabel}
        </button>
        <button type="button" className="btn btn--danger" onClick={onConfirm} disabled={busy}>
          {confirmLabel}
        </button>
      </div>
    </Modal>
  )
}
