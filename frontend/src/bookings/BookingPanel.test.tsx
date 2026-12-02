import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Booking } from '../api/bookings'
import { setCsrfToken } from '../api/client'
import { mockFetch } from '../test/fetchMock'
import { BookingPanelProvider } from './BookingPanel'
import { addDays, today } from './format'
import { type PanelView, useBookingPanel } from './panelContext'

const date = addDays(today(), 7)
const table = { id: 1, code: 'M01', capacity: 2, zone: 'INTERIOR' as const }
const booking: Booking = {
  id: 5,
  reference: 'RES-TEST',
  customer_name: 'Ana',
  customer_email: 'ana@example.invalid',
  customer_phone: '600000001',
  guests: 2,
  start_at: `${date}T14:00:00+01:00`,
  end_at: `${date}T15:30:00+01:00`,
  table,
  origin: 'MANUAL',
  status: 'CONFIRMED',
  notes: '',
  series: null,
  arrived_at: null,
  completed_at: null,
  created_at: `${date}T10:00:00+01:00`,
  updated_at: `${date}T10:00:00+01:00`,
  version: 3,
  allowed_actions: ['cancel', 'edit', 'reschedule'],
}
const availability = {
  date,
  guests: 2,
  duration_minutes: 90,
  day_closed: false,
  slots: [
    { time: '14:00', end_time: '15:30', service: 'LUNCH', available: true, available_tables: [table] },
    { time: '14:30', end_time: '16:00', service: 'LUNCH', available: false, reason: 'FULL', available_tables: [] },
  ],
}
const failure = (status: number, code: string, message: string) => ({
  status,
  body: { code, message, fields: {}, details: {} },
})

type Write = (attempt: number) => { status: number; body: unknown }

function open(view: PanelView, write: Write = () => ({ status: 200, body: booking })) {
  let attempts = 0
  const { calls } = mockFetch(({ method, url }) => {
    if (method !== 'GET') return write((attempts += 1))
    if (url.startsWith('/api/availability/')) return { status: 200, body: availability }
    return { status: 200, body: booking }
  })
  function Opener() {
    const openPanel = useBookingPanel()
    return <button onClick={() => openPanel(view)}>Abrir</button>
  }
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <BookingPanelProvider>
        <Opener />
      </BookingPanelProvider>
    </QueryClientProvider>,
  )
  return { user: userEvent.setup(), writes: () => calls.filter((call) => call.method !== 'GET') }
}

