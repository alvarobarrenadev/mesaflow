import { ChevronLeft, ChevronRight, Clock } from 'lucide-react'

import { addDays } from '../bookings/format'
import { type Instant, NOW } from './instant'

interface InstantPickerProps {
  value: Instant
  /** Date and time of the data on screen. */
  shown?: Instant
  onChange: (value: Instant) => void
}

/** Date and time consulted in the floor plan and the dashboard. */
export function InstantPicker({ value, shown, onChange }: InstantPickerProps) {
  const date = value.date || shown?.date || ''
  const time = value.time || shown?.time || ''
  // A half-typed input reports an empty value: ignore it.
  const change = (changes: Partial<Instant>) => {
    if (Object.values(changes).every(Boolean)) onChange({ ...value, ...changes })
  }
  return (
    <>
      <div className="toolbar__group">
        <button
          type="button"
          className="icon-btn"
          aria-label="Día anterior"
          disabled={!date}
          onClick={() => change({ date: addDays(date, -1) })}
        >
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <input
          type="date"
          className="filter filter--bare"
          aria-label="Fecha consultada"
          value={date}
          onChange={(event) => change({ date: event.target.value })}
        />
        <button
          type="button"
          className="icon-btn"
          aria-label="Día siguiente"
          disabled={!date}
          onClick={() => change({ date: addDays(date, 1) })}
        >
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      </div>
      <input
        type="time"
        className="filter"
        aria-label="Hora consultada"
        value={time}
        onChange={(event) => change({ time: event.target.value })}
      />
      <button
        type="button"
        className="btn btn--secondary"
        aria-pressed={value === NOW}
        onClick={() => onChange(NOW)}
      >
        <Clock size={16} aria-hidden="true" />
        Ahora
      </button>
    </>
  )
}
