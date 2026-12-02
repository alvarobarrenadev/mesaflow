import { useMutation, useQuery } from '@tanstack/react-query'
import { type FormEvent, useRef, useState } from 'react'

import {
  type Booking,
  type BookingChanges,
  type BookingInput,
  type Service,
  type Slot,
  createBooking,
  createSeries,
  getAvailability,
  updateBooking,
} from '../api/bookings'
import { isApiError } from '../api/client'
import { ErrorAlert } from '../components/ErrorAlert'
import { Field } from '../components/Field'
import {
  REASON_LABELS,
  SERVICE_LABELS,
  ZONE_LABELS,
  addDays,
  datePart,
  timePart,
  today,
} from './format'
import type { Prefill } from './panelContext'
import { useRefreshRestaurantData, useSeriesPreview } from './queries'
import { SeriesFields } from './SeriesFields'

const STAFF_HORIZON_DAYS = 90
const SERVICES: Service[] = ['LUNCH', 'DINNER']

interface BookingFormProps {
  booking?: Booking
  prefill?: Prefill
  onDirty: () => void
  onSaved: (result: { id?: number; message: string }) => void
  onReload: () => void
}

function initialValues(booking?: Booking, prefill?: Prefill): BookingInput {
  return {
    date: booking ? datePart(booking.start_at) : (prefill?.date ?? today()),
    time: booking ? timePart(booking.start_at) : (prefill?.time ?? ''),
    guests: booking?.guests ?? 2,
    table_id: booking?.table.id ?? prefill?.tableId ?? null,
    customer_name: booking?.customer_name ?? '',
    customer_email: booking?.customer_email ?? '',
    customer_phone: booking?.customer_phone ?? '',
    notes: booking?.notes ?? '',
    status: 'CONFIRMED',
  }
}

/** Only what changed. A schedule change sends the table shown, never a silent one. */
function changedFields(
  initial: BookingInput,
  values: BookingInput,
  version: number,
): BookingChanges {
  const { status: _status, ...editable } = values
  const changes = Object.fromEntries(
    Object.entries(editable).filter(([name, value]) => initial[name as keyof BookingInput] !== value),
  )
  if ('date' in changes || 'time' in changes || 'guests' in changes) {
    changes.table_id = values.table_id
  }
  return { ...changes, version }
}

