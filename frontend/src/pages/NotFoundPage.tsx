import { Link } from 'react-router'

import { PageStatus } from '../components/PageStatus'

export function NotFoundPage({ inline = false }: { inline?: boolean }) {
  return (
    <PageStatus
      inline={inline}
      title="Página no encontrada"
      text="La dirección no existe o ya no está disponible."
      actions={
        <Link className="btn btn--secondary" to={inline ? '/panel' : '/'}>
          Volver al inicio
        </Link>
      }
    />
  )
}
