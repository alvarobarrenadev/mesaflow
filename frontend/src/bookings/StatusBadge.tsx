import type { Status } from '../api/bookings'
import { STATUS_LABELS } from './format'

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`badge badge--${status.toLowerCase()}`}>{STATUS_LABELS[status]}</span>
}
