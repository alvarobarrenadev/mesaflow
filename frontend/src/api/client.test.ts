import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { mockFetch } from '../test/fetchMock'
import { ApiError, apiFetch, getCsrfToken, setCsrfToken } from './client'

describe('apiFetch', () => {
  beforeEach(() => setCsrfToken(null))
  afterEach(() => vi.unstubAllGlobals())

  it('sends GET requests without a CSRF header and same-origin credentials', async () => {
    const { calls, fetchMock } = mockFetch(() => ({ status: 200, body: { ok: true } }))

    await expect(apiFetch('GET', '/api/auth/me/')).resolves.toEqual({ ok: true })

    expect(calls).toHaveLength(1)
    expect(calls[0].headers['X-CSRFToken']).toBeUndefined()
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ credentials: 'same-origin' })
  })

  it('fetches the CSRF token once and sends it on unsafe methods', async () => {
    const { calls } = mockFetch(({ url }) =>
      url === '/api/auth/csrf/'
        ? { status: 200, body: { csrf_token: 'token-1' } }
        : { status: 204 },
    )

    await apiFetch('POST', '/api/auth/logout/')
    await apiFetch('POST', '/api/auth/logout/')

    expect(calls.map((c) => c.url)).toEqual([
      '/api/auth/csrf/',
      '/api/auth/logout/',
      '/api/auth/logout/',
    ])
    expect(calls[1].headers['X-CSRFToken']).toBe('token-1')
    expect(calls[2].headers['X-CSRFToken']).toBe('token-1')
  })

  it('refreshes the token and retries once when Django rejects CSRF', async () => {
    setCsrfToken('stale')
    let attempts = 0
    const { calls } = mockFetch(({ url }) => {
      if (url === '/api/auth/csrf/') return { status: 200, body: { csrf_token: 'fresh' } }
      attempts += 1
      return attempts === 1
        ? { status: 403, body: { code: 'csrf_failed', message: 'CSRF', fields: {}, details: {} } }
        : { status: 200, body: { saved: true } }
    })

    await expect(apiFetch('POST', '/api/thing/', { body: { a: 1 } })).resolves.toEqual({
      saved: true,
    })
    expect(calls.map((c) => c.headers['X-CSRFToken'] ?? null)).toEqual(['stale', null, 'fresh'])
    expect(getCsrfToken()).toBe('fresh')
  })

  it('does not retry more than once on repeated CSRF failures', async () => {
    setCsrfToken('stale')
    const { calls } = mockFetch(({ url }) =>
      url === '/api/auth/csrf/'
        ? { status: 200, body: { csrf_token: 'fresh' } }
        : { status: 403, body: { code: 'csrf_failed', message: 'CSRF', fields: {}, details: {} } },
    )

    await expect(apiFetch('POST', '/api/thing/')).rejects.toMatchObject({ code: 'csrf_failed' })
    expect(calls.filter((c) => c.url === '/api/thing/')).toHaveLength(2)
  })

  it('normalizes API errors with code, message and fields', async () => {
    setCsrfToken('t')
    mockFetch(() => ({
      status: 400,
      body: {
        code: 'validation_error',
        message: 'Revisa los datos.',
        fields: { username: ['Obligatorio.'] },
        details: {},
      },
    }))

    const error = await apiFetch('POST', '/api/auth/login/', { body: {} }).catch((e) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      status: 400,
      code: 'validation_error',
      message: 'Revisa los datos.',
      fields: { username: ['Obligatorio.'] },
    })
  })

  it('maps non-JSON failures and network errors to stable codes', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('<html>502</html>', { status: 502 })))
    await expect(apiFetch('GET', '/api/health/')).rejects.toMatchObject({
      status: 502,
      code: 'server_error',
    })

    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))))
    await expect(apiFetch('GET', '/api/health/')).rejects.toMatchObject({
      status: 0,
      code: 'network_error',
    })
  })
})
