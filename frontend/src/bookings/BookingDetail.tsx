import { useMutation } from '@tanstack/react-query'
import { CalendarDays, Globe, MessageSquare, Repeat, User, Users } from 'lucide-react'
import { useState } from 'react'

import { type Booking, type Transition, transitionBooking } from '../api/bookings'
import { ConfirmDialog } from '../components/Modal'
import { ErrorAlert } from '../components/ErrorAlert'
import {
  ORIGIN_LABELS,
  ZONE_LABELS,
  datePart,
  formatDate,
  guestsLabel,
  timePart,
} from './format'
import { useRefreshRestaurantData } from './queries'
import { StatusBadge } from './StatusBadge'

const ACTIONS: { action: Transition; label: string; className: string; confirm?: string }[] = [
  { action: 'confirm', label: 'Confirmar reserva', className: 'btn--primary' },
  { action: 'arrive', label: 'Registrar llegada', className: 'btn--primary' },
  { action: 'complete', label: 'Completar reserva', className: 'btn--primary' },
  {
    action: 'no_show',
    label: 'Marcar como no asistió',
    className: 'btn--secondary',
    confirm: 'La mesa quedará libre y la reserva no se podrá reabrir.',
  },
  {
    action: 'cancel',
    label: 'Cancelar reserva',
    className: 'btn--danger-outline',
    confirm: 'La mesa quedará libre y la reserva no se podrá reabrir. El registro se conserva.',
  },
]

interface BookingDetailProps {
  booking: Booking
  confirmCancel?: boolean
  onEdit: () => void
}

export function BookingDetail({ booking, confirmCancel = false, onEdit }: BookingDetailProps) {
  const refresh = useRefreshRestaurantData()
  const [openedAt] = useState(() => Date.now())
  const [pending, setPending] = useState<Transition | null>(
    confirmCancel && booking.allowed_actions.includes('cancel') ? 'cancel' : null,
  )
  const mutation = useMutation({
    mutationFn: (action: Transition) => transitionBooking(booking.id, action, booking.version),
    onSettled: () => {
      setPending(null)
      return refresh()
    },
  })
  const actions = ACTIONS.filter(({ action }) => booking.allowed_actions.includes(action))
  const confirming = ACTIONS.find(({ action }) => action === pending)
  const overdue = booking.status === 'IN_PROGRESS' && Date.parse(booking.end_at) < openedAt

  return (
    <div className="booking-detail">
      <div className="booking-detail__header">
        <StatusBadge status={booking.status} />
        <span>{booking.reference}</span>
      </div>
      {overdue && (
        <p className="booking-form__hint">
          Ha superado la hora prevista. Complétala cuando la mesa quede libre.
        </p>
      )}
      {mutation.isError && <ErrorAlert>{mutation.error.message}</ErrorAlert>}

      <ul className="booking-detail__list">
        <li>
          <User size={18} aria-hidden="true" />
          <div>
            <strong>{booking.customer_name}</strong>
            <p>{booking.customer_email}</p>
            <p>{booking.customer_phone}</p>
          </div>
        </li>
        <li>
          <CalendarDays size={18} aria-hidden="true" />
          <div>
            <strong>{formatDate(datePart(booking.start_at), 'long')}</strong>
            <p>
              {timePart(booking.start_at)}–{timePart(booking.end_at)}
            </p>
          </div>
        </li>
        <li>
          <Users size={18} aria-hidden="true" />
          <div>
            <strong>{guestsLabel(booking.guests)}</strong>
            <p>
              Mesa {booking.table.code} · {ZONE_LABELS[booking.table.zone]}
            </p>
          </div>
        </li>
        {booking.series && (
          <li>
            <Repeat size={18} aria-hidden="true" />
            <div>
              <strong>
                Serie semanal · {booking.series.occurrence_index} de {booking.series.occurrence_count}
              </strong>
              <p>{booking.series.reference}</p>
              <p>Editar o cancelar esta reserva no cambia las demás.</p>
            </div>
          </li>
        )}
        {booking.notes && (
          <li>
            <MessageSquare size={18} aria-hidden="true" />
            <p>{booking.notes}</p>
          </li>
        )}
        <li>
          <Globe size={18} aria-hidden="true" />
          <div>
            <p>Origen: {ORIGIN_LABELS[booking.origin]}</p>
            <p>
              Creada el {formatDate(datePart(booking.created_at))}, {timePart(booking.created_at)}
            </p>
          </div>
        </li>
      </ul>

      <div className="booking-detail__actions">
        {actions.map(({ action, label, className, confirm }) => (
          <button
            key={action}
            type="button"
            className={`btn btn--block ${className}`}
            disabled={mutation.isPending}
            onClick={() => (confirm ? setPending(action) : mutation.mutate(action))}
          >
            {label}
          </button>
        ))}
        {booking.allowed_actions.includes('edit') && (
          <button type="button" className="btn btn--secondary btn--block" onClick={onEdit}>
            Editar reserva
          </button>
        )}
      </div>

      {confirming && (
        <ConfirmDialog
          title={`¿${confirming.label}?`}
          text={confirming.confirm ?? ''}
          confirmLabel={mutation.isPending ? 'Guardando…' : 'Sí, continuar'}
          busy={mutation.isPending}
          onConfirm={() => mutation.mutate(confirming.action)}
          onDismiss={() => setPending(null)}
        />
      )}
    </div>
  )
}
