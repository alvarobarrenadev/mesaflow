import { Globe, LogOut, X } from 'lucide-react'
import { Link, NavLink } from 'react-router'

import type { User } from '../api/auth'
import { displayName, initials, ROLE_LABELS } from '../auth/roles'
import { Logo } from '../components/Logo'
import { NAV_ITEMS } from './navigation'

interface SidebarProps {
  id: string
  user: User
  open: boolean
  onClose: () => void
  onLogout: () => void
  loggingOut: boolean
}

export function Sidebar({ id, user, open, onClose, onLogout, loggingOut }: SidebarProps) {
  return (
    <aside id={id} className={`sidebar${open ? ' sidebar--open' : ''}`} aria-label="Menú principal">
      <div className="sidebar__header">
        <Logo light />
        <button
          type="button"
          className="icon-btn sidebar__close"
          onClick={onClose}
          aria-label="Cerrar menú"
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>

      <div className="sidebar__restaurant">
        <div className="sidebar__eyebrow">Restaurante</div>
        <div className="sidebar__restaurant-name">Casa Oliva</div>
      </div>

      <nav className="sidebar__menu" aria-label="Secciones del panel">
        <ul className="sidebar__nav">
          {NAV_ITEMS.map(({ label, to, icon: Icon, soon }) => (
            <li key={to}>
              {soon ? (
                <span className="sidebar__link sidebar__link--soon" aria-disabled="true">
                  <Icon size={18} aria-hidden="true" />
                  <span>{label}</span>
                  <span className="sidebar__badge">PRONTO</span>
                </span>
              ) : (
                <NavLink to={to} end className="sidebar__link" onClick={onClose}>
                  <Icon size={18} aria-hidden="true" />
                  <span>{label}</span>
                </NavLink>
              )}
            </li>
          ))}
        </ul>
      </nav>

      <div className="sidebar__footer">
        <Link to="/" target="_blank" className="sidebar__link sidebar__portal">
          <Globe size={18} aria-hidden="true" />
          <span>Ver portal público</span>
        </Link>
        <div className="sidebar__user">
          <div className="sidebar__avatar" aria-hidden="true">
            {initials(user)}
          </div>
          <div className="sidebar__user-info">
            <div className="sidebar__user-name">{displayName(user)}</div>
            <div className="sidebar__user-role">{ROLE_LABELS[user.role]}</div>
          </div>
          <button
            type="button"
            className="icon-btn sidebar__logout"
            onClick={onLogout}
            disabled={loggingOut}
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
          >
            <LogOut size={18} aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  )
}
