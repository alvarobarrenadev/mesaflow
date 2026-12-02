import { displayName } from '../auth/roles'
import { useMe } from '../auth/useMe'

/** Placeholder until the dashboard spec (010) lands. */
export function PanelHomePage() {
  const { data: user } = useMe()
  return (
    <section className="panel-home">
      <h2 className="panel-home__title">Hola, {user ? displayName(user) : ''}</h2>
      <p className="panel-home__text">
        Las secciones del panel se irán activando a medida que estén disponibles.
      </p>
    </section>
  )
}
