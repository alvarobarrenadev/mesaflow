import { isApiError } from '../api/client'
import { ErrorAlert } from '../components/ErrorAlert'
import { Field } from '../components/Field'
import { REASON_LABELS, formatDate } from './format'
import type { useSeriesPreview } from './queries'

const OCCURRENCE_OPTIONS = [2, 3, 4, 5, 6, 7, 8]
const DEFAULT_OCCURRENCES = 4

interface SeriesFieldsProps {
  occurrences: number | null
  onChange: (occurrences: number | null) => void
  hasTime: boolean
  fixedTable: boolean
  preview: ReturnType<typeof useSeriesPreview>
}

/** Weekly recurrence of a new booking, with every date checked by the server. */
export function SeriesFields({
  occurrences,
  onChange,
  hasTime,
  fixedTable,
  preview,
}: SeriesFieldsProps) {
  const fields = isApiError(preview.error) ? preview.error.fields : {}
  const plan = hasTime && !preview.isError ? preview.data : undefined

  return (
    <div className="series">
      <label className="series__toggle">
        <input
          type="checkbox"
          checked={occurrences !== null}
          onChange={(event) => onChange(event.target.checked ? DEFAULT_OCCURRENCES : null)}
        />
        Reserva recurrente (semanal)
      </label>
      {occurrences !== null && (
        <>
          <Field label="Número de reservas" errors={fields.occurrence_count}>
            {(props) => (
              <select
                {...props}
                className="field__input"
                value={occurrences}
                onChange={(event) => onChange(Number(event.target.value))}
              >
                {OCCURRENCE_OPTIONS.map((count) => (
                  <option key={count} value={count}>
                    {count} semanas
                  </option>
                ))}
              </select>
            )}
          </Field>
          {!hasTime && <p className="booking-form__hint">Elige una hora para comprobar las fechas.</p>}
          {hasTime && preview.isPending && (
            <p className="booking-form__hint">Comprobando las fechas…</p>
          )}
          {preview.isError && !fields.occurrence_count && (
            <ErrorAlert>
              {Object.values(fields).flat().join(' ') || preview.error.message}
            </ErrorAlert>
          )}
          {plan && (
            <ul className="series__dates" aria-label="Fechas de la serie">
              {plan.occurrences.map((item) => (
                <li key={item.date} className={item.available ? undefined : 'is-conflict'}>
                  <span>{formatDate(item.date)}</span>
                  <span>
                    {item.reason
                      ? `No disponible: ${fixedTable && item.reason === 'FULL' ? 'mesa ocupada' : REASON_LABELS[item.reason]}`
                      : `Mesa ${item.table?.code}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {plan && !plan.valid && (
            <p className="series__warning" role="status">
              La serie solo se crea si todas las fechas están disponibles. Cambia la fecha, la hora o
              el número de reservas{fixedTable ? ', o usa la asignación automática de mesa' : ''}.
            </p>
          )}
        </>
      )}
    </div>
  )
}
