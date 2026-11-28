import { useEffect, useRef, useState } from 'react'
import { requestData } from '../services/api.js'
import { authPayload, todayInArgentina, validateAuthForm } from '../utils/auth-validation.js'
import { AuthField } from './AuthField.jsx'
import { Icon } from './Icon.jsx'

export function AuthForm({ mode, initialEmail, busy, setBusy, onLogin, onRegistered, onComplete }) {
  const [values, setValues] = useState({
    nombre: '',
    apellido: '',
    email: initialEmail,
    telefono: '',
    fechaNacimiento: '',
    password: '',
    confirmPassword: '',
  })
  const [errors, setErrors] = useState({})
  const [requestError, setRequestError] = useState('')
  const formRef = useRef(null)
  const errorRef = useRef(null)
  const submitting = useRef(false)
  const register = mode === 'register'

  useEffect(() => {
    formRef.current?.querySelector('input')?.focus()
  }, [])
  useEffect(() => {
    if (requestError) errorRef.current?.focus()
  }, [requestError])

  function change(name, value) {
    setValues((current) => ({ ...current, [name]: value }))
    setErrors((current) => ({ ...current, [name]: undefined }))
    setRequestError('')
  }

  async function submit(event) {
    event.preventDefault()
    if (submitting.current) return
    const nextErrors = validateAuthForm(mode, values)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) {
      formRef.current.elements.namedItem(Object.keys(nextErrors)[0])?.focus()
      return
    }
    submitting.current = true
    setBusy(true)
    setRequestError('')
    try {
      const payload = authPayload(mode, values)
      if (register) {
        await requestData('/auth/registro', { method: 'POST', body: payload })
        onRegistered(payload.email)
      } else {
        await onLogin(payload)
        onComplete()
      }
    } catch (error) {
      if (error.status === 409 && register)
        setRequestError('Ya existe una cuenta con ese correo. Usá Ingresar para entrar.')
      else if (error.status && error.status < 500) setRequestError(error.message)
      else
        setRequestError(
          register
            ? 'No pudimos confirmar el registro. Revisá tu conexión; si la cuenta se creó, podés intentar ingresar.'
            : 'No pudimos conectarnos. Revisá tu conexión y volvé a intentar.',
        )
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }

  const fieldProps = (name) => ({
    name,
    value: values[name],
    onChange: change,
    error: errors[name],
  })

  return (
    <form ref={formRef} className="auth-form" onSubmit={submit} noValidate aria-busy={busy}>
      {requestError && (
        <p ref={errorRef} className="form-error" role="alert" tabIndex="-1">
          {requestError}
        </p>
      )}
      <fieldset disabled={busy}>
        {register && (
          <div className="auth-form-row">
            <AuthField
              {...fieldProps('nombre')}
              label="Nombre"
              autoComplete="given-name"
              maxLength={100}
            />
            <AuthField
              {...fieldProps('apellido')}
              label="Apellido"
              autoComplete="family-name"
              maxLength={100}
            />
          </div>
        )}
        <AuthField
          {...fieldProps('email')}
          label="Correo electrónico"
          type="email"
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={254}
          placeholder="nombre@correo.com"
        />
        {register && (
          <div className="auth-form-row">
            <AuthField
              {...fieldProps('telefono')}
              label="Teléfono"
              type="tel"
              autoComplete="tel"
              maxLength={30}
            />
            <AuthField
              {...fieldProps('fechaNacimiento')}
              label="Fecha de nacimiento"
              type="date"
              autoComplete="bday"
              min="0001-01-01"
              max={todayInArgentina()}
              hint="Para validar tu edad al comprar bebidas con alcohol."
            />
          </div>
        )}
        <AuthField
          {...fieldProps('password')}
          label="Contraseña"
          type="password"
          autoComplete={register ? 'new-password' : 'current-password'}
          hint={
            register
              ? 'Entre 15 y 128 caracteres. Podés usar una frase fácil de recordar.'
              : undefined
          }
        />
        {register && (
          <AuthField
            {...fieldProps('confirmPassword')}
            label="Repetí la contraseña"
            type="password"
            autoComplete="new-password"
          />
        )}
        <button className="button button--dark auth-submit" type="submit">
          {busy
            ? register
              ? 'Creando tu cuenta…'
              : 'Ingresando…'
            : register
              ? 'Crear mi cuenta'
              : 'Ingresar'}
          <Icon name="arrow" />
        </button>
      </fieldset>
      {busy && (
        <p className="field-hint" role="status">
          Estamos procesando tu solicitud…
        </p>
      )}
    </form>
  )
}
