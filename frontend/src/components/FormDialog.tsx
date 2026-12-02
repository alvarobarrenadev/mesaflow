import { type FormEvent, type ReactNode, useId } from 'react'

import { AdminError } from './AdminError'
import { Modal } from './Modal'

interface FormDialogProps {
  title: string
  error: Error | null
  busy: boolean
  onSubmit: () => void
  onClose: () => void
  children: ReactNode
}

export function FormDialog({ title, error, busy, onSubmit, onClose, children }: FormDialogProps) {
  const titleId = useId()
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!busy) onSubmit()
  }
  return (
    <Modal
      className="confirm"
      labelledBy={titleId}
      onClose={() => {
        if (!busy) onClose()
      }}
    >
      <h2 id={titleId} className="confirm__title">
        {title}
      </h2>
      <form className="admin__form" onSubmit={submit}>
        <AdminError error={error} />
        {children}
        <div className="confirm__actions">
          <button type="button" className="btn btn--secondary" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button type="submit" className="btn btn--primary" disabled={busy}>
            {busy ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
