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
}

export const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', to: '/panel', icon: LayoutDashboard },
  { label: 'Calendario', to: '/panel/calendario', icon: CalendarDays },
  { label: 'Reservas', to: '/panel/reservas', icon: ListChecks },
  { label: 'Plano de mesas', to: '/panel/plano', icon: LayoutGrid },
  { label: 'Gestión de mesas', to: '/panel/mesas', icon: Table2 },
  { label: 'Horarios', to: '/panel/horarios', icon: Clock },
  { label: 'Configuración', to: '/panel/configuracion', icon: Settings },
]

export interface PageMeta {
  title: string
  subtitle: string
}
