import { createBrowserRouter, Navigate, type RouteObject } from 'react-router'

import { RequireStaff } from './auth/guards'
import { PanelLayout } from './layouts/PanelLayout'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { PanelHomePage } from './pages/PanelHomePage'

export const routes: RouteObject[] = [
  // The public portal (spec 007) will replace this redirect.
  { path: '/', element: <Navigate to="/login" replace /> },
  { path: '/login', element: <LoginPage /> },
  {
    path: '/panel',
    element: <RequireStaff />,
    children: [
      {
        element: <PanelLayout />,
        children: [
          {
            index: true,
            element: <PanelHomePage />,
            handle: { meta: { title: 'Dashboard', subtitle: 'Resumen operativo del día' } },
          },
          {
            path: '*',
            element: <NotFoundPage inline />,
            handle: { meta: { title: 'Página no encontrada', subtitle: '' } },
          },
        ],
      },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
]

export function createAppRouter() {
  return createBrowserRouter(routes)
}
