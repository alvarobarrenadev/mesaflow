/** Empty parts mean the current moment, resolved by the server. */
export interface Instant {
  date: string
  time: string
}
export const NOW: Instant = { date: '', time: '' }
