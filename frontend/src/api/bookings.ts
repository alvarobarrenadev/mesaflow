import { apiFetch } from './client'

export type Status =
  | 'PENDING'
  | 'CONFIRMED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'NO_SHOW'
export type Zone = 'INTERIOR' | 'TERRACE'
export type Service = 'LUNCH' | 'DINNER'
export type Transition = 'confirm' | 'arrive' | 'complete' | 'cancel' | 'no_show'

export interface TableSummary {
  id: number
  code: string
  capacity: number
  zone: Zone
}

export interface BookingEvent {
  id: number
  reference: string
  customer_name: string
  guests: number
  table: TableSummary
  status: Status
  start_at: string
  end_at: string
}

export interface Booking extends BookingEvent {
  customer_email: string
  customer_phone: string
  origin: 'ONLINE' | 'MANUAL'
  notes: string
  series: { id: number; reference: string; occurrence_index: number } | null
  arrived_at: string | null
  completed_at: string | null
  created_at: string
  updated_at: string
  version: number
  allowed_actions: (Transition | 'edit' | 'reschedule')[]
}

export interface Page<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

export interface Slot {
  time: string
  end_time: string
  service: Service
  available: boolean
  reason?: 'CLOSED' | 'NO_CAPACITY' | 'PAST' | 'FULL'
  available_tables: TableSummary[]
}

export interface Availability {
  date: string
  guests: number
  duration_minutes: number
  day_closed: boolean
  slots: Slot[]
}

export interface ClosedPeriod {
  start_at: string
  end_at: string
  full_day: boolean
}

export interface BookingInput {
  date: string
  time: string
  guests: number
  table_id: number | null
  customer_name: string
  customer_email: string
  customer_phone: string
  notes: string
  status: 'PENDING' | 'CONFIRMED'
}

export type BookingChanges = Partial<Omit<BookingInput, 'status'>> & { version: number }

export type Params = Record<string, string | number | undefined>

/** Builds a query string, leaving out empty filters. */
export function withParams(path: string, params: Params): string {
  const query = new URLSearchParams()
  for (const [name, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') query.set(name, String(value))
  }
  const text = query.toString()
  return text ? `${path}?${text}` : path
}

export const getBookings = (params: Params, signal?: AbortSignal) =>
  apiFetch<Page<Booking>>('GET', withParams('/api/bookings/', params), { signal })

export const getBooking = (id: number, signal?: AbortSignal) =>
  apiFetch<Booking>('GET', `/api/bookings/${id}/`, { signal })

export const getCalendar = (params: Params, signal?: AbortSignal) =>
  apiFetch<{ events: BookingEvent[]; closed_periods: ClosedPeriod[] }>(
    'GET',
    withParams('/api/bookings/calendar/', params),
    { signal },
  )

export const getAvailability = (params: Params, signal?: AbortSignal) =>
  apiFetch<Availability>('GET', withParams('/api/availability/', params), { signal })

export const getTables = (signal?: AbortSignal) =>
  apiFetch<(TableSummary & { is_active: boolean })[]>('GET', '/api/tables/', { signal })

/** A replayed creation returns only the minimal original result, without id. */
export const createBooking = (body: BookingInput, idempotencyKey: string) =>
  apiFetch<Booking | { reference: string; replayed: true; current_status: Status }>(
    'POST',
    '/api/bookings/',
    { body, headers: { 'Idempotency-Key': idempotencyKey } },
  )

export const updateBooking = (id: number, body: BookingChanges) =>
  apiFetch<Booking>('PATCH', `/api/bookings/${id}/`, { body })

export const transitionBooking = (id: number, action: Transition, version: number) =>
  apiFetch<Booking>('POST', `/api/bookings/${id}/${action.replace('_', '-')}/`, {
    body: { version },
  })
