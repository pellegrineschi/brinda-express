import { useEffect, useRef, useState } from 'react'
import { AuthForm } from './AuthForm.jsx'
import { Icon } from './Icon.jsx'

export function AuthDialog({ initialMode, onLogin, onClose }) {
  const [mode, setMode] = useState(initialMode)
  const [busy, setBusy] = useState(false)
  const [registeredEmail, setRegisteredEmail] = useState('')
  const dialogRef = useRef(null)
  const register = mode === 'register'

  useEffect(() => {
    const dialog = dialogRef.current
    const previousFocus = document.activeElement
    const previousOverflow = document.body.style.overflow
    dialog.showModal()
    dialog.querySelector('input')?.focus()
    document.body.style.overflow = 'hidden'
    return () => {
      dialog.close()
      document.body.style.overflow = previousOverflow
      if (previousFocus?.isConnected) previousFocus.focus()
      else document.querySelector('.brand')?.focus()
    }
  }, [])

  function closeOutside(event) {
    if (busy || event.target !== dialogRef.current) return
    const rect = dialogRef.current.getBoundingClientRect()
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      onClose()
  }

  return (
    <dialog
      ref={dialogRef}
      className="auth-dialog"
      aria-labelledby="auth-title"
      aria-describedby="auth-intro"
      onClick={closeOutside}
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onClose()
      }}
    >
      <button
        type="button"
        className="close-button"
        aria-label="Cerrar formulario"
        onClick={onClose}
        disabled={busy}
      >
        <Icon name="close" />
      </button>
      <div className="auth-dialog-heading">
        <span className="auth-emblem">
          <Icon name="spark" />
        </span>
        <p className="eyebrow">Tu lugar en Brinda</p>
        <h2 id="auth-title">{register ? 'Un buen comienzo.' : 'Qué bueno verte.'}</h2>
        <p id="auth-intro">
          {register
            ? 'Creá tu cuenta de cliente para tu próximo brindis.'
            : 'Ingresá a tu cuenta y seguí con tu plan.'}
        </p>
      </div>
      <div className="auth-mode-switch" role="group" aria-label="Acceso a la cuenta">
        <button
          type="button"
          aria-pressed={!register}
          onClick={() => setMode('login')}
          disabled={busy}
        >
          Ingresar
        </button>
        <button
          type="button"
          aria-pressed={register}
          onClick={() => setMode('register')}
          disabled={busy}
        >
          Crear cuenta
        </button>
      </div>
      {registeredEmail && !register && (
        <p className="registration-success" role="status">
          <Icon name="check" />
          Tu cuenta está creada. Ingresá con tu correo y contraseña.
        </p>
      )}
      <AuthForm
        key={mode}
        mode={mode}
        initialEmail={registeredEmail}
        busy={busy}
        setBusy={setBusy}
        onLogin={onLogin}
        onComplete={onClose}
        onRegistered={(email) => {
          setRegisteredEmail(email)
          setMode('login')
        }}
      />
    </dialog>
  )
}
