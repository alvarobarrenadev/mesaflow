import type { Status, Zone } from '../api/bookings'
import { STATUS_LABELS, ZONE_LABELS } from './format'
import { useTables } from './queries'

export interface Filters {
  zone: string
  table: string
  status: string
}

interface BookingFiltersProps {
  filters: Filters
  allStatusesLabel: string
  onChange: (filters: Partial<Filters>) => void
}

export function BookingFilters({ filters, allStatusesLabel, onChange }: BookingFiltersProps) {
  const tables = useTables()
  const visible = tables.data?.filter((table) => !filters.zone || table.zone === filters.zone)
  return (
    <>
      <select
        className="filter"
        aria-label="Zona"
        value={filters.zone}
        // A table of another zone would always give an empty result.
        onChange={(event) => onChange({ zone: event.target.value, table: '' })}
      >
        <option value="">Todas las zonas</option>
        {(Object.keys(ZONE_LABELS) as Zone[]).map((zone) => (
          <option key={zone} value={zone}>
            {ZONE_LABELS[zone]}
          </option>
        ))}
      </select>
      <select
        className="filter"
        aria-label="Mesa"
        value={filters.table}
        onChange={(event) => onChange({ table: event.target.value })}
      >
        <option value="">Todas las mesas</option>
        {visible?.map((table) => (
          <option key={table.id} value={table.id}>
            Mesa {table.code}
          </option>
        ))}
      </select>
      <select
        className="filter"
        aria-label="Estado"
        value={filters.status}
        onChange={(event) => onChange({ status: event.target.value })}
      >
        <option value="">{allStatusesLabel}</option>
        {(Object.keys(STATUS_LABELS) as Status[]).map((status) => (
          <option key={status} value={status}>
            {STATUS_LABELS[status]}
          </option>
        ))}
      </select>
    </>
  )
}
