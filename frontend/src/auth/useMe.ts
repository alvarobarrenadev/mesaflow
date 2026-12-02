import { useQuery } from '@tanstack/react-query'

import { getMe } from '../api/auth'

export const ME_QUERY_KEY = ['auth', 'me'] as const

export function useMe() {
  return useQuery({
    queryKey: ME_QUERY_KEY,
    queryFn: ({ signal }) => getMe(signal),
    retry: false,
    staleTime: 5 * 60 * 1000,
  })
}
