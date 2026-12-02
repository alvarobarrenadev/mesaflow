// Temporary spec-001 page: verifies same-origin session, CSRF and a PostgreSQL write.
// Removed in spec 002 together with the backend spike app.
import { useState, type FormEvent } from 'react'

type ApiResult = { status: number; body: unknown }

let csrfToken = ''

async function api(path: string, init: RequestInit = {}): Promise<ApiResult> {
  const headers = new Headers(init.headers)
  headers.set('Accept', 'application/json')
  if (init.body) headers.set('Content-Type', 'application/json')
  if (init.method && init.method !== 'GET') headers.set('X-CSRFToken', csrfToken)
  const response = await fetch(path, { ...init, headers, credentials: 'same-origin' })
  const text = await response.text()
  return { status: response.status, body: text ? JSON.parse(text) : null }
}

async function refreshCsrf() {
  const result = await api('/api/auth/csrf/')
  csrfToken = (result.body as { csrf_token: string }).csrf_token
  return result
}

export function SpikePage() {
  const [log, setLog] = useState<string[]>([])
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')

  const record = (label: string, result: ApiResult) =>
    setLog((lines) => [`${label} → ${result.status} ${JSON.stringify(result.body)}`, ...lines])

  const run = (label: string, action: () => Promise<ApiResult>) => async () => {
    try {
      record(label, await action())
    } catch (error) {
      setLog((lines) => [`${label} → error ${String(error)}`, ...lines])
    }
  }

  const login = async (event: FormEvent) => {
    event.preventDefault()
    await refreshCsrf()
    const result = await api('/api/auth/login/', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    })
    setPassword('')
    if (result.status === 200) await refreshCsrf()
    record('POST /api/auth/login/', result)
  }

  const writeNote = () => {
    const start = new Date(Date.now() + 24 * 3600 * 1000)
    start.setSeconds(0, 0)
    const end = new Date(start.getTime() + 90 * 60 * 1000)
    return api('/api/spike/notes/', {
      method: 'POST',
      body: JSON.stringify({
        resource: 'M01',
        text: 'Spike',
        start_at: start.toISOString(),
        end_at: end.toISOString(),
      }),
    })
  }

  const postWithoutCsrf = () =>
    fetch('/api/spike/notes/', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    }).then(async (r) => ({ status: r.status, body: await r.json() }))

  return (
    <main className="spike">
      <h1>MesaFlow · prueba técnica de despliegue</h1>
      <p>
        Ruta actual: <code>{window.location.pathname}</code>. Página temporal de la spec 001; usa solo
        datos ficticios.
      </p>
      <form onSubmit={login} className="spike__form">
        <label>
          Usuario
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
        </label>
        <label>
          Contraseña
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
          />
        </label>
        <button type="submit">Iniciar sesión</button>
      </form>
      <div className="spike__actions">
        <button type="button" onClick={run('GET /api/health/', () => api('/api/health/'))}>Health</button>
        <button type="button" onClick={run('GET /api/auth/me/', () => api('/api/auth/me/'))}>Me</button>
        <button type="button" onClick={run('POST nota', writeNote)}>Escribir nota</button>
        <button type="button" onClick={run('GET notas', () => api('/api/spike/notes/'))}>Leer notas</button>
        <button type="button" onClick={run('POST sin CSRF', postWithoutCsrf)}>POST sin CSRF</button>
        <button
          type="button"
          onClick={run('POST /api/auth/logout/', async () => {
            const result = await api('/api/auth/logout/', { method: 'POST' })
            await refreshCsrf()
            return result
          })}
        >
          Cerrar sesión
        </button>
      </div>
      <ol className="spike__log" aria-live="polite">
        {log.map((line, index) => (
          <li key={log.length - index}>{line}</li>
        ))}
      </ol>
    </main>
  )
}
