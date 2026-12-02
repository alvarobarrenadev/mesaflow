import { createBrowserRouter, type RouteObject } from 'react-router'

import { RequireStaff } from './auth/guards'
import { PanelLayout } from './layouts/PanelLayout'
import { FloorPlanPage } from './pages/FloorPlanPage'
import { HoursPage } from './pages/HoursPage'
import { LoginPage } from './pages/LoginPage'
import { NotFoundPage } from './pages/NotFoundPage'
import { PortalPage } from './pages/PortalPage'
import { ReservationsPage } from './pages/ReservationsPage'
import { SettingsPage } from './pages/SettingsPage'
import { TablesPage } from './pages/TablesPage'

export const routes: RouteObject[] = [
  { path: '/', element: <PortalPage /> },
  { path: '/reservar', element: <PortalPage /> },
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
            // Chart.js only loads with the dashboard.
            lazy: async () => ({ Component: (await import('./pages/DashboardPage')).DashboardPage }),
            handle: { meta: { title: 'Dashboard', subtitle: 'Resumen operativo del día' } },
          },
          {
            path: 'calendario',
            // FullCalendar is heavy: load it only when the calendar is visited.
            lazy: async () => ({ Component: (await import('./pages/CalendarPage')).CalendarPage }),
            handle: { meta: { title: 'Calendario', subtitle: 'Visión temporal de las reservas' } },
          },
          {
            path: 'reservas',
            element: <ReservationsPage />,
            handle: { meta: { title: 'Reservas', subtitle: 'Gestión completa de reservas' } },
          },
          {
            path: 'plano',
            element: <FloorPlanPage />,
            handle: { meta: { title: 'Plano de mesas', subtitle: 'Estado de las mesas por zona' } },
          },
          {
            path: 'mesas',
            element: <TablesPage />,
            handle: { meta: { title: 'Gestión de mesas', subtitle: 'Capacidad, zona y estado' } },
          },
          {
            path: 'horarios',
            element: <HoursPage />,
            handle: { meta: { title: 'Horarios', subtitle: 'Turnos, duración y cierres' } },
          },
          {
            path: 'configuracion',
            element: <SettingsPage />,
            handle: { meta: { title: 'Configuración', subtitle: 'Datos del local y perfil' } },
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
