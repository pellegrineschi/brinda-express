export function AuthControls({ auth, onOpen }) {
  if (auth.status === 'checking')
    return (
      <p className="auth-checking" role="status">
        Verificando sesión…
      </p>
    )
  if (auth.status === 'unavailable')
    return (
      <div className="session-recovery">
        <p role="alert">No pudimos verificar tu sesión.</p>
        <div>
          <button className="text-button" onClick={auth.recheck}>
            Reintentar sesión
          </button>
          <button className="text-button" onClick={auth.logout}>
            Cerrar sesión
          </button>
        </div>
      </div>
    )
  if (auth.session)
    return (
      <div className="account-controls">
        {auth.user && (
          <div className="account-identity">
            <span title={auth.user.nombre}>Hola, {auth.user.nombre}</span>
            <small>{auth.user.rol === 'administrador' ? 'Administrador' : 'Cliente'}</small>
          </div>
        )}
        <button
          className="button button--outline"
          onClick={auth.logout}
          disabled={auth.status === 'loggingOut'}
        >
          {auth.status === 'loggingOut' ? 'Cerrando sesión…' : 'Cerrar sesión'}
        </button>
      </div>
    )
  return (
    <div className="guest-controls">
      <button className="button button--outline" onClick={() => onOpen('login')}>
        Ingresar
      </button>
      <button className="button button--dark" onClick={() => onOpen('register')}>
        Crear cuenta
      </button>
    </div>
  )
}