export function BookingForm({ booking, prefill, onDirty, onSaved, onReload }: BookingFormProps) {
  const refresh = useRefreshRestaurantData()
  const [initial] = useState(() => initialValues(booking, prefill))
  // Frozen on purpose: a background refetch must not hide someone else's changes.
  const [version] = useState(booking?.version ?? 0)
  const [values, setValues] = useState(initial)
  const [occurrences, setOccurrences] = useState<number | null>(null)
  const attempt = useRef({ payload: '', key: '' })
  const schedulable = !booking || booking.allowed_actions.includes('reschedule')

  const availability = useQuery({
    queryKey: ['availability', values.date, values.guests, booking?.id],
    queryFn: ({ signal }) =>
      getAvailability(
        { date: values.date, guests: values.guests, exclude_booking_id: booking?.id },
        signal,
      ),
    enabled: schedulable && Boolean(values.date),
    retry: false,
  })

  const slots = availability.data?.slots ?? []
  const keepsInterval =
    Boolean(booking) && values.date === initial.date && values.time === initial.time
  const slot: Slot | undefined = slots.find((item) => item.time === values.time)
  const timeIsValid = Boolean(slot?.available) || keepsInterval
  const tables = [...(slot?.available_tables ?? [])]
  // The interval is kept when only the party changes, even if it left the current grid.
  if (
    booking &&
    keepsInterval &&
    booking.table.capacity >= values.guests &&
    !tables.some((table) => table.id === booking.table.id)
  ) {
    tables.unshift(booking.table)
  }
  const tableId = tables.some((table) => table.id === values.table_id) ? values.table_id : null
  const effective: BookingInput = {
    ...values,
    time: timeIsValid ? values.time : '',
    table_id: schedulable ? tableId : initial.table_id,
  }

  const preview = useSeriesPreview(
    occurrences && effective.time
      ? {
          date: effective.date,
          time: effective.time,
          guests: effective.guests,
          table_id: effective.table_id,
          occurrence_count: occurrences,
        }
      : null,
  )
  const seriesBlocked = occurrences !== null && !(preview.data?.valid && !preview.isFetching)

  const mutation = useMutation({
    mutationFn: async (input: BookingInput) => {
      if (booking) {
        const saved = await updateBooking(booking.id, changedFields(initial, input, version))
        return { id: saved.id, message: 'Reserva actualizada.' }
      }
      // Same data keeps the key, so retries and double clicks never duplicate.
      const payload = JSON.stringify([input, occurrences])
      if (attempt.current.payload !== payload) {
        attempt.current = { payload, key: crypto.randomUUID() }
      }
      if (occurrences) {
        const series = await createSeries(
          { ...input, occurrence_count: occurrences },
          attempt.current.key,
        )
        const references = series.bookings.map((item) => item.reference).join(', ')
        return {
          id: series.bookings[0]?.id,
          message: series.replayed
            ? `La serie ${series.series_reference} ya estaba registrada: ${references}.`
            : `Serie ${series.series_reference} creada: ${references}.`,
        }
      }
      const created = await createBooking(input, attempt.current.key)
      return 'id' in created
        ? { id: created.id, message: `Reserva ${created.reference} creada.` }
        : { message: `La reserva ${created.reference} ya estaba registrada.` }
    },
    onSuccess: (result) => {
      void refresh()
      onSaved(result)
    },
    onError: (error) => {
      if (isApiError(error, 'booking_conflict') || isApiError(error, 'series_conflict')) {
        void availability.refetch()
        if (occurrences) void preview.refetch()
      }
    },
  })

  const set = <K extends keyof BookingInput>(name: K, value: BookingInput[K]) => {
    setValues((current) => ({ ...current, [name]: value }))
    onDirty()
  }
  const errors = isApiError(mutation.error) ? mutation.error.fields : {}

  const submitLabel = booking ? 'Guardar cambios' : occurrences ? 'Confirmar serie' : 'Crear reserva'

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!mutation.isPending && !seriesBlocked) mutation.mutate(effective)
  }

  return (
    <form className="booking-form" onSubmit={onSubmit}>
      {mutation.isError && (
        <ErrorAlert>
          <p>{mutation.error.message}</p>
          {isApiError(mutation.error, 'stale_version') && (
            <button type="button" className="btn btn--secondary" onClick={onReload}>
              Recargar reserva
            </button>
          )}
        </ErrorAlert>
      )}

      {schedulable ? (
        <fieldset className="booking-form__group">
          <legend>Fecha y mesa</legend>
          <div className="booking-form__row">
            <Field label="Fecha" errors={errors.date}>
              {(props) => (
                <input
                  {...props}
                  className="field__input"
                  type="date"
                  required
                  min={today()}
                  max={addDays(today(), STAFF_HORIZON_DAYS)}
                  value={values.date}
                  onChange={(event) => set('date', event.target.value)}
                />
              )}
            </Field>
            <Field label="Comensales" errors={errors.guests}>
              {(props) => (
                <select
                  {...props}
                  className="field__input"
                  value={values.guests}
                  onChange={(event) => set('guests', Number(event.target.value))}
                >
                  {[1, 2, 3, 4, 5, 6].map((guests) => (
                    <option key={guests}>{guests}</option>
                  ))}
                </select>
              )}
            </Field>
          </div>
          <Field label="Hora" errors={errors.time}>
            {(props) => (
              <select
                {...props}
                className="field__input"
                required
                value={effective.time}
                onChange={(event) => set('time', event.target.value)}
              >
                <option value="">
                  {availability.isFetching ? 'Consultando disponibilidad…' : 'Elige una hora'}
                </option>
                {booking && values.date === initial.date && !slots.some((s) => s.time === initial.time) && (
                  <option value={initial.time}>{initial.time} (actual)</option>
                )}
                {SERVICES.map((service) => {
                  const options = slots.filter((item) => item.service === service)
                  return (
                    options.length > 0 && (
                      <optgroup key={service} label={SERVICE_LABELS[service]}>
                        {options.map((item) => (
                          <option
                            key={item.time}
                            value={item.time}
                            disabled={
                              !item.available &&
                              !(booking && values.date === initial.date && item.time === initial.time)
                            }
                          >
                            {item.time}–{item.end_time}
                            {item.reason ? ` · ${REASON_LABELS[item.reason]}` : ''}
                          </option>
                        ))}
                      </optgroup>
                    )
                  )
                })}
              </select>
            )}
          </Field>
          {availability.isError && <ErrorAlert>{availability.error.message}</ErrorAlert>}
          {availability.data?.day_closed && (
            <p className="booking-form__hint">El restaurante está cerrado ese día.</p>
          )}
          {slots.length > 0 && !slots.some((item) => item.available) && (
            <p className="booking-form__hint">No quedan horas disponibles para esa fecha.</p>
          )}
          <Field label="Mesa" errors={errors.table_id}>
            {(props) => (
              <select
                {...props}
                className="field__input"
                value={tableId ?? ''}
                onChange={(event) => set('table_id', Number(event.target.value) || null)}
              >
                <option value="">Asignación automática</option>
                {tables.map((table) => (
                  <option key={table.id} value={table.id}>
                    {table.code} · {table.capacity} plazas · {ZONE_LABELS[table.zone]}
                  </option>
                ))}
              </select>
            )}
          </Field>
          {!booking && (
            <SeriesFields
              occurrences={occurrences}
              onChange={(value) => {
                setOccurrences(value)
                onDirty()
              }}
              hasTime={Boolean(effective.time)}
              fixedTable={effective.table_id !== null}
              preview={preview}
            />
          )}
        </fieldset>
      ) : (
        <p className="booking-form__hint">
          La reserva ya ha empezado: solo se pueden cambiar el contacto y las observaciones.
        </p>
      )}

      <fieldset className="booking-form__group">
        <legend>Contacto</legend>
        <Field label="Nombre" errors={errors.customer_name}>
          {(props) => (
            <input
              {...props}
              className="field__input"
              required
              maxLength={120}
              value={values.customer_name}
              onChange={(event) => set('customer_name', event.target.value)}
            />
          )}
        </Field>
        <Field label="Correo electrónico" errors={errors.customer_email}>
          {(props) => (
            <input
              {...props}
              className="field__input"
              type="email"
              required
              maxLength={254}
              value={values.customer_email}
              onChange={(event) => set('customer_email', event.target.value)}
            />
          )}
        </Field>
        <Field label="Teléfono" errors={errors.customer_phone}>
          {(props) => (
            <input
              {...props}
              className="field__input"
              type="tel"
              required
              maxLength={32}
              value={values.customer_phone}
              onChange={(event) => set('customer_phone', event.target.value)}
            />
          )}
        </Field>
        <Field label="Observaciones (opcional)" errors={errors.notes}>
          {(props) => (
            <textarea
              {...props}
              className="field__input"
              rows={3}
              maxLength={500}
              value={values.notes}
              onChange={(event) => set('notes', event.target.value)}
            />
          )}
        </Field>
        {!booking && (
          <Field label="Estado inicial" errors={errors.status}>
            {(props) => (
              <select
                {...props}
                className="field__input"
                value={values.status}
                onChange={(event) => set('status', event.target.value as BookingInput['status'])}
              >
                <option value="CONFIRMED">Confirmada</option>
                <option value="PENDING">Pendiente</option>
              </select>
            )}
          </Field>
        )}
      </fieldset>

      <button
        type="submit"
        className="btn btn--primary btn--block"
        disabled={mutation.isPending || seriesBlocked}
      >
        {mutation.isPending ? 'Guardando…' : submitLabel}
      </button>
    </form>
  )
}
