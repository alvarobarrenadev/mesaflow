import { Menu, Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Outlet, useLocation, useMatches } from 'react-router'

import { useLogout } from '../auth/useLogout'
import { useMe } from '../auth/useMe'
import { BookingPanelProvider } from '../bookings/BookingPanel'
import { useBookingPanel } from '../bookings/panelContext'
import type { PageMeta } from './navigation'
import { Sidebar } from './Sidebar'

const SIDEBAR_ID = 'panel-sidebar'

function usePageMeta(): PageMeta {
  const matches = useMatches()
  for (let i = matches.length - 1; i >= 0; i -= 1) {
    const handle = matches[i].handle as { meta?: PageMeta } | undefined
    if (handle?.meta) return handle.meta
  }
  return { title: 'MesaFlow', subtitle: '' }
}

function NewBookingButton() {
  const openPanel = useBookingPanel()
  return (
    <button
      type="button"
      className="btn btn--primary"
      onClick={() => openPanel({ mode: 'create', prefill: {} })}
    >
      <Plus size={16} aria-hidden="true" />
      Nueva reserva
    </button>
  )
}

/** Private shell: sidebar (off-canvas below 860 px), sticky topbar and content. */
export function PanelLayout() {
  const { data: user } = useMe()
  const logout = useLogout()
  const meta = usePageMeta()
  const location = useLocation()
  // The menu belongs to the path where it was opened, so it closes on any navigation.
  const [openedAt, setOpenedAt] = useState<string | null>(null)
  const sidebarOpen = openedAt === location.pathname
  const closeSidebar = () => setOpenedAt(null)
  const burgerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    document.title = `${meta.title} · MesaFlow`
  }, [meta.title])

  useEffect(() => {
    if (!sidebarOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenedAt(null)
        burgerRef.current?.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [sidebarOpen])

  if (!user) return null

  return (
    <div className="panel-shell">
      {sidebarOpen && (
        <button
          type="button"
          className="sidebar-overlay"
          aria-label="Cerrar menú"
          tabIndex={-1}
          onClick={closeSidebar}
        />
      )}
      <Sidebar
        id={SIDEBAR_ID}
        user={user}
        open={sidebarOpen}
        onClose={closeSidebar}
        onLogout={() => logout.mutate()}
        loggingOut={logout.isPending}
      />
      <BookingPanelProvider>
      <div className="panel-main">
        <header className="topbar">
          <button
            ref={burgerRef}
            type="button"
            className="icon-btn topbar__burger"
            aria-label="Abrir menú"
            aria-controls={SIDEBAR_ID}
            aria-expanded={sidebarOpen}
            onClick={() => setOpenedAt(location.pathname)}
          >
            <Menu size={22} aria-hidden="true" />
          </button>
          <div className="topbar__titles">
            <h1 className="topbar__title">{meta.title}</h1>
            {meta.subtitle && <p className="topbar__subtitle">{meta.subtitle}</p>}
          </div>
          <NewBookingButton />
        </header>
        <main className="panel-content">
          <Outlet />
        </main>
      </div>
      </BookingPanelProvider>
    </div>
  )
}
