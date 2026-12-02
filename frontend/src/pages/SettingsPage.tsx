import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { type FormEvent, type InputHTMLAttributes, useState } from 'react'

import { type User, updateProfile } from '../api/auth'
import { isApiError } from '../api/client'
import { type RestaurantSettings, getSettings, updateContact } from '../api/restaurant'
import { ROLE_LABELS } from '../auth/roles'
import { ME_QUERY_KEY, useMe } from '../auth/useMe'
import { useRefreshRestaurantData } from '../bookings/queries'
import { AdminError } from '../components/AdminError'
import { Field } from '../components/Field'
import { PageStatus } from '../components/PageStatus'

export function SettingsPage() {
  const { data: user } = useMe()
  const settings = useQuery({
    queryKey: ['settings'],
    queryFn: ({ signal }) => getSettings(signal),
  })
  return (
    <div className="admin__stack">
      {settings.isError ? (
        <PageStatus
          inline
          title="No se han podido cargar los datos del restaurante"
          text={settings.error.message}
          onRetry={() => void settings.refetch()}
        />
      ) : settings.data && settings.isFetchedAfterMount ? (
        <ContactForm settings={settings.data} editable={user?.role === 'admin'} />
      ) : (
        <PageStatus inline loading title="Cargando datos…" />
      )}
      {user && <ProfileForm user={user} />}
    </div>
  )
}

interface TextFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> {
  label: string
  value: string
  errors?: string[]
  onValue: (value: string) => void
}

function TextField({ label, errors, onValue, ...input }: TextFieldProps) {
  return (
    <Field label={label} errors={errors}>
      {(props) => (
        <input
          {...input}
          {...props}
          className="field__input"
          onChange={(event) => onValue(event.target.value)}
        />
      )}
    </Field>
  )
}

function ContactForm({ settings, editable }: { settings: RestaurantSettings; editable: boolean }) {
  const refresh = useRefreshRestaurantData()
  const [values, setValues] = useState({
    address: settings.address,
    phone: settings.phone,
    email: settings.email,
  })
  const mutation = useMutation({ mutationFn: updateContact, onSuccess: () => refresh() })
  const errors = isApiError(mutation.error) ? mutation.error.fields : {}
  const set = (changes: Partial<typeof values>) => {
    setValues({ ...values, ...changes })
    mutation.reset()
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!mutation.isPending) mutation.mutate(values)
  }
  return (
    <form className="card admin__card" onSubmit={submit}>
      <h2>Datos del restaurante</h2>
      <dl className="admin__facts">
        <div>
          <dt>Nombre</dt>
          <dd>{settings.name}</dd>
        </div>
        <div>
          <dt>Cocina</dt>
          <dd>{settings.cuisine}</dd>
        </div>
        <div>
          <dt>Aforo (mesas activas)</dt>
          <dd>{settings.capacity} plazas</dd>
        </div>
      </dl>
      {!editable && <p className="admin__muted">Solo la administración puede editar el contacto.</p>}
      <AdminError error={mutation.error} />
      <fieldset className="admin__fieldset" disabled={!editable || mutation.isPending}>
        <legend>Contacto</legend>
        <TextField
          label="Dirección"
          required
          maxLength={200}
          value={values.address}
          errors={errors.address}
          onValue={(address) => set({ address })}
        />
        <div className="admin__row">
          <TextField
            label="Teléfono del local"
            type="tel"
            required
            maxLength={32}
            value={values.phone}
            errors={errors.phone}
            onValue={(phone) => set({ phone })}
          />
          <TextField
            label="Correo del local"
            type="email"
            required
            maxLength={254}
            value={values.email}
            errors={errors.email}
            onValue={(email) => set({ email })}
          />
        </div>
      </fieldset>
      {editable && (
        <button type="submit" className="btn btn--primary" disabled={mutation.isPending}>
          {mutation.isPending ? 'Guardando…' : 'Guardar contacto'}
        </button>
      )}
      {mutation.isSuccess && (
        <p className="alert alert--success" role="status">
          Contacto guardado. El portal público ya lo muestra.
        </p>
      )}
    </form>
  )
}

function ProfileForm({ user }: { user: User }) {
  const queryClient = useQueryClient()
  const [values, setValues] = useState({
    first_name: user.first_name,
    last_name: user.last_name,
    email: user.email,
  })
  const mutation = useMutation({
    mutationFn: updateProfile,
    onSuccess: (updated) => queryClient.setQueryData(ME_QUERY_KEY, updated),
  })
  const errors = isApiError(mutation.error) ? mutation.error.fields : {}
  const set = (changes: Partial<typeof values>) => {
    setValues({ ...values, ...changes })
    mutation.reset()
  }
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!mutation.isPending) mutation.mutate(values)
  }
  return (
    <form className="card admin__card" onSubmit={submit}>
      <h2>Tu perfil</h2>
      <dl className="admin__facts">
        <div>
          <dt>Usuario</dt>
          <dd>{user.username}</dd>
        </div>
        <div>
          <dt>Rol</dt>
          <dd>{ROLE_LABELS[user.role]}</dd>
        </div>
      </dl>
      <AdminError error={mutation.error} />
      <fieldset className="admin__fieldset" disabled={mutation.isPending}>
        <legend>Datos personales</legend>
        <div className="admin__row">
          <TextField
            label="Nombre"
            autoComplete="given-name"
            required
            maxLength={150}
            value={values.first_name}
            errors={errors.first_name}
            onValue={(first_name) => set({ first_name })}
          />
          <TextField
            label="Apellidos"
            autoComplete="family-name"
            maxLength={150}
            value={values.last_name}
            errors={errors.last_name}
            onValue={(last_name) => set({ last_name })}
          />
        </div>
        <TextField
          label="Tu correo electrónico"
          type="email"
          autoComplete="email"
          required
          maxLength={254}
          value={values.email}
          errors={errors.email}
          onValue={(email) => set({ email })}
        />
      </fieldset>
      <button type="submit" className="btn btn--primary" disabled={mutation.isPending}>
        {mutation.isPending ? 'Guardando…' : 'Guardar perfil'}
      </button>
      {mutation.isSuccess && (
        <p className="alert alert--success" role="status">
          Perfil guardado.
        </p>
      )}
    </form>
  )
}
