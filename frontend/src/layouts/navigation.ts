import {
  CalendarDays,
  Clock,
  LayoutDashboard,
  LayoutGrid,
  ListChecks,
  Settings,
  Table2,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  label: string
  to: string
  icon: LucideIcon
  /** Screens not built yet are shown disabled, as in the approved design. */
  soon?: boolean
}

export const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', to: '/panel', icon: LayoutDashboard },
  { label: 'Calendario', to: '/panel/calendario', icon: CalendarDays, soon: true },
  { label: 'Reservas', to: '/panel/reservas', icon: ListChecks, soon: true },
  { label: 'Plano de mesas', to: '/panel/plano', icon: LayoutGrid, soon: true },
  { label: 'Gestión de mesas', to: '/panel/mesas', icon: Table2, soon: true },
  { label: 'Horarios', to: '/panel/horarios', icon: Clock, soon: true },
  { label: 'Configuración', to: '/panel/configuracion', icon: Settings, soon: true },
]

export interface PageMeta {
  title: string
  subtitle: string
}
