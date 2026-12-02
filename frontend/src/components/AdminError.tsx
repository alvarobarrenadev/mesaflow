import { useEffect, useRef } from 'react'
import { Link } from 'react-router'

import { isApiError } from '../api/client'
import { ErrorAlert } from './ErrorAlert'

/** Server error; conflicts list the active bookings that must be resolved first. */
export function AdminError({ error }: { error: Error | null }) {
  const ref = useRef<HTMLDivElement>(null)
  // The button that failed may be far below the message.
  useEffect(() => {
    if (error) ref.current?.scrollIntoView?.({ block: 'center' })
  }, [error])
  if (!error) return null
  const references = isApiError(error) ? (error.details.references as string[] | undefined) : undefined
  return (
    <div ref={ref}>
      <ErrorAlert>
        <p>{error.message}</p>
        {references && (
          <>
            <p>No se ha guardado ningún cambio. Reubica o cancela antes estas reservas:</p>
            <ul className="admin__references">
              {references.map((reference) => (
                <li key={reference}>
                  <Link to={`/panel/reservas?ref=${reference}`}>{reference}</Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </ErrorAlert>
    </div>
  )
}
