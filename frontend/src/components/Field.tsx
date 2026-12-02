import { type ReactNode, useId } from 'react'

interface FieldProps {
  label: string
  errors?: string[]
  children: (props: {
    id: string
    'aria-invalid': boolean
    'aria-describedby': string | undefined
  }) => ReactNode
}

/** Label, control and server errors linked for assistive technology. */
export function Field({ label, errors, children }: FieldProps) {
  const id = useId()
  const invalid = Boolean(errors?.length)
  const errorId = `${id}-error`
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      {children({
        id,
        'aria-invalid': invalid,
        'aria-describedby': invalid ? errorId : undefined,
      })}
      {invalid && (
        <p id={errorId} className="field__error">
          {errors?.join(' ')}
        </p>
      )}
    </div>
  )
}
