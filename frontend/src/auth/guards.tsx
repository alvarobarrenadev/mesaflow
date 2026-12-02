import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'

import { isApiError } from '../api/client'
import { PageStatus } from '../components/PageStatus'
import { ForbiddenPage } from '../pages/ForbiddenPage'
import { useMe } from './useMe'

/** Private panel routes: anonymous users go to /login, users without a role get a 403 page. */
export function RequireStaff({ children }: { children?: ReactNode }) {
  const location = useLocation()
  const me = useMe()

  if (me.isPending) return <PageStatus loading title="Cargando sesión…" />
  if (me.isError) {
    if (isApiError(me.error, 'not_authenticated')) {
      return <Navigate to="/login" replace state={{ from: location }} />
    }
    if (isApiError(me.error, 'permission_denied')) return <ForbiddenPage />
    return (
      <PageStatus
        title="No se ha podido cargar la sesión"
        text={me.error.message}
        onRetry={() => void me.refetch()}
      />
    )
  }
  return children ?? <Outlet />
}

