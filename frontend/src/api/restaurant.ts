import type { RestaurantTable, Service } from './bookings'
import { apiFetch } from './client'
import type { Restaurant } from './public'

export interface HoursRow {
  weekday: number
  service: Service
  is_enabled: boolean
  opening_time: string
  closing_time: string
}

export interface Hours {
  days: HoursRow[]
  reservation_duration_minutes: number
  booking_interval_minutes: number
}

export interface Closure {
  id: number
  date: string
  reason: string
}

export interface RestaurantSettings extends Restaurant {
  cuisine: string
  capacity: number
}

export type TableInput = Omit<RestaurantTable, 'id'>
export type ClosureInput = Omit<Closure, 'id'>
export type ContactInput = Pick<Restaurant, 'address' | 'phone' | 'email'>

export const createTable = (body: TableInput) =>
  apiFetch<RestaurantTable>('POST', '/api/tables/', { body })

export const updateTable = (id: number, body: Partial<TableInput>) =>
  apiFetch<RestaurantTable>('PATCH', `/api/tables/${id}/`, { body })

export const getHours = (signal?: AbortSignal) => apiFetch<Hours>('GET', '/api/hours/', { signal })

export const replaceHours = (body: Hours) => apiFetch<Hours>('PUT', '/api/hours/', { body })

export const getClosures = (signal?: AbortSignal) =>
  apiFetch<Closure[]>('GET', '/api/closures/', { signal })

export const createClosure = (body: ClosureInput) =>
  apiFetch<Closure>('POST', '/api/closures/', { body })

export const updateClosure = (id: number, body: ClosureInput) =>
  apiFetch<Closure>('PATCH', `/api/closures/${id}/`, { body })

export const deleteClosure = (id: number) => apiFetch<void>('DELETE', `/api/closures/${id}/`)

export const getSettings = (signal?: AbortSignal) =>
  apiFetch<RestaurantSettings>('GET', '/api/settings/', { signal })

export const updateContact = (body: ContactInput) =>
  apiFetch<RestaurantSettings>('PATCH', '/api/settings/', { body })
