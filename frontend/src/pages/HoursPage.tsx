import { useMutation, useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { type FormEvent, useState } from 'react'

import type { Service } from '../api/bookings'
import { isApiError } from '../api/client'
import {
  type Closure,
  type Hours,
  type HoursRow,
  createClosure,
  deleteClosure,
  getClosures,
  getHours,
  replaceHours,
  updateClosure,
} from '../api/restaurant'
import { useMe } from '../auth/useMe'
import { SERVICE_LABELS, formatDate, today } from '../bookings/format'
import { useRefreshRestaurantData } from '../bookings/queries'
import { AdminError } from '../components/AdminError'
import { Field } from '../components/Field'
import { FormDialog } from '../components/FormDialog'
import { ConfirmDialog } from '../components/Modal'
import { PageStatus } from '../components/PageStatus'

const WEEKDAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
const SERVICES: Service[] = ['LUNCH', 'DINNER']
const DURATIONS = [60, 90, 120]
const INTERVALS = [15, 30, 60]

export function HoursPage() {
  const isAdmin = useMe().data?.role === 'admin'
  const hours = useQuery({ queryKey: ['hours'], queryFn: ({ signal }) => getHours(signal) })

  if (hours.isError) {
    return (
      <PageStatus
        inline
        title="No se han podido cargar los horarios"
        text={hours.error.message}
        onRetry={() => void hours.refetch()}
      />
    )
  }
  // The form starts from current data, never from an old cache entry.
  if (!hours.data || !hours.isFetchedAfterMount) {
    return <PageStatus inline loading title="Cargando horarios…" />
  }
  return (
    <div className="admin__stack">
      <HoursForm initial={hours.data} editable={isAdmin} />
      <Closures editable={isAdmin} />
    </div>
  )
}

function HoursForm({ initial, editable }: { initial: Hours; editable: boolean }) {
  const refresh = useRefreshRestaurantData()
  const [values, setValues] = useState(initial)
  const mutation = useMutation({
    mutationFn: replaceHours,
    onSuccess: () => refresh(),
  })
  const errors = isApiError(mutation.error) ? mutation.error.fields : {}
  const change = (next: Hours) => {
    setValues(next)
    mutation.reset()
  }
  const changeRow = (row: HoursRow, changes: Partial<HoursRow>) =>
    change({
      ...values,
      days: values.days.map((item) =>
        item.weekday === row.weekday && item.service === row.service
          ? { ...item, ...changes }
          : item,
      ),
    })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!mutation.isPending) mutation.mutate(values)
  }

  return (
    <form className="card admin__card" onSubmit={submit}>
      <h2>Turnos por día de la semana</h2>
      {!editable && <p className="admin__muted">Solo la administración puede modificarlos.</p>}
      <AdminError error={mutation.error} />
      <fieldset className="admin__fieldset" disabled={!editable || mutation.isPending}>
        <legend>Horario semanal</legend>
        {WEEKDAYS.map((day, weekday) => (
          <div key={day} className="admin__day" role="group" aria-label={day}>
            <strong>{day}</strong>
            {SERVICES.map((service) => {
              const row = values.days.find(
                (item) => item.weekday === weekday && item.service === service,
              )
              if (!row) return null
              const name = SERVICE_LABELS[service]
              const rowErrors = errors[`${weekday}.${service}`]
              return (
                <div key={service} className="admin__service">
                  <label>
                    <input
                      type="checkbox"
                      checked={row.is_enabled}
                      onChange={(event) => changeRow(row, { is_enabled: event.target.checked })}
                    />
                    {name}
                  </label>
                  <input
                    type="time"
                    className="filter"
                    required
                    aria-label={`Apertura de ${name.toLowerCase()}`}
                    aria-invalid={Boolean(rowErrors)}
                    disabled={!row.is_enabled}
                    value={row.opening_time}
                    onChange={(event) => changeRow(row, { opening_time: event.target.value })}
                  />
                  <span>a</span>
                  <input
                    type="time"
                    className="filter"
                    required
                    aria-label={`Cierre de ${name.toLowerCase()}`}
                    aria-invalid={Boolean(rowErrors)}
                    disabled={!row.is_enabled}
                    value={row.closing_time}
                    onChange={(event) => changeRow(row, { closing_time: event.target.value })}
                  />
                  {rowErrors && <p className="field__error">{rowErrors.join(' ')}</p>}
                </div>
              )
            })}
          </div>
        ))}
        <div className="admin__row">
          <Field label="Duración de la reserva" errors={errors.reservation_duration_minutes}>
            {(props) => (
              <select
                {...props}
                className="field__input"
                value={values.reservation_duration_minutes}
                onChange={(event) =>
                  change({ ...values, reservation_duration_minutes: Number(event.target.value) })
                }
              >
                {DURATIONS.map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {minutes} minutos
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Intervalo entre horas de inicio" errors={errors.booking_interval_minutes}>
            {(props) => (
              <select
                {...props}
                className="field__input"
                value={values.booking_interval_minutes}
                onChange={(event) =>
                  change({ ...values, booking_interval_minutes: Number(event.target.value) })
                }
              >
                {INTERVALS.map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {minutes} minutos
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
      </fieldset>
      <p className="admin__muted">
        Las reservas existentes conservan su duración. Los cambios se aplican a las nuevas y a las
        que se cambien de fecha u hora.
      </p>
      {editable && (
        <button type="submit" className="btn btn--primary" disabled={mutation.isPending}>
          {mutation.isPending ? 'Guardando…' : 'Guardar horarios'}
        </button>
      )}
      {mutation.isSuccess && (
        <p className="alert alert--success" role="status">
          Horarios guardados.
        </p>
      )}
    </form>
  )
}

function Closures({ editable }: { editable: boolean }) {
  const refresh = useRefreshRestaurantData()
  const [editing, setEditing] = useState<Closure | 'new' | null>(null)
  const [deleting, setDeleting] = useState<Closure | null>(null)
  const closures = useQuery({
    queryKey: ['closures'],
    queryFn: ({ signal }) => getClosures(signal),
  })
  const removal = useMutation({
    mutationFn: (closure: Closure) => deleteClosure(closure.id),
    onSettled: () => {
      setDeleting(null)
      return refresh()
    },
  })
  const upcoming = closures.data?.filter((closure) => closure.date >= today()) ?? []

  return (
    <section className="card admin__card" aria-label="Cierres excepcionales">
      <div className="admin__header">
        <h2>Cierres excepcionales</h2>
        {editable && (
          <button type="button" className="btn btn--secondary" onClick={() => setEditing('new')}>
            <Plus size={16} aria-hidden="true" />
            Añadir cierre
          </button>
        )}
      </div>
      <AdminError error={removal.error ?? closures.error} />
      {closures.isPending && <p role="status">Cargando cierres…</p>}
      {closures.data && upcoming.length === 0 && (
        <p className="admin__muted">No hay cierres previstos.</p>
      )}
      <ul className="admin__list">
        {upcoming.map((closure) => (
          <li key={closure.id}>
            <div>
              <strong>{closure.reason}</strong>
              <p className="admin__muted">{formatDate(closure.date, 'long')}</p>
            </div>
            {editable && (
              <div className="data-table__actions">
                <button
                  type="button"
                  className="btn btn--secondary"
                  aria-label={`Editar cierre ${closure.reason}`}
                  onClick={() => setEditing(closure)}
                >
                  Editar
                </button>
                <button
                  type="button"
                  className="btn btn--danger-outline"
                  aria-label={`Eliminar cierre ${closure.reason}`}
                  onClick={() => setDeleting(closure)}
                >
                  Eliminar
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
      {editing && (
        <ClosureForm
          closure={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            void refresh()
          }}
        />
      )}
      {deleting && (
        <ConfirmDialog
          title="¿Eliminar el cierre?"
          text={`El ${formatDate(deleting.date, 'long')} volverá a admitir reservas según el horario semanal.`}
          confirmLabel={removal.isPending ? 'Eliminando…' : 'Eliminar'}
          busy={removal.isPending}
          onConfirm={() => removal.mutate(deleting)}
          onDismiss={() => setDeleting(null)}
        />
      )}
    </section>
  )
}

interface ClosureFormProps {
  closure: Closure | null
  onClose: () => void
  onSaved: () => void
}

function ClosureForm({ closure, onClose, onSaved }: ClosureFormProps) {
  const [values, setValues] = useState({ date: closure?.date ?? '', reason: closure?.reason ?? '' })
  const mutation = useMutation({
    mutationFn: () => (closure ? updateClosure(closure.id, values) : createClosure(values)),
    onSuccess: onSaved,
  })
  const errors = isApiError(mutation.error) ? mutation.error.fields : {}
  return (
    <FormDialog
      title={closure ? 'Editar cierre' : 'Nuevo cierre excepcional'}
      error={mutation.error}
      busy={mutation.isPending}
      onSubmit={() => mutation.mutate()}
      onClose={onClose}
    >
      <Field label="Fecha" errors={errors.date}>
        {(props) => (
          <input
            {...props}
            className="field__input"
            type="date"
            required
            min={today()}
            value={values.date}
            onChange={(event) => setValues({ ...values, date: event.target.value })}
          />
        )}
      </Field>
      <Field label="Motivo" errors={errors.reason}>
        {(props) => (
          <input
            {...props}
            className="field__input"
            required
            maxLength={120}
            placeholder="Festivo, reforma, vacaciones…"
            value={values.reason}
            onChange={(event) => setValues({ ...values, reason: event.target.value })}
          />
        )}
      </Field>
    </FormDialog>
  )
}
