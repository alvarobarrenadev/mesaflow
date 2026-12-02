/**
 * Same-origin JSON client for the Django API.
 *
 * Session cookie is HttpOnly and handled by the browser. The CSRF token is kept
 * in memory only: fetched from GET /api/auth/csrf/ and refreshed after login.
 */

export type FieldErrors = Record<string, string[]>

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly fields: FieldErrors
  readonly details: Record<string, unknown>

  constructor(
    status: number,
    code: string,
    message: string,
    fields: FieldErrors = {},
    details: Record<string, unknown> = {},
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fields = fields
    this.details = details
  }
}

const NETWORK_ERROR_MESSAGE = 'No se ha podido conectar con el servidor. Inténtalo de nuevo.'
const UNEXPECTED_ERROR_MESSAGE = 'Se ha producido un error inesperado.'
const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

let csrfToken: string | null = null

export function setCsrfToken(token: string | null): void {
  csrfToken = token
}

export function getCsrfToken(): string | null {
  return csrfToken
}

export async function fetchCsrfToken(): Promise<string> {
  const data = await request<{ csrf_token: string }>('GET', '/api/auth/csrf/')
  csrfToken = data.csrf_token
  return csrfToken
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export interface RequestOptions {
  body?: unknown
  headers?: Record<string, string>
  signal?: AbortSignal
}

async function toApiError(response: Response): Promise<ApiError> {
  let payload: unknown = null
  try {
    payload = await response.json()
  } catch {
    // Non-JSON error body (proxy or platform error page).
  }
  if (payload && typeof payload === 'object' && 'code' in payload) {
    const data = payload as {
      code: string
      message?: string
      fields?: FieldErrors
      details?: Record<string, unknown>
    }
    return new ApiError(
      response.status,
      data.code,
      data.message ?? UNEXPECTED_ERROR_MESSAGE,
      data.fields ?? {},
      data.details ?? {},
    )
  }
  return new ApiError(response.status, 'server_error', UNEXPECTED_ERROR_MESSAGE)
}

async function request<T>(method: Method, path: string, options: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json', ...options.headers }
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'
  if (UNSAFE_METHODS.has(method) && csrfToken) headers['X-CSRFToken'] = csrfToken

  let response: Response
  try {
    response = await fetch(path, {
      method,
      headers,
      credentials: 'same-origin',
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError(0, 'network_error', NETWORK_ERROR_MESSAGE)
  }

  if (!response.ok) throw await toApiError(response)
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

/**
 * Perform an API call. Unsafe methods get a CSRF token first; if Django rejects
 * it (rotated or expired cookie) the token is refreshed and the call retried once.
 */
export async function apiFetch<T>(
  method: Method,
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  if (!UNSAFE_METHODS.has(method)) return request<T>(method, path, options)

  if (!csrfToken) await fetchCsrfToken()
  try {
    return await request<T>(method, path, options)
  } catch (error) {
    if (error instanceof ApiError && error.code === 'csrf_failed') {
      await fetchCsrfToken()
      return request<T>(method, path, options)
    }
    throw error
  }
}

export function isApiError(error: unknown, code?: string): error is ApiError {
  return error instanceof ApiError && (code === undefined || error.code === code)
}
