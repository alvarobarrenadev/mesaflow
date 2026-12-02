import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { LayoutGrid, Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import {
  type BookingEvent,
  type FloorTable,
  type TableState,
  type Zone,
  getFloorPlan,
} from '../api/bookings'
import { ZONE_LABELS, datePart, formatDate, guestsLabel, timePart, today } from '../bookings/format'
import { useBookingPanel } from '../bookings/panelContext'
import { InstantPicker } from '../components/InstantPicker'
import { NOW } from '../components/instant'
import { PageStatus } from '../components/PageStatus'

const ZONES: Zone[] = ['INTERIOR', 'TERRACE']
const STATE_LABELS: Record<TableState, string> = {
  AVAILABLE: 'Disponible',
  RESERVED: 'Reservada',
  OCCUPIED: 'Ocupada',
  DISABLED: 'Desactivada',
}
const STATES = Object.keys(STATE_LABELS) as TableState[]

export function FloorPlanPage() {
  const openPanel = useBookingPanel()
  const [instant, setInstant] = useState(NOW)
  const [zone, setZone] = useState<Zone | ''>('')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const plan = useQuery({
    queryKey: ['floor-plan', instant, zone],
    queryFn: ({ signal }) => getFloorPlan({ ...instant, zone }, signal),
    placeholderData: keepPreviousData,
    refetchInterval: instant === NOW ? 60_000 : false,
  })
  const data = plan.data
  const selected = data?.tables.find((table) => table.id === selectedId)

  return (
    <>
      <div className="toolbar">
        <InstantPicker value={instant} shown={data} onChange={setInstant} />
        <div className="toolbar__group floor__zones" role="group" aria-label="Zona">
          {(['', ...ZONES] as const).map((option) => (
            <button
              key={option}
              type="button"
              className="segment"
              aria-pressed={zone === option}
              onClick={() => setZone(option)}
            >
              {option ? ZONE_LABELS[option] : 'Todas'}
            </button>
          ))}
        </div>
      </div>

      {plan.isPending && <PageStatus inline loading title="Cargando plano…" />}
      {plan.isError && (
        <PageStatus
          inline
          title="No se ha podido cargar el plano"
          text={plan.error.message}
          onRetry={() => void plan.refetch()}
        />
      )}
      {data && !plan.isError && (
        <>
          <ul className="card floor__legend" aria-label="Mesas por estado">
            {STATES.map((state) => (
              <li key={state}>
                <span className={`floor__swatch floor-state--${state.toLowerCase()}`} />
                <strong>{data.counts[state.toLowerCase() as Lowercase<TableState>]}</strong>{' '}
                {STATE_LABELS[state]}
              </li>
            ))}
          </ul>
          {data.closed && (
            <p className="floor__notice" role="status">
              El restaurante está cerrado el {formatDate(data.date)} a las {data.time}.
            </p>
          )}
          {data.overdue_in_progress.length > 0 && (
            <div className="floor__notice" role="status">
              <p>Reservas en curso que han superado su hora prevista:</p>
              <BookingLinks bookings={data.overdue_in_progress} showTable />
            </div>
          )}
          <div className="floor__layout">
            <div className="floor__zones-list">
              {data.tables.length === 0 && (
                <div className="card">
                  <PageStatus inline title="No hay mesas en esta zona" />
                </div>
              )}
              {ZONES.map((name) => {
                const tables = data.tables.filter((table) => table.zone === name)
                return (
                  tables.length > 0 && (
                    <section
                      key={name}
                      className={`card floor__zone floor__zone--${name.toLowerCase()}`}
                      aria-label={ZONE_LABELS[name]}
                    >
                      <h2>{ZONE_LABELS[name]}</h2>
                      <div className="floor__grid">
                        {tables.map((table) => (
                          <TableTile
                            key={table.id}
                            table={table}
                            selected={table.id === selectedId}
                            onSelect={() => setSelectedId(table.id)}
                          />
                        ))}
                      </div>
                    </section>
                  )
                )
              })}
            </div>
            <aside className="card floor__detail" aria-label="Detalle de la mesa">
              {selected ? (
                <TableDetail
                  key={selected.id}
                  table={selected}
                  canBook={selected.state === 'AVAILABLE' && !data.closed && data.date >= today()}
                  onBook={() =>
                    openPanel({
                      mode: 'create',
                      prefill: { date: data.date, time: data.time, tableId: selected.id },
                    })
                  }
                />
              ) : (
                <div className="floor__empty">
                  <LayoutGrid size={26} aria-hidden="true" />
                  <p>Selecciona una mesa en el plano para ver su información.</p>
                </div>
              )}
            </aside>
          </div>
        </>
      )}
    </>
  )
}

interface TableTileProps {
  table: FloorTable
  selected: boolean
  onSelect: () => void
}

function TableTile({ table, selected, onSelect }: TableTileProps) {
  const chairs = Array.from({ length: table.capacity / 2 }, (_, index) => <i key={index} />)
  return (
    <button
      type="button"
      className={`floor-table floor-state--${table.state.toLowerCase()}`}
      aria-pressed={selected}
      aria-label={`Mesa ${table.code} ${STATE_LABELS[table.state]}, ${table.capacity} plazas`}
      onClick={onSelect}
    >
      <span className="floor-table__chairs">{chairs}</span>
      <span className="floor-table__top">
        <strong>{table.code}</strong>{' '}
        <small>{STATE_LABELS[table.state]}</small>
      </span>
      <span className="floor-table__chairs">{chairs}</span>
    </button>
  )
}

interface TableDetailProps {
  table: FloorTable
  canBook: boolean
  onBook: () => void
}

function TableDetail({ table, canBook, onBook }: TableDetailProps) {
  const ref = useRef<HTMLDivElement>(null)
  // Below the plan on small screens: bring it into view when a table is chosen.
  useEffect(() => ref.current?.scrollIntoView?.({ block: 'nearest' }), [])
  return (
    <div ref={ref}>
      <div className="floor__detail-header">
        <h2>Mesa {table.code}</h2>
        <span className={`badge floor-state--${table.state.toLowerCase()}`}>
          {STATE_LABELS[table.state]}
        </span>
      </div>
      <p className="floor__muted">
        {table.capacity} plazas · {ZONE_LABELS[table.zone]}
      </p>
      <h3>Hora consultada</h3>
      {table.current_booking ? (
        <BookingLinks bookings={[table.current_booking]} />
      ) : (
        <p className="floor__muted">Sin reserva en ese momento.</p>
      )}
      <h3>Próximas reservas</h3>
      {table.upcoming.length > 0 ? (
        <BookingLinks bookings={table.upcoming} />
      ) : (
        <p className="floor__muted">No hay próximas reservas.</p>
      )}
      {canBook && (
        <>
          <button type="button" className="btn btn--primary btn--block" onClick={onBook}>
            <Plus size={16} aria-hidden="true" />
            Reservar esta mesa
          </button>
          <p className="floor__muted">
            Libre a esa hora no significa libre durante toda la reserva: el formulario comprueba la
            duración completa.
          </p>
        </>
      )}
    </div>
  )
}

function BookingLinks({ bookings, showTable }: { bookings: BookingEvent[]; showTable?: boolean }) {
  const openPanel = useBookingPanel()
  return (
    <ul className="floor__bookings">
      {bookings.map((booking) => (
        <li key={booking.id}>
          <button type="button" onClick={() => openPanel({ mode: 'detail', id: booking.id })}>
            <strong>{booking.customer_name}</strong>
            <span>
              {showTable && `${booking.table.code} · `}
              {formatDate(datePart(booking.start_at))}, {timePart(booking.start_at)}–
              {timePart(booking.end_at)} · {guestsLabel(booking.guests)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}
