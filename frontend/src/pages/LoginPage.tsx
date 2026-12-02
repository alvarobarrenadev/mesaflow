import { useMutation, useQueryClient } from '@tanstack/react-query'
import { AlertCircle, Eye, EyeOff } from 'lucide-react'
import { type FormEvent, useEffect, useState } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'

import { login } from '../api/auth'
import { isApiError } from '../api/client'
import { ME_QUERY_KEY, useMe } from '../auth/useMe'
import { Logo } from '../components/Logo'
import { PageStatus } from '../components/PageStatus'

const GENERIC_ERROR = 'Usuario o contraseña incorrectos.'

function redirectTarget(state: unknown): string {
  const from = (state as { from?: { pathname?: string; search?: string } } | null)?.from
  if (from?.pathname?.startsWith('/panel')) return `${from.pathname}${from.search ?? ''}`
  return '/panel'
}

export function LoginPage() {
  const me = useMe()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const location = useLocation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  useEffect(() => {
    document.title = 'Acceder · MesaFlow'
  }, [])

  const mutation = useMutation({
    mutationFn: login,
    onSuccess: (user) => {
      queryClient.setQueryData(ME_QUERY_KEY, user)
      navigate(redirectTarget(location.state), { replace: true })
    },
  })

  if (me.isPending) return <PageStatus loading title="Cargando sesión…" />
  if (me.data && !mutation.isPending) return <Navigate to={redirectTarget(location.state)} replace />

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (mutation.isPending) return
    mutation.mutate({ username: username.trim(), password })
  }

  let errorMessage: string | null = null
  if (mutation.isError) {
    const error = mutation.error
    errorMessage =
      isApiError(error) && (error.code === 'not_authenticated' || error.code === 'validation_error')
        ? GENERIC_ERROR
        : error.message
  }

  return (
    <div className="login">
      <div className="login__wrapper">
        <Logo className="login__logo" />
        <div className="login__card">
          <h1 className="login__title">Acceder al panel</h1>
          <p className="login__subtitle">Gestión de reservas | Casa Oliva</p>

          {errorMessage && (
            <div className="alert alert--error login__alert" role="alert">
              <AlertCircle size={16} aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={onSubmit} noValidate>
            <div className="field">
              <label className="field__label" htmlFor="login-username">
                Usuario
              </label>
              <input
                id="login-username"
                className="field__input"
                name="username"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
                value={username}
                onChange={(event) => setUsername(event.target.value)}
              />
            </div>
            <div className="field">
              <label className="field__label" htmlFor="login-password">
                Contraseña
              </label>
              <div className="field__control">
                <input
                  id="login-password"
                  className="field__input field__input--with-action"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
                <button
                  type="button"
                  className="icon-btn field__action"
                  onClick={() => setShowPassword((value) => !value)}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  aria-pressed={showPassword}
                >
                  {showPassword ? (
                    <EyeOff size={18} aria-hidden="true" />
                  ) : (
                    <Eye size={18} aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
            <button
              type="submit"
              className="btn btn--primary btn--block login__submit"
              disabled={mutation.isPending || !username.trim() || !password}
            >
              {mutation.isPending ? 'Accediendo…' : 'Iniciar sesión'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
