import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RouterProvider, createMemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { User } from './api/auth'
import { setCsrfToken } from './api/client'
import { routes } from './router'
import { type MockCall, mockFetch, notAuthenticated } from './test/fetchMock'

const staff: User = {
  id: 1,
  username: 'elena',
  first_name: 'Elena',
  last_name: 'Marín',
  email: 'elena@example.com',
  role: 'staff',
}

function renderApp(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { router, queryClient }
}

/** Fake backend with a server-side session flag. */
function fakeBackend(options: { loggedIn?: boolean; meError?: object } = {}) {
  let session = options.loggedIn ?? false
  return mockFetch((call: MockCall) => {
    switch (`${call.method} ${call.url}`) {
      case 'GET /api/auth/csrf/':
        return { status: 200, body: { csrf_token: 'csrf-a' } }
      case 'GET /api/auth/me/':
        if (options.meError) return { status: 403, body: options.meError }
        return session ? { status: 200, body: staff } : notAuthenticated
      case 'POST /api/auth/login/': {
        const body = call.body as { username: string; password: string }
        if (body.username === 'elena' && body.password === 'correcta') {
          session = true
          return { status: 200, body: { user: staff, csrf_token: 'csrf-b' } }
        }
        return {
          status: 401,
          body: {
            code: 'not_authenticated',
            message: 'Usuario o contraseña incorrectos.',
            fields: {},
            details: {},
          },
        }
      }
      case 'POST /api/auth/logout/':
        session = false
        return { status: 204 }
      default:
        return undefined
    }
  })
}

describe('authentication flow', () => {
  beforeEach(() => setCsrfToken(null))
  afterEach(() => vi.unstubAllGlobals())

  it('redirects anonymous users from private routes to /login', async () => {
    fakeBackend()
    const { router } = renderApp('/panel')

    expect(await screen.findByRole('heading', { name: 'Acceder al panel' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/login')
  })

  it('redirects / to /login until the public portal exists', async () => {
    fakeBackend()
    const { router } = renderApp('/')
    await screen.findByRole('heading', { name: 'Acceder al panel' })
    expect(router.state.location.pathname).toBe('/login')
  })

  it('shows a generic error for wrong credentials', async () => {
    fakeBackend()
    renderApp('/login')
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('Usuario'), 'elena')
    await user.type(screen.getByLabelText('Contraseña'), 'mala')
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Usuario o contraseña incorrectos.')
  })

  it('toggles password visibility', async () => {
    fakeBackend()
    renderApp('/login')
    const user = userEvent.setup()
    const password = await screen.findByLabelText('Contraseña')

    expect(password).toHaveAttribute('type', 'password')
    await user.click(screen.getByRole('button', { name: 'Mostrar contraseña' }))
    expect(password).toHaveAttribute('type', 'text')
  })

  it('logs in with CSRF, returns to the requested route and logs out', async () => {
    const { calls } = fakeBackend()
    const { router, queryClient } = renderApp('/panel')
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText('Usuario'), 'elena')
    await user.type(screen.getByLabelText('Contraseña'), 'correcta')
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }))

    expect(await screen.findByRole('heading', { name: 'Hola, Elena Marín' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/panel')
    expect(screen.getByText('Personal de sala')).toBeInTheDocument()
    const loginCall = calls.find((c) => c.url === '/api/auth/login/')
    expect(loginCall?.headers['X-CSRFToken']).toBe('csrf-a')

    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }))

    await screen.findByRole('heading', { name: 'Acceder al panel' })
    expect(router.state.location.pathname).toBe('/login')
    const logoutCall = calls.find((c) => c.url === '/api/auth/logout/')
    expect(logoutCall?.headers['X-CSRFToken']).toBe('csrf-b')
    await waitFor(() => expect(queryClient.getQueryData(['auth', 'me'])).toBeUndefined())
  })

  it('keeps the session on reload when /me succeeds', async () => {
    fakeBackend({ loggedIn: true })
    renderApp('/panel')
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
  })

  it('sends an authenticated user away from /login', async () => {
    fakeBackend({ loggedIn: true })
    const { router } = renderApp('/login')
    await screen.findByRole('heading', { name: 'Dashboard' })
    expect(router.state.location.pathname).toBe('/panel')
  })

  it('shows a forbidden page when the account has no restaurant role', async () => {
    fakeBackend({
      meError: { code: 'permission_denied', message: 'Sin permiso.', fields: {}, details: {} },
    })
    renderApp('/panel')
    expect(await screen.findByText('Sin acceso al panel')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Dashboard' })).not.toBeInTheDocument()
  })

  it('renders a 404 inside the panel for unknown private routes', async () => {
    fakeBackend({ loggedIn: true })
    renderApp('/panel/no-existe')
    expect(await screen.findByText('Página no encontrada', { selector: 'p' })).toBeInTheDocument()
  })
})
