import { useMutation, useQuery } from '@tanstack/react-query'
import { CircleCheck, Minus, Plus } from 'lucide-react'
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'

import type { Service } from '../api/bookings'
import { isApiError } from '../api/client'
import {
  type PublicBookingInput,
  type PublicBookingResult,
  createPublicBooking,
  getPublicAvailability,
  getRestaurant,
} from '../api/public'
import { useIdempotencyKey } from '../api/useIdempotencyKey'
import { REASON_LABELS, SERVICE_LABELS, addDays, formatDate, guestsLabel, today } from '../bookings/format'
import { ErrorAlert } from '../components/ErrorAlert'
import { Field } from '../components/Field'

const PUBLIC_HORIZON_DAYS = 30
const MAX_GUESTS = 6
const SERVICES: Service[] = ['LUNCH', 'DINNER']
const STEPS = ['Fecha y hora', 'Tus datos', 'Confirmación']
const CONFLICT_MESSAGE =
  'Justo acaban de reservar esa hora. Elige otro horario disponible, por favor. Conservamos tus datos.'

export function PortalPage() {
  const [round, setRound] = useState(0)
  const restaurant = useQuery({
    queryKey: ['restaurant'],
    queryFn: ({ signal }) => getRestaurant(signal),
  })

  useEffect(() => {
    document.title = 'Reserva tu mesa · Casa Oliva'
  }, [])

  return (
    <div className="portal">
      <header className="portal__header">
        <span className="portal__brand">Casa Oliva</span>
        <Link to="/login">Acceso del personal</Link>
      </header>
      <main className="portal__main">
        {/* A new round discards personal data and the idempotency key. */}
        <BookingWizard key={round} onRestart={() => setRound((value) => value + 1)} />
      </main>
      <footer className="portal__footer">
        {restaurant.data && (
          <address>
            {restaurant.data.address} · {restaurant.data.phone} · {restaurant.data.email}
          </address>
        )}
        <p>Proyecto académico de demostración: Casa Oliva es un restaurante ficticio.</p>
      </footer>
    </div>
  )
}

