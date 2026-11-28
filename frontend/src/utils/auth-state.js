export function initialAuthState(session) {
  return { session, user: null, status: session ? 'checking' : 'anonymous', notice: null }
}

export function authReducer(state, action) {
  // Una respuesta vieja no puede recuperar una sesión que ya cerramos o cambiamos.
  if (action.token && state.session?.token !== action.token) return state

  switch (action.type) {
    case 'login':
      return {
        session: action.session,
        user: action.user,
        status: 'authenticated',
        notice: action.notice ?? null,
      }
    case 'checking':
      return state.session && state.status !== 'loggingOut'
        ? { ...state, status: 'checking' }
        : state
    case 'verified':
      return state.status === 'loggingOut'
        ? state
        : { ...state, user: action.user, status: 'authenticated' }
    case 'unavailable':
      return state.status === 'loggingOut' ? state : { ...state, status: 'unavailable' }
    case 'loggingOut':
      return { ...state, status: 'loggingOut', notice: null }
    case 'logoutFailed':
      return {
        ...state,
        status: state.user ? 'authenticated' : 'unavailable',
        notice: {
          type: 'error',
          message: 'No pudimos cerrar la sesión. Revisá tu conexión y volvé a intentar.',
        },
      }
    case 'clear':
      return {
        ...initialAuthState(null),
        notice: {
          type: action.reason === 'expired' ? 'info' : 'success',
          message:
            action.reason === 'expired'
              ? 'Tu sesión venció o dejó de ser válida. Volvé a ingresar.'
              : 'Cerraste la sesión.',
        },
      }
    case 'dismiss':
      return { ...state, notice: null }
    default:
      return state
  }
}
