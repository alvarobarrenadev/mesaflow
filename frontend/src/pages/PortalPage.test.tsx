import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { setCsrfToken } from '../api/client'
import { today } from '../bookings/format'
import { mockFetch } from '../test/fetchMock'
import { PortalPage } from './PortalPage'

type Reply = { status: number; body: unknown }

const date = today()
const created = {
  reference: 'RES-PUBLIC',
  date,
  time: '14:00',
  end_time: '15:30',
  guests: 2,
  status: 'CONFIRMED',
}
const failure = (status: number, code: string, fields = {}) => ({
  status,
  body: { code, message: `Error ${code}`, fields, details: {} },
})

function renderPortal(write: (attempt: number) => Reply) {
  let attempts = 0
  const { calls } = mockFetch(({ method, url }) => {
    if (method === 'POST') return write((attempts += 1))
    if (url === '/api/public/restaurant/') {
      return {
        status: 200,
        body: { name: 'Casa Oliva', address: 'Calle Mayor 14', phone: '910', email: 'a@b.example' },
      }
    }
    return {
      status: 200,
      body: {
        date,
        guests: 2,
        duration_minutes: 90,
        day_closed: false,
        slots: [
          { time: '13:00', end_time: '14:30', service: 'LUNCH', available: false, reason: 'PAST' },
          { time: '14:00', end_time: '15:30', service: 'LUNCH', available: true },
          { time: '14:30', end_time: '16:00', service: 'LUNCH', available: true },
        ],
      },
    }
  })
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <PortalPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return { user: userEvent.setup(), posts: () => calls.filter((call) => call.method === 'POST') }
}

async function fillContact(user: UserEvent) {
  await user.click(await screen.findByRole('button', { name: '14:00' }))
  await user.click(screen.getByRole('button', { name: 'Continuar' }))
  await user.type(screen.getByLabelText('Nombre completo'), 'Ana Prueba')
  await user.type(screen.getByLabelText('Correo electrónico'), 'ana@example.invalid')
  await user.type(screen.getByLabelText('Teléfono'), '600000001')
}

describe('public portal', () => {
  beforeEach(() => setCsrfToken('token'))
  afterEach(() => vi.unstubAllGlobals())

  it('limits the party to 6, disables past hours and forgets an outdated selection', async () => {
    const { user } = renderPortal(() => failure(500, 'server_error'))
    expect(await screen.findByRole('button', { name: /13:00/ })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: '14:00' }))
    const add = screen.getByRole('button', { name: 'Añadir un comensal' })
    for (let guests = 2; guests < 6; guests += 1) await user.click(add)
    expect(add).toBeDisabled()
    expect(screen.getByText('6 comensales')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled()
  })

  it('books once on double click and starts again with a new key and empty data', async () => {
    const { user, posts } = renderPortal(() => ({ status: 201, body: created }))
    await fillContact(user)
    await user.dblClick(screen.getByRole('button', { name: 'Confirmar reserva' }))
    expect(await screen.findByText('RES-PUBLIC')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Reserva confirmada' })).toHaveFocus()
    expect(posts()).toHaveLength(1)
    expect(posts()[0].body).toEqual({
      date,
      time: '14:00',
      guests: 2,
      customer_name: 'Ana Prueba',
      customer_email: 'ana@example.invalid',
      customer_phone: '600000001',
      notes: '',
    })

    await user.click(screen.getByRole('button', { name: 'Hacer otra reserva' }))
    await user.click(await screen.findByRole('button', { name: '14:00' }))
    await user.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(screen.getByLabelText('Nombre completo')).toHaveValue('')
    await user.click(screen.getByRole('button', { name: 'Atrás' }))
    await fillContact(user)
    await user.click(screen.getByRole('button', { name: 'Confirmar reserva' }))
    await waitFor(() => expect(posts()).toHaveLength(2))
    expect(posts()[1].headers['Idempotency-Key']).not.toBe(posts()[0].headers['Idempotency-Key'])
  })

  it('returns to the schedule on conflict and keeps the contact data', async () => {
    const { user } = renderPortal(() => failure(409, 'booking_conflict'))
    await fillContact(user)
    await user.click(screen.getByRole('button', { name: 'Confirmar reserva' }))
    expect(await screen.findByText(/Justo acaban de reservar/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled()
    await user.click(await screen.findByRole('button', { name: '14:30' }))
    await user.click(screen.getByRole('button', { name: 'Continuar' }))
    expect(screen.getByLabelText('Nombre completo')).toHaveValue('Ana Prueba')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('keeps the key after an uncertain failure and shows field errors', async () => {
    const { user, posts } = renderPortal((attempt) =>
      attempt === 1
        ? failure(503, 'service_unavailable')
        : attempt === 2
          ? failure(400, 'validation_error', { customer_phone: ['Introduce un teléfono válido.'] })
          : { status: 200, body: { ...created, replayed: true, current_status: 'CANCELLED' } },
    )
    await fillContact(user)
    const submit = () => user.click(screen.getByRole('button', { name: 'Confirmar reserva' }))
    await submit()
    expect(await screen.findByText(/la reserva no se duplicará/)).toBeInTheDocument()
    await submit()
    expect(await screen.findByText('Introduce un teléfono válido.')).toBeInTheDocument()
    expect(posts()[1].headers['Idempotency-Key']).toBe(posts()[0].headers['Idempotency-Key'])
    await submit()
    expect(await screen.findByText('Esta reserva ya no está activa')).toBeInTheDocument()
    expect(screen.queryByText('Reserva confirmada')).not.toBeInTheDocument()
  })
})