function BookingWizard({ onRestart }: { onRestart: () => void }) {
  const [step, setStep] = useState(0)
  const [notice, setNotice] = useState('')
  const [values, setValues] = useState<PublicBookingInput>(() => ({
    date: today(),
    time: '',
    guests: 2,
    customer_name: '',
    customer_email: '',
    customer_phone: '',
    notes: '',
  }))
  const keyFor = useIdempotencyKey()

  const availability = useQuery({
    queryKey: ['availability', 'public', values.date, values.guests],
    queryFn: ({ signal }) => getPublicAvailability(values.date, values.guests, signal),
    enabled: step < 2 && Boolean(values.date),
    retry: false,
  })
  const slot = availability.data?.slots.find((item) => item.time === values.time)

  const backToSchedule = (message: string) => {
    setNotice(message)
    setValues((current) => ({ ...current, time: '' }))
    setStep(0)
    void availability.refetch()
  }

  const mutation = useMutation({
    mutationFn: (input: PublicBookingInput) => createPublicBooking(input, keyFor(input)),
    onSuccess: () => setStep(2),
    onError: (error) => {
      if (!isApiError(error)) return
      const schedule = error.fields.date ?? error.fields.time ?? error.fields.guests
      if (error.code === 'booking_conflict') backToSchedule(CONFLICT_MESSAGE)
      else if (schedule) backToSchedule(schedule.join(' '))
    },
  })

  const set = (changes: Partial<PublicBookingInput>) =>
    setValues((current) => ({ ...current, ...changes }))
  const setSchedule = (changes: Partial<PublicBookingInput>) => {
    setNotice('')
    set(changes)
  }

  return (
    <>
      <ol className="portal__steps" aria-label="Pasos de la reserva">
        {STEPS.map((label, index) => (
          <li
            key={label}
            className={index <= step ? 'is-reached' : undefined}
            aria-current={index === step ? 'step' : undefined}
          >
            <span className="portal__step-number">{index + 1}</span>
            {label}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <section>
          <StepTitle autoFocus={Boolean(notice)}>Reserva tu mesa</StepTitle>
          <p className="portal__lead">
            Cocina mediterránea contemporánea. Elige fecha, comensales y horario.
          </p>
          {notice && <ErrorAlert>{notice}</ErrorAlert>}
          <div className="portal__card">
            <Field label="Fecha" errors={fieldErrors(availability.error, 'date')}>
              {(props) => (
                <input
                  {...props}
                  className="field__input"
                  type="date"
                  required
                  min={today()}
                  max={addDays(today(), PUBLIC_HORIZON_DAYS)}
                  value={values.date}
                  onChange={(event) => setSchedule({ date: event.target.value, time: '' })}
                />
              )}
            </Field>
            <div className="portal__guests" role="group" aria-label="Comensales">
              <button
                type="button"
                className="portal__round"
                aria-label="Quitar un comensal"
                disabled={values.guests === 1}
                onClick={() => setSchedule({ guests: values.guests - 1, time: '' })}
              >
                <Minus size={18} aria-hidden="true" />
              </button>
              <strong aria-live="polite">{guestsLabel(values.guests)}</strong>
              <button
                type="button"
                className="portal__round"
                aria-label="Añadir un comensal"
                disabled={values.guests === MAX_GUESTS}
                onClick={() => setSchedule({ guests: values.guests + 1, time: '' })}
              >
                <Plus size={18} aria-hidden="true" />
              </button>
            </div>
          </div>

          {availability.isError && !fieldErrors(availability.error, 'date') && (
            <ErrorAlert>
              <p>{availability.error.message}</p>
              <button
                type="button"
                className="btn btn--secondary"
                onClick={() => void availability.refetch()}
              >
                Reintentar
              </button>
            </ErrorAlert>
          )}
          {availability.isLoading && <p role="status">Consultando horarios…</p>}
          {availability.data && !availability.data.slots.some((item) => item.available) && (
            <div className="portal__card portal__empty" role="status">
              <strong>
                {availability.data.day_closed
                  ? 'El restaurante está cerrado ese día'
                  : 'Sin disponibilidad ese día'}
              </strong>
              <p>Elige otra fecha para ver los horarios disponibles.</p>
            </div>
          )}
          {SERVICES.map((service) => {
            const slots = availability.data?.slots.filter((item) => item.service === service) ?? []
            return (
              slots.length > 0 && (
                <div key={service} className="portal__service" role="group" aria-label={SERVICE_LABELS[service]}>
                  <h2>{SERVICE_LABELS[service]}</h2>
                  <div className="portal__slots">
                    {slots.map((item) => (
                      <button
                        key={item.time}
                        type="button"
                        className="portal__slot"
                        aria-pressed={item.time === values.time && item.available}
                        disabled={!item.available}
                        onClick={() => setSchedule({ time: item.time })}
                      >
                        {item.time}
                        {item.reason && <small>{REASON_LABELS[item.reason]}</small>}
                      </button>
                    ))}
                  </div>
                </div>
              )
            )
          })}
          <button
            type="button"
            className="btn btn--primary btn--block"
            disabled={!slot?.available}
            onClick={() => {
              mutation.reset()
              setStep(1)
            }}
          >
            Continuar
          </button>
        </section>
      )}

      {step === 1 && (
        <ContactStep
          values={values}
          error={mutation.error}
          sending={mutation.isPending}
          onChange={set}
          onBack={() => setStep(0)}
          onSubmit={() => {
            if (!mutation.isPending) mutation.mutate(values)
          }}
        />
      )}

      {step === 2 && mutation.data && (
        <Confirmation booking={mutation.data} onRestart={onRestart} />
      )}
    </>
  )
}

function fieldErrors(error: unknown, name: string): string[] | undefined {
  return isApiError(error) ? error.fields[name] : undefined
}

/** Moves focus to the new step, so keyboard and screen reader users notice the change. */
function StepTitle({ children, autoFocus = true }: { children: ReactNode; autoFocus?: boolean }) {
  const ref = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (autoFocus) ref.current?.focus()
  }, [autoFocus])
  return (
    <h1 ref={ref} tabIndex={-1} className="portal__title">
      {children}
    </h1>
  )
}

