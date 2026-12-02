import { type Availability, type Slot, type Status, withParams } from './bookings'
import { apiFetch } from './client'

export interface Restaurant {
  name: string
  address: string
  phone: string
  email: string
}

export type PublicSlot = Omit<Slot, 'available_tables'>
export type PublicAvailability = Omit<Availability, 'slots'> & { slots: PublicSlot[] }

export interface PublicBookingInput {
  date: string
  time: string
  guests: number
  customer_name: string
  customer_email: string
  customer_phone: string
  notes: string
}

export interface PublicBookingResult {
  reference: string
  date: string
  time: string
  end_time: string
  guests: number
  status: Status
  replayed?: true
  current_status?: Status
}

export const getRestaurant = (signal?: AbortSignal) =>
  apiFetch<Restaurant>('GET', '/api/public/restaurant/', { signal })

export const getPublicAvailability = (date: string, guests: number, signal?: AbortSignal) =>
  apiFetch<PublicAvailability>('GET', withParams('/api/public/availability/', { date, guests }), {
    signal,
  })

export const createPublicBooking = (body: PublicBookingInput, idempotencyKey: string) =>
  apiFetch<PublicBookingResult>('POST', '/api/public/bookings/', {
    body,
    headers: { 'Idempotency-Key': idempotencyKey },
  })
