import { useCallback, useRef } from 'react'

/** Same data keeps the key, so retries and double clicks never duplicate a booking. */
export function useIdempotencyKey() {
  const attempt = useRef({ payload: '', key: '' })
  return useCallback((data: unknown): string => {
    const payload = JSON.stringify(data)
    if (attempt.current.payload !== payload) {
      attempt.current = { payload, key: crypto.randomUUID() }
    }
    return attempt.current.key
  }, [])
}
