import { createContext, useContext } from 'react'

export interface Prefill {
  date?: string
  time?: string
  tableId?: number
}

export type PanelView =
  | { mode: 'create'; prefill: Prefill }
  | { mode: 'detail'; id: number; confirmCancel?: boolean }
  | { mode: 'edit'; id: number }

export const BookingPanelContext = createContext<(view: PanelView) => void>(() => {})

/** Opens the booking side panel from any private page. */
export const useBookingPanel = () => useContext(BookingPanelContext)
