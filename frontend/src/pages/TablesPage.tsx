import { useMutation } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'

import type { RestaurantTable, Zone } from '../api/bookings'
import { isApiError } from '../api/client'
import { type TableInput, createTable, updateTable } from '../api/restaurant'
import { useMe } from '../auth/useMe'
import { ZONE_LABELS } from '../bookings/format'
import { useRefreshRestaurantData, useTables } from '../bookings/queries'
import { AdminError } from '../components/AdminError'
import { Field } from '../components/Field'
import { FormDialog } from '../components/FormDialog'
import { ConfirmDialog } from '../components/Modal'
import { PageStatus } from '../components/PageStatus'

const ZONES: Zone[] = ['INTERIOR', 'TERRACE']
const CAPACITIES = [2, 4, 6]
const NEW_TABLE: TableInput = { code: '', capacity: 2, zone: 'INTERIOR', is_active: true }

export function TablesPage() {
  const isAdmin = useMe().data?.role === 'admin'
  const refresh = useRefreshRestaurantData()
  const tables = useTables()
  const [zone, setZone] = useState<Zone | ''>('')
  const [editing, setEditing] = useState<RestaurantTable | 'new' | null>(null)
  const [deactivating, setDeactivating] = useState<RestaurantTable | null>(null)
  const toggle = useMutation({
    mutationFn: (table: RestaurantTable) => updateTable(table.id, { is_active: !table.is_active }),
    onSettled: () => {
      setDeactivating(null)
      return refresh()
    },
  })
  const rows = (tables.data ?? []).filter((table) => !zone || table.zone === zone)
  const active = (tables.data ?? []).filter((table) => table.is_active)

  if (tables.isPending) return <PageStatus inline loading title="Cargando mesas…" />
  if (tables.isError) {
    return (
      <PageStatus
        inline
        title="No se han podido cargar las mesas"
        text={tables.error.message}
        onRetry={() => void tables.refetch()}
      />
    )
  }
  return (
    <>
      <div className="toolbar">
        <div className="toolbar__group" role="group" aria-label="Zona">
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
        <span className="admin__muted">
          {active.length} mesas activas · {active.reduce((sum, table) => sum + table.capacity, 0)}{' '}
          plazas
        </span>
        {isAdmin && (
          <button
            type="button"
            className="btn btn--secondary admin__end"
            onClick={() => setEditing('new')}
          >
            <Plus size={16} aria-hidden="true" />
            Nueva mesa
          </button>
        )}
      </div>
      <AdminError error={toggle.error} />
      <section className="card" aria-label="Mesas">
        {rows.length === 0 && <PageStatus inline title="No hay mesas en esta zona" />}
        {rows.length > 0 && (
          <div className="table-scroll">
            <table className="data-table data-table--compact">
              <thead>
                <tr>
                  <th scope="col">Mesa</th>
                  <th scope="col">Capacidad</th>
                  <th scope="col">Zona</th>
                  <th scope="col">Estado</th>
                  {isAdmin && <th scope="col">Acciones</th>}
                </tr>
              </thead>
              <tbody>
                {rows.map((table) => (
                  <tr key={table.id}>
                    <td className="data-table__reference">{table.code}</td>
                    <td>{table.capacity} personas</td>
                    <td>{ZONE_LABELS[table.zone]}</td>
                    <td>
                      <span className={`badge badge--${table.is_active ? 'confirmed' : 'completed'}`}>
                        {table.is_active ? 'Activa' : 'Desactivada'}
                      </span>
                    </td>
                    {isAdmin && (
                      <td>
                        <div className="data-table__actions">
                          <button
                            type="button"
                            className="btn btn--secondary"
                            aria-label={`Editar ${table.code}`}
                            onClick={() => setEditing(table)}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className="btn btn--secondary"
                            aria-label={`${table.is_active ? 'Desactivar' : 'Activar'} ${table.code}`}
                            disabled={toggle.isPending}
                            onClick={() =>
                              table.is_active ? setDeactivating(table) : toggle.mutate(table)
                            }
                          >
                            {table.is_active ? 'Desactivar' : 'Activar'}
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {editing && (
        <TableForm
          table={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            toggle.reset()
            void refresh()
          }}
        />
      )}
      {deactivating && (
        <ConfirmDialog
          title={`¿Desactivar la mesa ${deactivating.code}?`}
          text="Dejará de ofrecerse para nuevas reservas. Su historial se conserva y podrás activarla de nuevo."
          confirmLabel={toggle.isPending ? 'Guardando…' : 'Desactivar'}
          busy={toggle.isPending}
          onConfirm={() => toggle.mutate(deactivating)}
          onDismiss={() => setDeactivating(null)}
        />
      )}
    </>
  )
}

interface TableFormProps {
  table: RestaurantTable | null
  onClose: () => void
  onSaved: () => void
}

function TableForm({ table, onClose, onSaved }: TableFormProps) {
  const [values, setValues] = useState<TableInput>(() =>
    table
      ? { code: table.code, capacity: table.capacity, zone: table.zone, is_active: table.is_active }
      : NEW_TABLE,
  )
  const mutation = useMutation({
    mutationFn: () => (table ? updateTable(table.id, values) : createTable(values)),
    onSuccess: onSaved,
  })
  const errors = isApiError(mutation.error) ? mutation.error.fields : {}
  return (
    <FormDialog
      title={table ? `Editar mesa ${table.code}` : 'Nueva mesa'}
      error={mutation.error}
      busy={mutation.isPending}
      onSubmit={() => mutation.mutate()}
      onClose={onClose}
    >
      <Field label="Código" errors={errors.code}>
        {(props) => (
          <input
            {...props}
            className="field__input"
            required
            maxLength={12}
            placeholder="M13"
            value={values.code}
            onChange={(event) => setValues({ ...values, code: event.target.value })}
          />
        )}
      </Field>
      <Field label="Capacidad" errors={errors.capacity}>
        {(props) => (
          <select
            {...props}
            className="field__input"
            value={values.capacity}
            onChange={(event) => setValues({ ...values, capacity: Number(event.target.value) })}
          >
            {CAPACITIES.map((capacity) => (
              <option key={capacity} value={capacity}>
                {capacity} personas
              </option>
            ))}
          </select>
        )}
      </Field>
      <Field label="Zona" errors={errors.zone}>
        {(props) => (
          <select
            {...props}
            className="field__input"
            value={values.zone}
            onChange={(event) => setValues({ ...values, zone: event.target.value as Zone })}
          >
            {ZONES.map((zone) => (
              <option key={zone} value={zone}>
                {ZONE_LABELS[zone]}
              </option>
            ))}
          </select>
        )}
      </Field>
    </FormDialog>
  )
}
