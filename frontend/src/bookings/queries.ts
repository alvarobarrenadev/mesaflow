import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'

import { type SeriesPreviewInput, getBooking, getTables, previewSeries } from '../api/bookings'

export function useTables() {
  return useQuery({ queryKey: ['tables'], queryFn: ({ signal }) => getTables(signal) })
}

export function useBooking(id: number) {
  return useQuery({
    queryKey: ['bookings', 'detail', id],
    queryFn: ({ signal }) => getBooking(id, signal),
  })
}

/** Null leaves the query idle. The result is informative: creation checks again. */
export function useSeriesPreview(input: SeriesPreviewInput | null) {
  return useQuery({
    queryKey: ['availability', 'series', input],
    queryFn: ({ signal }) => previewSeries(input!, signal),
    enabled: input !== null,
    retry: false,
    staleTime: 0,
  })
}

/** A booking change affects lists, calendar, availability, floor plan and dashboard. */
export function useRefreshRestaurantData() {
  const queryClient = useQueryClient()
  return useCallback(
    () => queryClient.invalidateQueries({ predicate: (query) => query.queryKey[0] !== 'auth' }),
    [queryClient],
  )
}