interface ContactStepProps {
  values: PublicBookingInput
  error: Error | null
  sending: boolean
  onChange: (changes: Partial<PublicBookingInput>) => void
  onBack: () => void
  onSubmit: () => void
}

function ContactStep({ values, error, sending, onChange, onBack, onSubmit }: ContactStepProps) {
  const uncertain = isApiError(error) && (error.status === 0 || error.status >= 500)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit()
  }
  return (
    <section>
      <StepTitle>Tus datos</StepTitle>
      <p className="portal__lead">Solo necesitamos lo esencial para confirmar tu mesa.</p>
      <div className="portal__card">
        <strong>{formatDate(values.date, 'long')}</strong>
        <p>
          {values.time} · {guestsLabel(values.guests)}
        </p>
      </div>
      {error && (
        <ErrorAlert>
          {error.message}
          {uncertain && ' Puedes volver a intentarlo sin miedo: la reserva no se duplicará.'}
        </ErrorAlert>
      )}
      <form onSubmit={submit}>
        <fieldset className="portal__fields" disabled={sending}>
          <legend>Datos de contacto</legend>
          <Field label="Nombre completo" errors={fieldErrors(error, 'customer_name')}>
            {(props) => (
              <input
                {...props}
                className="field__input"
                autoComplete="name"
                required
                maxLength={120}
                value={values.customer_name}
                onChange={(event) => onChange({ customer_name: event.target.value })}
              />
            )}
          </Field>
          <Field label="Correo electrónico" errors={fieldErrors(error, 'customer_email')}>
            {(props) => (
              <input
                {...props}
                className="field__input"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                value={values.customer_email}
                onChange={(event) => onChange({ customer_email: event.target.value })}
              />
            )}
          </Field>
          <Field label="Teléfono" errors={fieldErrors(error, 'customer_phone')}>
            {(props) => (
              <input
                {...props}
                className="field__input"
                type="tel"
                autoComplete="tel"
                required
                maxLength={32}
                value={values.customer_phone}
                onChange={(event) => onChange({ customer_phone: event.target.value })}
              />
            )}
          </Field>
          <Field label="Observaciones (opcional)" errors={fieldErrors(error, 'notes')}>
            {(props) => (
              <textarea
                {...props}
                className="field__input"
                rows={2}
                maxLength={500}
                placeholder="Alergias, celebraciones…"
                value={values.notes}
                onChange={(event) => onChange({ notes: event.target.value })}
              />
            )}
          </Field>
        </fieldset>
        <p className="portal__privacy">
          Esta web es una demostración: usa datos ficticios. Solo los ve el personal del panel para
          gestionar la reserva y no se envía ningún correo.
        </p>
        <div className="portal__actions">
          <button type="button" className="btn btn--secondary" disabled={sending} onClick={onBack}>
            Atrás
          </button>
          <button type="submit" className="btn btn--primary" disabled={sending}>
            {sending ? 'Confirmando…' : 'Confirmar reserva'}
          </button>
        </div>
      </form>
    </section>
  )
}

function Confirmation({
  booking,
  onRestart,
}: {
  booking: PublicBookingResult
  onRestart: () => void
}) {
  const cancelled = booking.current_status === 'CANCELLED' || booking.current_status === 'NO_SHOW'
  return (
    <section className="portal__card portal__done">
      {!cancelled && <CircleCheck size={44} aria-hidden="true" />}
      <StepTitle>{cancelled ? 'Esta reserva ya no está activa' : 'Reserva confirmada'}</StepTitle>
      <p>
        Referencia <strong>{booking.reference}</strong>
      </p>
      <div className="portal__summary">
        <strong>{formatDate(booking.date, 'long')}</strong>
        <p>
          {booking.time}–{booking.end_time} · {guestsLabel(booking.guests)}
        </p>
      </div>
      <p className="portal__privacy">
        {cancelled
          ? 'La solicitud ya se había registrado y después se canceló. Haz otra reserva si quieres venir.'
          : 'Guarda la referencia: no enviamos correos. Para modificar o cancelar la reserva, contacta con el restaurante e indícala.'}
      </p>
      <button type="button" className="btn btn--primary btn--block" onClick={onRestart}>
        Hacer otra reserva
      </button>
    </section>
  )
}
