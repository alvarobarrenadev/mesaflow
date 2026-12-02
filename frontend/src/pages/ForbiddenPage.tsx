import { PageStatus } from '../components/PageStatus'
import { useLogout } from '../auth/useLogout'

/** Authenticated user without a restaurant role (or role removed mid-session). */
export function ForbiddenPage() {
  const logout = useLogout()
  return (
    <PageStatus
      title="Sin acceso al panel"
      text="Tu cuenta no tiene permisos para usar el panel de Casa Oliva. Contacta con la administración del restaurante."
      actions={
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => logout.mutate()}
          disabled={logout.isPending}
        >
          Cerrar sesión
        </button>
      }
    />
  )
}
