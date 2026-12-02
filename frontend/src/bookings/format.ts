import type { Service, Status, UnavailableReason, Zone } from '../api/bookings'

export const TIME_ZONE = 'Europe/Madrid'

export const STATUS_LABELS: Record<Status, string> = {
  PENDING: 'Pendiente',
  CONFIRMED: 'Confirmada',
  IN_PROGRESS: 'En curso',
  COMPLETED: 'Completada',
  CANCELLED: 'Cancelada',
  NO_SHOW: 'No asistió',
}

export const ZONE_LABELS: Record<Zone, string> = { INTERIOR: 'Interior', TERRACE: 'Terraza' }
export const SERVICE_LABELS: Record<Service, string> = { LUNCH: 'Comida', DINNER: 'Cena' }
export const REASON_LABELS: Record<UnavailableReason, string> = {
  CLOSED: 'cerrado',
  NO_CAPACITY: 'sin mesa para esos comensales',
  PAST: 'ya ha pasado',
  FULL: 'completo',
}
export const ORIGIN_LABELS = { ONLINE: 'Online', MANUAL: 'Manual' }

/** The API sends timestamps with the restaurant offset, so the civil parts are literal. */
export const datePart = (iso: string) => iso.slice(0, 10)
export const timePart = (iso: string) => iso.slice(11, 16)

export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format()

export function addDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`)
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}

export function formatDate(date: string, month: 'short' | 'long' = 'short'): string {
  return new Intl.DateTimeFormat('es-ES', {
    timeZone: 'UTC',
    weekday: month,
    day: 'numeric',
    month,
    year: 'numeric',
  }).format(new Date(`${date}T00:00:00Z`))
}

export const guestsLabel = (guests: number) =>
  guests === 1 ? '1 comensal' : `${guests} comensales`