describe('booking panel', () => {
  beforeEach(() => setCsrfToken('token'))
  afterEach(() => vi.unstubAllGlobals())

  it('keeps the idempotency key when retrying and renews it when data changes', async () => {
    const { user, writes } = open({ mode: 'create', prefill: { date, time: '14:00' } }, (attempt) =>
      attempt < 3 ? failure(503, 'service_unavailable', 'No disponible') : { status: 201, body: booking },
    )
    await user.click(screen.getByText('Abrir'))
    await screen.findByRole('option', { name: '14:00–15:30' })
    expect(screen.getByRole('option', { name: /14:30.*completo/ })).toBeDisabled()
    await user.type(screen.getByLabelText('Nombre'), 'Ana')
    await user.type(screen.getByLabelText('Correo electrónico'), 'ana@example.invalid')
    await user.type(screen.getByLabelText('Teléfono'), '600000001')
    const submit = screen.getByRole('button', { name: 'Crear reserva' })
    await user.click(submit)
    expect(await screen.findByRole('alert')).toHaveTextContent('No disponible')
    await user.click(submit)
    await waitFor(() => expect(writes()).toHaveLength(2))
    await user.type(screen.getByLabelText('Nombre'), ' B')
    await user.click(submit)
    expect(await screen.findByText('Reserva RES-TEST creada.')).toBeInTheDocument()

    const keys = writes().map((call) => call.headers['Idempotency-Key'])
    expect(keys[0]).toBe(keys[1])
    expect(keys[2]).not.toBe(keys[0])
    expect(writes()[0].body).toMatchObject({ date, time: '14:00', guests: 2, table_id: null })
  })

  it('previews a weekly series and blocks it until every date is available', async () => {
    let valid = false
    const { user, writes } = open({ mode: 'create', prefill: { date, time: '14:00' } }, () => {
      const last = writes().at(-1)
      if (last?.url === '/api/bookings/recurring/') {
        return {
          status: 201,
          body: { series_reference: 'SER-TEST', bookings: [booking, { ...booking, id: 6, reference: 'RES-2' }] },
        }
      }
      return {
        status: 200,
        body: {
          valid,
          occurrences: [
            { date, time: '14:00', available: true, table },
            valid
              ? { date: addDays(date, 7), time: '14:00', available: true, table }
              : { date: addDays(date, 7), time: '14:00', available: false, reason: 'CLOSED' },
          ],
        },
      }
    })
    await user.click(screen.getByText('Abrir'))
    await screen.findByRole('option', { name: '14:00–15:30' })
    await user.type(screen.getByLabelText('Nombre'), 'Ana')
    await user.type(screen.getByLabelText('Correo electrónico'), 'ana@example.invalid')
    await user.type(screen.getByLabelText('Teléfono'), '600000001')
    await user.click(screen.getByLabelText('Reserva recurrente (semanal)'))
    expect(await screen.findByText('No disponible: cerrado')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Confirmar serie' })).toBeDisabled()
    expect(writes()[0].body).toEqual({ date, time: '14:00', guests: 2, table_id: null, occurrence_count: 4 })

    valid = true
    await user.selectOptions(screen.getByLabelText('Número de reservas'), '2')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Confirmar serie' })).toBeEnabled())
    await user.click(screen.getByRole('button', { name: 'Confirmar serie' }))
    expect(await screen.findByText('Serie SER-TEST creada: RES-TEST, RES-2.')).toBeInTheDocument()
    const created = writes().filter((call) => call.url === '/api/bookings/recurring/')
    expect(created).toHaveLength(1)
    expect(created[0].body).toMatchObject({ occurrence_count: 2, customer_name: 'Ana' })
  })

  it('sends only changed fields with the version and offers reload when stale', async () => {
    const { user, writes } = open({ mode: 'edit', id: 5 }, () =>
      failure(409, 'stale_version', 'La reserva ha cambiado.'),
    )
    await user.click(screen.getByText('Abrir'))
    await user.type(await screen.findByLabelText('Observaciones (opcional)'), 'Trona')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    await user.click(await screen.findByRole('button', { name: 'Recargar reserva' }))
    expect(writes()[0].body).toEqual({ notes: 'Trona', version: 3 })
    expect(await screen.findByRole('heading', { name: 'Detalle de la reserva' })).toBeInTheDocument()
  })

  it('asks for confirmation before cancelling', async () => {
    const { user, writes } = open({ mode: 'detail', id: 5 })
    await user.click(screen.getByText('Abrir'))
    await user.click(await screen.findByRole('button', { name: 'Cancelar reserva' }))
    expect(writes()).toHaveLength(0)
    await user.click(screen.getByRole('button', { name: 'Sí, continuar' }))
    await waitFor(() => expect(writes()[0]).toMatchObject({ url: '/api/bookings/5/cancel/', body: { version: 3 } }))
    expect(screen.queryByRole('button', { name: 'Registrar llegada' })).not.toBeInTheDocument()
  })

  it('warns before discarding unsaved changes', async () => {
    const { user } = open({ mode: 'create', prefill: {} })
    await user.click(screen.getByText('Abrir'))
    await user.type(screen.getByLabelText('Nombre'), 'A')
    await user.click(screen.getByRole('button', { name: 'Cerrar panel' }))
    await user.click(screen.getByRole('button', { name: 'Seguir editando' }))
    expect(screen.getByLabelText('Nombre')).toHaveValue('A')
    await user.click(screen.getByRole('button', { name: 'Cerrar panel' }))
    await user.click(screen.getByRole('button', { name: 'Descartar' }))
    expect(screen.queryByRole('heading', { name: 'Nueva reserva' })).not.toBeInTheDocument()
  })
})
