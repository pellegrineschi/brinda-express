import { useState } from 'react'

export function AuthField({
  name,
  label,
  value,
  onChange,
  error,
  hint,
  type = 'text',
  ...inputProps
}) {
  const [visible, setVisible] = useState(false)
  const id = `auth-${name}`
  const password = type === 'password'
  const describedBy =
    [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ') || undefined
  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>
      <div className={password ? 'password-input' : undefined}>
        <input
          {...inputProps}
          id={id}
          name={name}
          required
          type={password && visible ? 'text' : type}
          value={value}
          onChange={(event) => onChange(name, event.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
        />
        {password && (
          <button
            type="button"
            className="password-toggle"
            onClick={() => setVisible((current) => !current)}
            aria-pressed={visible}
            aria-controls={id}
            aria-label={`${visible ? 'Ocultar' : 'Mostrar'} ${name === 'confirmPassword' ? 'confirmación de contraseña' : 'contraseña'}`}
          >
            {visible ? 'Ocultar' : 'Mostrar'}
          </button>
        )}
      </div>
      {hint && (
        <p className="field-hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      {error && (
        <p className="field-error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  )
}
