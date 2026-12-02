import { X } from 'lucide-react'
import { type ReactNode, useCallback, useEffect, useState } from 'react'

import { ConfirmDialog, Modal } from '../components/Modal'
import { PageStatus } from '../components/PageStatus'
import { BookingDetail } from './BookingDetail'
import { BookingForm } from './BookingForm'
import { BookingPanelContext, type PanelView } from './panelContext'
import { useBooking } from './queries'

const TITLES = { create: 'Nueva reserva', detail: 'Detalle de la reserva', edit: 'Editar reserva' }

/** Hosts the side panel for creating, viewing and editing bookings. */
export function BookingPanelProvider({ children }: { children: ReactNode }) {
  const [view, setView] = useState<PanelView | null>(null)
  const [dirty, setDirty] = useState(false)
  const [discarding, setDiscarding] = useState(false)
  const [message, setMessage] = useState('')

  // Once the panel is closed, the message stays a few seconds as a toast.
  useEffect(() => {
    if (view || !message) return
    const timer = setTimeout(() => setMessage(''), 5000)
    return () => clearTimeout(timer)
  }, [view, message])

  const open = useCallback((next: PanelView) => {
    setView(next)
    setDirty(false)
    setMessage('')
  }, [])
  const close = () => {
    setView(null)
    setDirty(false)
    setDiscarding(false)
  }
  const requestClose = () => (dirty ? setDiscarding(true) : close())
  const saved = (result: { id?: number; message: string }) => {
    setDirty(false)
    setMessage(result.message)
    setView(result.id ? { mode: 'detail', id: result.id } : null)
  }

  return (
    <BookingPanelContext value={open}>
      {children}
      <div className="toast" role="status">
        {!view && message}
      </div>
      {view && (
        <Modal
          className="drawer"
          labelledBy="booking-panel-title"
          onClose={requestClose}
          closeOnBackdrop
        >
          <header className="drawer__header">
            <h2 id="booking-panel-title">{TITLES[view.mode]}</h2>
            <button type="button" className="icon-btn" aria-label="Cerrar panel" onClick={requestClose}>
              <X size={20} aria-hidden="true" />
            </button>
          </header>
          <div className="drawer__body">
            {message && (
              <p className="alert alert--success" role="status">
                {message}
              </p>
            )}
            {view.mode === 'create' ? (
              <BookingForm
                prefill={view.prefill}
                onDirty={() => setDirty(true)}
                onSaved={saved}
                onReload={() => {}}
              />
            ) : (
              <ExistingBooking
                key={view.id}
                view={view}
                open={open}
                onDirty={() => setDirty(true)}
                onSaved={saved}
              />
            )}
          </div>
          {discarding && (
            <ConfirmDialog
              title="¿Descartar los cambios?"
              text="Hay cambios sin guardar en el formulario."
              confirmLabel="Descartar"
              dismissLabel="Seguir editando"
              onConfirm={close}
              onDismiss={() => setDiscarding(false)}
            />
          )}
        </Modal>
      )}
    </BookingPanelContext>
  )
}

interface ExistingBookingProps {
  view: Exclude<PanelView, { mode: 'create' }>
  open: (view: PanelView) => void
  onDirty: () => void
  onSaved: (result: { id?: number; message: string }) => void
}

function ExistingBooking({ view, open, onDirty, onSaved }: ExistingBookingProps) {
  const booking = useBooking(view.id)

  // Cached data may be outdated; a form must start from the current version.
  if (booking.isPending || (view.mode === 'edit' && booking.isFetching && !booking.isFetchedAfterMount)) {
    return <PageStatus inline loading title="Cargando reserva…" />
  }
  if (booking.isError) {
    return (
      <PageStatus
        inline
        title="No se ha podido cargar la reserva"
        text={booking.error.message}
        onRetry={() => void booking.refetch()}
      />
    )
  }
  if (view.mode === 'edit') {
    return (
      <BookingForm
        booking={booking.data}
        onDirty={onDirty}
        onSaved={onSaved}
        onReload={() => {
          void booking.refetch()
          open({ mode: 'detail', id: view.id })
        }}
      />
    )
  }
  return (
    <BookingDetail
      booking={booking.data}
      confirmCancel={view.confirmCancel}
      onEdit={() => open({ mode: 'edit', id: view.id })}
    />
  )
}
