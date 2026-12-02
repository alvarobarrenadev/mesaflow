import type { ReactNode } from 'react'

interface PageStatusProps {
  title: string
  text?: string
  loading?: boolean
  inline?: boolean
  onRetry?: () => void
  actions?: ReactNode
}

export function PageStatus({ title, text, loading, inline, onRetry, actions }: PageStatusProps) {
  return (
    <div
      className={`page-status${inline ? ' page-status--inline' : ''}`}
      role={loading ? 'status' : undefined}
      aria-live={loading ? 'polite' : undefined}
    >
      {loading && <div className="spinner" aria-hidden="true" />}
      <p className={loading ? 'page-status__text' : 'page-status__title'}>{title}</p>
      {text && <p className="page-status__text">{text}</p>}
      {(onRetry || actions) && (
        <div className="page-status__actions">
          {onRetry && (
            <button type="button" className="btn btn--primary" onClick={onRetry}>
              Reintentar
            </button>
          )}
          {actions}
        </div>
      )}
    </div>
  )
}
