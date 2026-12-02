import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Eye, Pencil, Search, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'

import { getBookings } from '../api/bookings'
import { BookingFilters } from '../bookings/BookingFilters'
import { ORIGIN_LABELS, datePart, formatDate, timePart } from '../bookings/format'
import { useBookingPanel } from '../bookings/panelContext'
import { StatusBadge } from '../bookings/StatusBadge'
import { PageStatus } from '../components/PageStatus'

const PAGE_SIZE = 20
const NO_FILTERS = { search: '', date: '', zone: '', table: '', status: '' }

export function ReservationsPage() {
  const openPanel = useBookingPanel()
  // Only references arrive in the URL (conflict links), never personal data.
  const [params] = useSearchParams()
  const [search, setSearch] = useState(() => params.get('ref') ?? '')
  const [filters, setFilters] = useState(() => ({ ...NO_FILTERS, search }))
  const [page, setPage] = useState(1)

  const change = (changes: Partial<typeof NO_FILTERS>) => {
    setFilters((current) => ({ ...current, ...changes }))
    setPage(1)
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      setFilters((current) => (current.search === search ? current : { ...current, search }))
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [search])

  const bookings = useQuery({
    queryKey: ['bookings', 'list', filters, page],
    queryFn: ({ signal }) => getBookings({ ...filters, page, page_size: PAGE_SIZE }, signal),
    placeholderData: keepPreviousData,
  })
  const filtered = Object.values(filters).some(Boolean)
  const count = bookings.data?.count ?? 0

  return (
    <>
      <div className="toolbar">
        <div className="toolbar__search">
          <Search size={16} aria-hidden="true" />
          <input
            type="search"
            className="field__input"
            aria-label="Buscar reservas"
            placeholder="Nombre, teléfono, correo o referencia"
            maxLength={254}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <BookingFilters filters={filters} allStatusesLabel="Todos los estados" onChange={change} />
        <input
          type="date"
          className="filter"
          aria-label="Fecha"
          value={filters.date}
          onChange={(event) => change({ date: event.target.value })}
        />
        {(filtered || search) && (
          <button
            type="button"
            className="btn btn--secondary"
            onClick={() => {
              setSearch('')
              change(NO_FILTERS)
            }}
          >
            Limpiar filtros
          </button>
        )}
      </div>

      <section className="card" aria-label="Listado de reservas" aria-busy={bookings.isFetching}>
        {bookings.isPending && <PageStatus inline loading title="Cargando reservas…" />}
        {bookings.isError && (
          <PageStatus
            inline
            title="No se han podido cargar las reservas"
            text={bookings.error.message}
            onRetry={() => void bookings.refetch()}
          />
        )}
        {bookings.data && count === 0 && (
          <PageStatus
            inline
            title={filtered ? 'Sin resultados' : 'Todavía no hay reservas'}
            text={
              filtered
                ? 'No se encontraron reservas con estos filtros.'
                : 'Crea la primera con el botón "Nueva reserva".'
            }
          />
        )}
        {bookings.data && count > 0 && (
          <>
            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th scope="col">Referencia</th>
                    <th scope="col">Cliente</th>
                    <th scope="col">Fecha</th>
                    <th scope="col">Hora</th>
                    <th scope="col">Com.</th>
                    <th scope="col">Mesa</th>
                    <th scope="col">Estado</th>
                    <th scope="col">Origen</th>
                    <th scope="col">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.data.results.map((booking) => (
                    <tr key={booking.id}>
                      <td className="data-table__reference">{booking.reference}</td>
                      <td>
                        <strong>{booking.customer_name}</strong>
                        {booking.series && <span className="badge badge--series">Serie</span>}
                        <div className="data-table__secondary">{booking.customer_phone}</div>
                      </td>
                      <td>{formatDate(datePart(booking.start_at))}</td>
                      <td>
                        <strong>{timePart(booking.start_at)}</strong>
                      </td>
                      <td>{booking.guests}</td>
                      <td>{booking.table.code}</td>
                      <td>
                        <StatusBadge status={booking.status} />
                      </td>
                      <td>{ORIGIN_LABELS[booking.origin]}</td>
                      <td>
                        <div className="data-table__actions">
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={`Consultar ${booking.reference}`}
                            onClick={() => openPanel({ mode: 'detail', id: booking.id })}
                          >
                            <Eye size={16} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={`Editar ${booking.reference}`}
                            disabled={!booking.allowed_actions.includes('edit')}
                            onClick={() => openPanel({ mode: 'edit', id: booking.id })}
                          >
                            <Pencil size={16} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={`Cancelar ${booking.reference}`}
                            disabled={!booking.allowed_actions.includes('cancel')}
                            onClick={() =>
                              openPanel({ mode: 'detail', id: booking.id, confirmCancel: true })
                            }
                          >
                            <X size={16} aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <footer className="pagination">
              <span>
                Mostrando {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, count)} de {count}
              </span>
              <div className="pagination__buttons">
                <button
                  type="button"
                  className="btn btn--secondary"
                  disabled={!bookings.data.previous}
                  onClick={() => setPage(page - 1)}
                >
                  Anterior
                </button>
                <button
                  type="button"
                  className="btn btn--secondary"
                  disabled={!bookings.data.next}
                  onClick={() => setPage(page + 1)}
                >
                  Siguiente
                </button>
              </div>
            </footer>
          </>
        )}
      </section>
    </>
  )
}
