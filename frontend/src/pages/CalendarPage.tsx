import FullCalendar, { type CalendarRef, type DateClickInfo } from '@fullcalendar/react'
import dayGridPlugin from '@fullcalendar/react/daygrid'
import interactionPlugin from '@fullcalendar/react/interaction'
import esLocale from '@fullcalendar/react/locales/es'
import classicTheme from '@fullcalendar/react/themes/classic'
import timeGridPlugin from '@fullcalendar/react/timegrid'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import '@fullcalendar/react/skeleton.css'
import '@fullcalendar/react/themes/classic/theme.css'
import '@fullcalendar/react/themes/classic/palette.css'

import { getCalendar } from '../api/bookings'
import { BookingFilters } from '../bookings/BookingFilters'
import {
  SERVICE_LABELS,
  STATUS_LABELS,
  TIME_ZONE,
  datePart,
  guestsLabel,
  timePart,
} from '../bookings/format'
import { useBookingPanel } from '../bookings/panelContext'
import { ErrorAlert } from '../components/ErrorAlert'

const VIEWS = [
  { type: 'timeGridDay', label: 'Día' },
  { type: 'timeGridWeek', label: 'Semana' },
  { type: 'dayGridMonth', label: 'Mes' },
]
const PLUGINS = [dayGridPlugin, timeGridPlugin, interactionPlugin, classicTheme]

export function CalendarPage() {
  const openPanel = useBookingPanel()
  const calendar = useRef<CalendarRef>(null)
  const container = useRef<HTMLElement>(null)
  const [initialView] = useState(() =>
    window.matchMedia('(max-width: 860px)').matches ? 'timeGridDay' : 'timeGridWeek',
  )
  const [range, setRange] = useState({ start: '', end: '', title: '', view: initialView })
  const [filters, setFilters] = useState({ zone: '', table: '', status: '', service: '' })

  const { data, isError, error, isFetching } = useQuery({
    queryKey: ['bookings', 'calendar', range.start, range.end, filters],
    queryFn: ({ signal }) =>
      getCalendar({ start: range.start, end: range.end, ...filters }, signal),
    enabled: Boolean(range.start),
    placeholderData: keepPreviousData,
  })

  // FullCalendar has no option for this: without bookings, nothing inside its scroll area takes
  // focus and the keyboard could not scroll it. Its table roles only allow focus on a row.
  useEffect(() => {
    for (const element of container.current?.querySelectorAll<HTMLElement>('div') ?? []) {
      if (!['auto', 'scroll'].includes(getComputedStyle(element).overflowY)) continue
      element.querySelector<HTMLElement>('[role="row"]')?.setAttribute('tabindex', '0')
    }
  }, [range])

  const isMonth = range.view === 'dayGridMonth'
  const bookings = (data?.events ?? []).map((booking) => ({
    id: String(booking.id),
    title: `${booking.customer_name} · ${guestsLabel(booking.guests)}`,
    start: booking.start_at,
    end: booking.end_at,
    className: 'calendar-event',
    color: `var(--status-${booking.status.toLowerCase()}-bg)`,
    contrastColor: `var(--status-${booking.status.toLowerCase()}-text)`,
    extendedProps: { booking },
  }))
  // Month cells only show full-day backgrounds; time grids show every closed period.
  const closed = (data?.closed_periods ?? [])
    .filter((period) => !isMonth || period.full_day)
    .map((period) => ({
      display: 'background',
      className: 'calendar-closed',
      ...(isMonth
        ? { start: datePart(period.start_at), allDay: true }
        : { start: period.start_at, end: period.end_at }),
    }))

  const onDateClick = ({ dateStr }: DateClickInfo) =>
    openPanel({
      mode: 'create',
      prefill: { date: datePart(dateStr), time: timePart(dateStr) || undefined },
    })

  return (
    <>
      <div className="toolbar">
        <div className="toolbar__group">
          <button
            type="button"
            className="icon-btn"
            aria-label="Anterior"
            onClick={() => calendar.current?.getApi().prev()}
          >
            <ChevronLeft size={18} aria-hidden="true" />
          </button>
          <h2 className="toolbar__title" aria-live="polite">
            {range.title}
          </h2>
          <button
            type="button"
            className="icon-btn"
            aria-label="Siguiente"
            onClick={() => calendar.current?.getApi().next()}
          >
            <ChevronRight size={18} aria-hidden="true" />
          </button>
        </div>
        <button
          type="button"
          className="btn btn--secondary"
          onClick={() => calendar.current?.getApi().today()}
        >
          Hoy
        </button>
        <div className="toolbar__group" role="group" aria-label="Vista">
          {VIEWS.map(({ type, label }) => (
            <button
              key={type}
              type="button"
              className="segment"
              aria-pressed={range.view === type}
              onClick={() => calendar.current?.getApi().changeView(type)}
            >
              {label}
            </button>
          ))}
        </div>
        <BookingFilters
          filters={filters}
          allStatusesLabel="Estados activos y completadas"
          onChange={(changes) => setFilters((current) => ({ ...current, ...changes }))}
        />
        <select
          className="filter"
          aria-label="Turno"
          value={filters.service}
          onChange={(event) => setFilters({ ...filters, service: event.target.value })}
        >
          <option value="">Todos los turnos</option>
          <option value="LUNCH">{SERVICE_LABELS.LUNCH}</option>
          <option value="DINNER">{SERVICE_LABELS.DINNER}</option>
        </select>
      </div>

      {isError && <ErrorAlert>{error.message}</ErrorAlert>}

      <section
        ref={container}
        className="card calendar"
        aria-label="Calendario de reservas"
        aria-busy={isFetching}
      >
        <FullCalendar
          ref={calendar}
          plugins={PLUGINS}
          locale={esLocale}
          timeZone={TIME_ZONE}
          firstDay={1}
          initialView={initialView}
          headerToolbar={false}
          views={{
            timeGridWeek: { titleFormat: { day: 'numeric', month: 'short', year: 'numeric' } },
          }}
          height={720}
          allDaySlot={false}
          nowIndicator
          scrollTime="12:30:00"
          dayMaxEvents={3}
          eventInteractive
          eventDisplay="block"
          events={[...bookings, ...closed]}
          datesSet={(info) =>
            setRange({
              start: datePart(info.startStr),
              end: datePart(info.endStr),
              title: info.view.title,
              view: info.view.type,
            })
          }
          dateClick={onDateClick}
          eventClick={(info) => {
            if (info.event.id) openPanel({ mode: 'detail', id: Number(info.event.id) })
          }}
          eventContent={({ event }) => {
            const { booking } = event.extendedProps
            if (!booking) return null
            return (
              <div className="calendar-event__content">
                <strong>
                  {timePart(booking.start_at)}–{timePart(booking.end_at)}
                </strong>{' '}
                {event.title} · {booking.table.code} ·{' '}
                {STATUS_LABELS[booking.status as keyof typeof STATUS_LABELS]}
              </div>
            )
          }}
        />
      </section>
      <p className="calendar__legend">
        Las zonas rayadas indican horas o días cerrados. Pulsa una hora libre para crear una reserva.
      </p>
    </>
  )
}
