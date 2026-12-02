import { vi } from 'vitest'

export interface MockCall {
  method: string
  url: string
  headers: Record<string, string>
  body: unknown
}

type Reply = { status: number; body?: unknown }
type Handler = (call: MockCall) => Reply | undefined

/** Minimal fetch stub: handlers receive each call and return status + JSON body. */
export function mockFetch(handler: Handler) {
  const calls: MockCall[] = []
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const call: MockCall = {
      method: init.method ?? 'GET',
      url: String(input),
      headers: (init.headers as Record<string, string>) ?? {},
      body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined,
    }
    calls.push(call)
    const reply = handler(call)
    if (!reply) throw new Error(`Unexpected request ${call.method} ${call.url}`)
    const body = reply.body === undefined ? null : JSON.stringify(reply.body)
    return new Response(body, {
      status: reply.status,
      headers: body ? { 'Content-Type': 'application/json' } : {},
    })
  })
  vi.stubGlobal('fetch', fetchMock)
  return { calls, fetchMock }
}

export const notAuthenticated = {
  status: 403,
  body: { code: 'not_authenticated', message: 'No autenticado.', fields: {}, details: {} },
}
