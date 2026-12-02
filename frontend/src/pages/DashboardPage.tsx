import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Armchair, CalendarDays, ChartPie, LayoutGrid, type LucideIcon, Users } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'

import { type Dashboard, getDashboard } from '../api/bookings'
import { displayName } from '../auth/roles'
import { useMe } from '../auth/useMe'
import { SERVICE_LABELS, formatDate, guestsLabel, timePart } from '../bookings/format'
import { useBookingPanel } from '../bookings/panelContext'
import { StatusBadge } from '../bookings/StatusBadge'
import { HourlyChart } from '../components/HourlyChart'
import { InstantPicker } from '../components/InstantPicker'
import { NOW } from '../components/instant'
import { PageStatus } from '../components/PageStatus'

const percent = (data: Dashboard) =>
  data.occupancy_percent === null ? '—' : `${data.occupancy_percent} %`

export function DashboardPage() {
  const { data: user } = useMe()
  const [instant, setInstant] = useState(NOW)
  const dashboard = useQuery({
    queryKey: ['dashboard', instant],
    queryFn: ({ signal }) => getDashboard({ ...instant }, signal),
    placeholderData: keepPreviousData,
    refetchInterval: instant === NOW ? 60_000 : false,
  })
  const data = dashboard.data

  return (
    <>
      <h2 className="dashboard__greeting">Hola, {user ? displayName(user) : ''}</h2>
      <div className="toolbar">
        <InstantPicker value={instant} shown={data} onChange={setInstant} />
        <Link className="btn btn--secondary" to="/panel/calendario">
          <CalendarDays size={16} aria-hidden="true" />
          Ver calendario
        </Link>
      </div>
      {dashboard.isPending && <PageStatus inline loading title="Cargando datos del día…" />}
      {dashboard.isError && (
        <PageStatus
          inline
          title="No se han podido cargar los datos"
          text={dashboard.error.message}
          onRetry={() => void dashboard.refetch()}
        />
      )}
      {data && !dashboard.isError && <DashboardContent data={data} />}
    </>
  )
}

function DashboardContent({ data }: { data: Dashboard }) {
  const openPanel = useBookingPanel()
  const day = formatDate(data.date)
  const moment = `${day}, ${data.time}`
  const cards: { label: string; value: string | number; hint: string; icon: LucideIcon }[] = [
    { label: 'Reservas del día', value: data.reservations_count, hint: day, icon: CalendarDays },
    { label: 'Comensales previstos', value: data.guests_count, hint: day, icon: Users },
    {
      label: 'Mesas disponibles',
      value: `${data.available_tables} de ${data.active_tables}`,
      hint: data.closed ? `${moment} · cerrado` : moment,
      icon: Armchair,
    },
    { label: 'Ocupación', value: percent(data), hint: moment, icon: ChartPie },
  ]
  const tables = [
    { label: 'Disponibles', state: 'available', count: data.available_tables },
    { label: 'Reservadas', state: 'reserved', count: data.reserved_tables },
    { label: 'Ocupadas', state: 'occupied', count: data.occupied_tables },
  ]

  return (
    <div className="dashboard">
      <ul className="dashboard__cards" aria-label="Indicadores">
        {cards.map(({ label, value, hint, icon: Icon }) => (
          <li key={label} className="card">
            <span className="dashboard__label">
              {label}
              <Icon size={18} aria-hidden="true" />
            </span>
            <strong>{value}</strong>
            <span className="dashboard__muted">{hint}</span>
          </li>
        ))}
      </ul>

      <div className="dashboard__main">
        <section className="card" aria-label="Reservas por hora">
          <h2>Reservas por hora de inicio</h2>
          {data.hourly.length > 0 ? (
            <HourlyChart data={data.hourly} />
          ) : (
            <p className="dashboard__muted">El restaurante está cerrado y no hay reservas ese día.</p>
          )}
        </section>
        <section className="card" aria-label="Ocupación de mesas">
          <h2>Mesas a las {data.time}</h2>
          <ul className="dashboard__tables">
            {tables.map(({ label, state, count }) => (
              <li key={state} className={`floor-state--${state}`}>
                <span>{label}</span>
                <strong>{count}</strong>
                <span className="dashboard__track" aria-hidden="true">
                  <span style={{ width: `${(100 * count) / (data.active_tables || 1)}%` }} />
                </span>
              </li>
            ))}
          </ul>
          <Link className="btn btn--secondary" to="/panel/plano">
            <LayoutGrid size={16} aria-hidden="true" />
            Ver plano de mesas
          </Link>
        </section>
      </div>

      <div className="dashboard__services">
        {data.services.map(({ service, count, guests }) => {
          const label = service ? SERVICE_LABELS[service] : 'Fuera de turno'
          return (
            <section key={label} className="card" aria-label={label}>
              <h2>{label}</h2>
              <p>
                <strong>{count}</strong> {count === 1 ? 'reserva' : 'reservas'}
              </p>
              <p>
                <strong>{guests}</strong> {guests === 1 ? 'comensal' : 'comensales'}
              </p>
            </section>
          )
        })}
      </div>

      <section className="card" aria-label="Próximas reservas">
        <div className="admin__header">
          <h2>Próximas reservas</h2>
          <Link to="/panel/reservas">Ver todas</Link>
        </div>
        {data.upcoming.length === 0 && (
          <p className="dashboard__muted">No quedan reservas próximas para ese día.</p>
        )}
        <ul className="dashboard__upcoming">
          {data.upcoming.map((booking) => (
            <li key={booking.id}>
              <button type="button" onClick={() => openPanel({ mode: 'detail', id: booking.id })}>
                <strong>{timePart(booking.start_at)}</strong>
                <span className="dashboard__customer">{booking.customer_name}</span>
                <span>{guestsLabel(booking.guests)}</span>
                <span>Mesa {booking.table.code}</span>
                <StatusBadge status={booking.status} />
              </button>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
